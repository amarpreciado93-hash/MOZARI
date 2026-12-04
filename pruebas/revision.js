// Mozari · REVISIÓN COMPLETA
// Hace lo que haría un usuario, de punta a punta, contra una copia local de Mozari (sin tocar la nube real).
// Se corre ANTES de cada actualización: si algo que ya funcionaba se rompe, no se sube.
//
//   cd pruebas && npm install && node revision.js
//
// Cada vez que un usuario reporte un error, se agrega aquí una prueba para que no vuelva a pasar.

const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path"), fs = require("fs"), os = require("os");

const RAIZ = path.resolve(__dirname, "..");
const ESTUDIO = "http://localhost:8787", TOURS = "http://localhost:8788";
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), "mozari-revision-"));
const busca = (...rutas) => rutas.find((r) => { try { return fs.existsSync(r); } catch (e) { return false; } });
const LIB = {
  marzipano: busca(path.join(__dirname, "node_modules/marzipano/dist/marzipano.js"), "/tmp/mz/package/dist/marzipano.js"),
  d3: busca(path.join(__dirname, "node_modules/d3/dist/d3.min.js"), "/tmp/mz/package/dist/d3.min.js"),
  fflate: busca(path.join(__dirname, "node_modules/fflate/umd/index.js"), "/tmp/ff/package/umd/index.js"),
  xlsx: busca(path.join(__dirname, "node_modules/xlsx/dist/xlsx.full.min.js"), "/tmp/xl/package/dist/xlsx.full.min.js"),
  qr: busca(path.join(__dirname, "node_modules/qrcode-generator/qrcode.js"), "/tmp/qr/package/qrcode.js"),
  jsqr: busca(path.join(__dirname, "node_modules/jsqr"), "/tmp/qr/node_modules/jsqr"),
  pngjs: busca(path.join(__dirname, "node_modules/pngjs"), "/tmp/qr/node_modules/pngjs"),
};
// La cuenta de dueño de las pruebas es una de prueba: el servidor local arranca con ADMIN = esta (nunca el correo real)
const DUENO = "dueno@prueba.mx";
// Las herramientas que salieron del Laboratorio a Pro y Desarrollos (nov 2026) y sus tutoriales de primera vez
const LANZADAS = ["manzana-curvas", "estadisticas", "fichas", "referencia", "manzana-desfase", "foto360", "lotes-pdf", "carga-logo"];
const GUIAS_NUEVAS = ["nuevo-equipo-extra", "nuevo-3dvista", "nuevo-estrella", "nuevo-animar", "nuevo-reel", "nuevo-asesor", "nuevo-creditos", "nuevo-vendedores", "nuevo-candado", "nuevo-ficha-disenos", "nuevo-landing-disenos", "nuevo-rotulo-estilos", "nuevo-capas", "nuevo-referencia", "nuevo-curvas", "nuevo-desfase", "nuevo-fichas", "nuevo-estadisticas", "nuevo-carga-logo", "nuevo-mz-modo", "nuevo-copiar", "nuevo-sonido", "nuevo-letra", "nuevo-repetir-piloto", "nuevo-ejemplo", "nuevo-bienvenida", "nuevo-transiciones", "nuevo-tutorial-video", "nuevo-descarga-pdf", "nuevo-icono", "nuevo-norte", "nuevo-mejora", "nuevo-borrar", "nuevo-voz-ia", "nuevo-previa-celular", "nuevo-rotulo-corto", "nuevo-voz-idiomas", "nuevo-lotes-vendidos", "nuevo-unir-manzanas", "nuevo-equipo", "nuevo-dia-noche", "nuevo-regreso"];
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ---------- servidores locales (estudio y tours) ----------
const procesos = [];
function arrancar(carpeta, args) {
  const p = spawn("npx", ["wrangler", "dev", ...args, "--var", "DEV:1", "--var", "ADMIN:" + DUENO, "--persist-to", DATOS], { cwd: path.join(RAIZ, "nube", carpeta), detached: true, stdio: ["ignore", fs.openSync(path.join(DATOS, carpeta + ".log"), "a"), fs.openSync(path.join(DATOS, carpeta + ".log"), "a")], env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: "false" }) });
  procesos.push(p);
}
async function listo(url) { for (let i = 0; i < 90; i++) { try { const r = await fetch(url); if (r.status < 500) return; } catch (e) { /* aún no */ } await espera(1000); } throw new Error("No arrancó " + url); }
function apagar() { procesos.forEach((p) => { try { process.kill(-p.pid, "SIGTERM"); } catch (e) { /* ya estaba apagado */ } }); }

// ---------- resultados ----------
const resultados = [];
// SOLO="parte del nombre": corre solo esas pruebas (para probar una mientras se programa; no guarda el resultado)
const SOLO = process.env.SOLO || "";
async function paso(nombre, fn, pagina) {
  if (SOLO && !SOLO.split("|").some((s) => nombre.includes(s)) && !/^Crear un tour/.test(nombre)) return;
  const antes = pagina ? pagina.errs.length : 0, t0 = Date.now();
  try {
    await fn();
    if (pagina && pagina.errs.length > antes) throw new Error("error en la página: " + pagina.errs.slice(antes).join(" | ").slice(0, 200));
    resultados.push({ nombre, ok: true });
    console.log("  ✓ " + nombre + "  (" + ((Date.now() - t0) / 1000).toFixed(1) + " s)");
  } catch (e) {
    resultados.push({ nombre, ok: false, motivo: String(e.message || e).split("\n")[0].slice(0, 220) });
    if (pagina) await pagina.screenshot({ path: path.join(DATOS, "fallo-" + resultados.length + ".png") }).then(() => console.log("    captura: " + path.join(DATOS, "fallo-" + resultados.length + ".png")), () => {});
    console.log("  ✗ " + nombre + " — " + String(e.message || e).split("\n")[0].slice(0, 220));
    if (process.env.DEPURA) console.log(String(e.message || e).split("\n").slice(0, 14).join("\n").slice(0, 1500)); // el detalle completo, para depurar
    const donde = String(e.message || e).split("\n").find((l) => /waiting for/.test(l)); // en qué botón se atoró
    if (donde) console.log("    " + donde.trim().slice(0, 200));
  }
}
const exige = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---------- ayudantes ----------
let navegador;
async function pagina(correo, opciones = {}) {
  const { limpio, carpetas, sonido, ...otras } = opciones;
  const ctx = await navegador.newContext(Object.assign({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }, otras));
  // Edición limpia (Laboratorio «limpio»): las pruebas de siempre ven Propiedades sin renglones; la suya lo apaga con { limpio: true }
  if (!limpio) await ctx.addInitScript(() => { try { localStorage.setItem("mz-props-plano", "1"); } catch (e) { /* sin almacenamiento */ } });
  // Manzanas como carpeta (Laboratorio «carpetas»): las pruebas de siempre ven la lista de capas completa
  if (!carpetas) await ctx.addInitScript(() => { try { localStorage.setItem("mz-carpetas-plano", "1"); } catch (e) { /* sin almacenamiento */ } });
  // Sonido del tour (Laboratorio «voz-ia»): las pruebas de siempre siguen con la música en Proyecto → Música; la suya pasa { sonido: true }
  if (!sonido) await ctx.addInitScript(() => { try { localStorage.setItem("mz-musica-clasica", "1"); } catch (e) { /* sin almacenamiento */ } });
  const p = await ctx.newPage();
  p.errs = [];
  p.on("pageerror", (e) => { p.errs.push(e.message); if (process.env.PILA) console.log("PILA", e.stack && e.stack.slice(0, 600)); });
  p.on("dialog", (d) => d.accept());
  // Las librerías (esfera 360, etc.) las sirve Mozari mismo desde /lib: aquí no se interceptan
  // FUENTES=<carpeta>: las letras de Google desde una carpeta local (<familia>/<archivo>-<peso>-normal.woff2), para capturas fieles
  if (process.env.FUENTES) {
    const F = process.env.FUENTES, carpeta = (n) => path.join(F, n.toLowerCase().replace(/ /g, "-"));
    await p.route(/fonts\.googleapis\.com/, (r) => { const u = new URL(r.request().url()); let css = ""; u.searchParams.getAll("family").forEach((f) => { const nom = f.split(":")[0].replace(/\+/g, " "), d = carpeta(nom); if (fs.existsSync(d)) fs.readdirSync(d).forEach((a) => { css += '@font-face{font-family:"' + nom + '";font-weight:' + ((a.match(/-(\d{3})-normal/) || [])[1] || 400) + ';src:url("https://fuentes.local/' + path.basename(d) + "/" + a + '")}'; }); }); r.fulfill({ contentType: "text/css", body: css }); });
    await p.route(/fuentes\.local/, (r) => { const [d, a] = new URL(r.request().url()).pathname.split("/").filter(Boolean); r.fulfill({ contentType: "font/woff2", body: fs.readFileSync(path.join(F, d, a)) }); });
  }
  if (!process.env.FUENTES) await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.route(/cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/, (r) => r.abort()); // si algo aún los pidiera, la prueba falla
  if (correo) { await p.goto(ESTUDIO + "/entrar?dev=" + encodeURIComponent(correo)); await p.waitForTimeout(2500); await cerrarAnuncio(p); }
  return p;
}
async function cerrarAnuncio(p) { if (await p.isVisible("#dlg-nov").catch(() => false)) { await p.click("[data-nov-cerrar]").catch(() => {}); await p.waitForTimeout(300); } }
async function nuevoTour(p, nombre) {
  await p.fill("#nuevo-tour input", nombre); await p.click("#nuevo-tour button"); await p.waitForTimeout(3000);
  await p.click('#nav button:has-text("Panoramas")'); await p.waitForTimeout(600);
  await p.evaluate(async () => {
    const cv = document.createElement("canvas"); cv.width = 4096; cv.height = 2048; const x = cv.getContext("2d");
    x.fillStyle = "#7ab"; x.fillRect(0, 0, 4096, 1024); x.fillStyle = "#6a5"; x.fillRect(0, 1024, 4096, 1024);
    x.strokeStyle = "#cdb"; x.lineWidth = 3; for (let i = 0; i < 64; i++) { x.beginPath(); x.moveTo(i * 64, 1024); x.lineTo(i * 64, 2048); x.stroke(); }
    const bl = await new Promise((o) => cv.toBlob(o, "image/jpeg", 0.85));
    const inp = document.querySelector("#subir-zona input[type=file]"); const dt = new DataTransfer(); dt.items.add(new File([bl], "campo.jpg", { type: "image/jpeg" }));
    inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
  });
  for (let i = 0; i < 45; i++) { await p.waitForTimeout(1000); if (await p.$("#pano-lista [data-abrir]")) break; }
  exige(await p.$("#pano-lista [data-abrir]"), "la esfera no terminó de subir");
  await p.waitForTimeout(1500);
}
// Una esfera más en el tour abierto (Panoramas → Lista)
async function otraEsfera(p, nombre, cielo, suelo) {
  const antes = (await p.$$("#pano-lista [data-abrir]")).length;
  await p.click('#nav button:has-text("Panoramas")'); await p.waitForTimeout(300); await p.click('#subtabs button:has-text("Lista")'); await p.waitForTimeout(500);
  await p.evaluate(async ([nombre, cielo, suelo]) => {
    const cv = document.createElement("canvas"); cv.width = 4096; cv.height = 2048; const x = cv.getContext("2d");
    x.fillStyle = cielo; x.fillRect(0, 0, 4096, 1024); x.fillStyle = suelo; x.fillRect(0, 1024, 4096, 1024);
    const bl = await new Promise((o) => cv.toBlob(o, "image/jpeg", 0.85));
    const inp = document.querySelector("#subir-zona input[type=file]"), dt = new DataTransfer(); dt.items.add(new File([bl], nombre + ".jpg", { type: "image/jpeg" }));
    inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
  }, [nombre, cielo, suelo]);
  for (let i = 0; i < 45; i++) { await p.waitForTimeout(1000); if ((await p.$$("#pano-lista [data-abrir]")).length > antes) break; }
  exige((await p.$$("#pano-lista [data-abrir]")).length > antes, "la esfera «" + nombre + "» no terminó de subir");
  await p.waitForTimeout(800);
}
// Maquetas: al entrar a una esfera desde la maqueta, cuando la maqueta empieza a irse ya debe estar la esfera nueva, no la
// foto de la de antes (Amar, 3 dic: «primero entra el preview de otra esfera y ya después se teletransporta»)
const vigilarSalida = (t, raiz) => t.evaluate((raiz) => { window.__mqSale = null; const c = document.querySelector(raiz + " .mq-capa"); new MutationObserver(() => { if (c.classList.contains("sale") && window.__mqSale === null) window.__mqSale = { cortina: !!document.querySelector(".cortina-esfera:not(.fuera)") }; }).observe(c, { attributes: true, attributeFilter: ["class"] }); }, raiz);
// Un .glb de prueba (maquetas digitales): un terreno de n×n cuadros con relieve y su textura PNG dentro del archivo.
// Lleva coordenadas grandes, como los de fotogrametría (Metashape), para probar que el visor los centra.
function glbPrueba(op) {
  op = Object.assign({ n: 40, lado: 100, alto: 6, textura: 256, desplazo: [250000, 1800, 2300000] }, op);
  const zlib = require("zlib");
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const trozo = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const T = op.textura, cruda = Buffer.alloc((T * 3 + 1) * T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const u = x / T, v = y / T, o = y * (T * 3 + 1) + 1 + x * 3; cruda[o] = 60 + 150 * u; cruda[o + 1] = 110 + 100 * v; cruda[o + 2] = (Math.floor(u * 8) + Math.floor(v * 8)) % 2 ? 70 : 120; }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(T, 0); ihdr.writeUInt32BE(T, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", ihdr), trozo("IDAT", zlib.deflateSync(cruda, { level: 1 })), trozo("IEND", Buffer.alloc(0))]);
  const n = op.n, V = (n + 1) * (n + 1), pos = new Float32Array(V * 3), uv = new Float32Array(V * 2), ind = new Uint32Array(n * n * 6), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const k = j * (n + 1) + i, u = i / n, v = j / n, q = [op.desplazo[0] + (u - 0.5) * op.lado, op.desplazo[1] + op.alto * (Math.sin(u * 6) * Math.cos(v * 5) * 0.5 + 0.5), op.desplazo[2] + (v - 0.5) * op.lado];
    pos.set(q, k * 3); uv.set([u, v], k * 2); for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], q[a]); max[a] = Math.max(max[a], q[a]); }
  }
  let w = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ind.set([a, c, b, b, c, d], w); w += 6; }
  const partes = [Buffer.from(pos.buffer), Buffer.from(uv.buffer), Buffer.from(ind.buffer), png], vistas = [], cuerpo = []; let off = 0;
  partes.forEach((x) => { const rel = (4 - (x.length % 4)) % 4; vistas.push({ buffer: 0, byteOffset: off, byteLength: x.length }); cuerpo.push(x, Buffer.alloc(rel)); off += x.length + rel; });
  const json = { asset: { version: "2.0", generator: "prueba" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 } }], textures: [{ source: 0 }], images: [{ bufferView: 3, mimeType: "image/png" }],
    accessors: [{ bufferView: 0, componentType: 5126, count: V, type: "VEC3", min, max }, { bufferView: 1, componentType: 5126, count: V, type: "VEC2" }, { bufferView: 2, componentType: 5125, count: ind.length, type: "SCALAR" }],
    bufferViews: vistas, buffers: [{ byteLength: off }] };
  let txt = Buffer.from(JSON.stringify(json)); txt = Buffer.concat([txt, Buffer.alloc((4 - (txt.length % 4)) % 4, 32)]);
  const cab = Buffer.alloc(12); cab.writeUInt32LE(0x46546c67, 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(12 + 8 + txt.length + 8 + off, 8);
  const cj = Buffer.alloc(8); cj.writeUInt32LE(txt.length, 0); cj.writeUInt32LE(0x4e4f534a, 4);
  const cb = Buffer.alloc(8); cb.writeUInt32LE(off, 0); cb.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([cab, cj, txt, cb, ...cuerpo]);
}
// Un PNG de prueba de w×h, de un color (o con pinta(x, y) → [r, g, b])
function pngPrueba(w, h, color, pinta) {
  const zlib = require("zlib");
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const trozo = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const cruda = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3, c = pinta ? pinta(x, y) : color; cruda[o] = c[0]; cruda[o + 1] = c[1]; cruda[o + 2] = c[2]; }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", ihdr), trozo("IDAT", zlib.deflateSync(cruda, { level: 1 })), trozo("IEND", Buffer.alloc(0))]);
}
// Un .zip de prueba: [[nombre, Buffer, comprimir]] (sin comprimir o con deflate, como los .vtp de 3DVista)
function zipPrueba(entradas) {
  const zlib = require("zlib");
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const locales = [], centrales = []; let off = 0;
  entradas.forEach(([nombre, datos, comprimir]) => {
    const n = Buffer.from(nombre), d = comprimir ? zlib.deflateRawSync(datos) : datos, met = comprimir ? 8 : 0, c = crc(datos);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(met, 8); lh.writeUInt32LE(c, 14); lh.writeUInt32LE(d.length, 18); lh.writeUInt32LE(datos.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(met, 10); ch.writeUInt32LE(c, 16); ch.writeUInt32LE(d.length, 20); ch.writeUInt32LE(datos.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    locales.push(lh, n, d); centrales.push(ch, n); off += 30 + n.length + d.length;
  });
  const cd = Buffer.concat(centrales), fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(entradas.length, 8); fin.writeUInt16LE(entradas.length, 10); fin.writeUInt32LE(cd.length, 12); fin.writeUInt32LE(off, 16);
  return Buffer.concat([...locales, cd, fin]);
}
// Un WAV de prueba (tono suave) de tantos segundos
function wavPrueba(seg) {
  const sr = 8000, k = Math.round(sr * seg), wav = Buffer.alloc(44 + k * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + k * 2, 4); wav.write("WAVE", 8); wav.write("fmt ", 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(k * 2, 40);
  for (let i = 0; i < k; i++) wav.writeInt16LE(Math.round(Math.sin(i / 6) * 1500), 44 + i * 2);
  return wav;
}
const capas = async (p) => (await p.$$eval("#lista li", (l) => l.map((x) => x.innerText.trim().split("\n")[0]))).reverse();
const lotes = async (p) => (await capas(p)).filter((t) => /^Lote/.test(t));
async function irCapas(p) { await p.click('#nav button:has-text("Panoramas")'); await p.waitForTimeout(300); await p.click('#subtabs button:has-text("Capas")'); await p.waitForTimeout(1500); }
// Los tutoriales de primera vez: se avanzan con «Siguiente» hasta que se cierran
async function pasarGuias(p) { for (let i = 0; i < 6; i++) { await p.waitForTimeout(250); if (!(await p.isVisible(".guia-tarjeta").catch(() => false))) return; await p.click('.guia-tarjeta [data-guia="seguir"]'); await p.waitForTimeout(350); } }
async function cerrarGuia(p) { if (await p.isVisible(".guia-tarjeta").catch(() => false)) { await p.keyboard.press("Escape"); await p.waitForTimeout(300); } }
async function dibujarManzana(p, frente, fondo) {
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  await p.click("#add-manzana"); await p.waitForTimeout(500);
  if (await p.isVisible(".guia-tarjeta")) { await p.click('.guia-tarjeta [data-guia="seguir"]'); await p.waitForTimeout(400); } // primera vez: el tutorial
  for (const [x, y] of frente) { await p.mouse.click(x, y); await p.waitForTimeout(120); }
  await p.keyboard.press("Enter"); await p.waitForTimeout(400);
  for (const [x, y] of fondo) { await p.mouse.click(x, y); await p.waitForTimeout(120); }
  await p.keyboard.press("Enter"); await p.waitForTimeout(1400);
  await cerrarGuia(p);
}
const idTour = (p) => p.evaluate(() => (location.hash.match(/t=([a-z0-9-]+)/) || [])[1]);
// Detector de capas pesadas (lección de El Mirador, nov 2026). El iPhone guarda en su propia capa de memoria
// todo lo que va en 3D, se anima (movimiento u opacidad), un canvas, un video o un vidrio esmerilado. Y si algo
// GRANDE se pinta encima de una de esas, también le da su propia capa. Cada capa de pantalla completa pesa
// ~12 MB en un iPhone; con unas 20 Safari cierra la página. Cuenta cuántas capas grandes de más hay.
const MAX_CAPAS_GRANDES = 6; // hoy un tour normal tiene 4 (la esfera, las capas, las asas y el skin), sin importar cuántos lotes
async function capasPesadas(p) {
  return p.evaluate(() => {
    const W = innerWidth, H = innerHeight, rect = (e) => e.getBoundingClientRect();
    const visible = (e) => { const s = getComputedStyle(e); return e.isConnected && s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0; };
    const cruza = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const propias = new Set();
    document.querySelectorAll("body *").forEach((e) => {
      const s = getComputedStyle(e);
      if (/matrix3d|perspective/.test(s.transform) || s.willChange !== "auto" || (s.backdropFilter || s.webkitBackdropFilter || "none") !== "none" || e.tagName === "CANVAS" || e.tagName === "VIDEO") propias.add(e);
    });
    document.getAnimations().forEach((a) => {
      const ef = a.effect, t = ef && ef.target;
      if (t && a.playState === "running" && ef.getKeyframes().some((k) => "transform" in k || "opacity" in k || "scale" in k)) propias.add(t);
    });
    const contexto = (e) => {
      for (let a = e.parentElement; a; a = a.parentElement) {
        const s = getComputedStyle(a);
        if ((s.position !== "static" && s.zIndex !== "auto") || +s.opacity < 1 || s.transform !== "none" || s.isolation === "isolate" || s.filter !== "none") return a;
      }
      return document.documentElement;
    };
    const lista = [...propias].filter(visible), pesadas = [];
    document.querySelectorAll("body *").forEach((g) => {
      if (!visible(g)) return;
      const rg = rect(g);
      if (Math.min(rg.right, W) - Math.max(rg.left, 0) < W * 0.6 || Math.min(rg.bottom, H) - Math.max(rg.top, 0) < H * 0.6) return; // solo lo grande
      const S = contexto(g);
      if (pesadas.some((x) => x !== S && S.contains(x) && x.contains(g))) return; // ya se pinta dentro de otra capa grande
      const debajo = lista.find((c) => c !== g && S.contains(c) && !c.contains(g) && !g.contains(c) && (c.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING) && cruza(rect(c), rg));
      if (debajo) pesadas.push(g);
    });
    const nombre = (e) => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "");
    return { n: pesadas.length, ejemplos: pesadas.slice(0, 4).map(nombre) };
  });
}

// ---------- la revisión ----------
(async () => {
  console.log("\nMozari · revisión completa\n");
  try {
    // Uno y luego el otro: comparten la misma copia de los datos y si arrancan juntos se estorban
    arrancar("worker-estudio", ["--port", "8787", "--local-upstream", "localhost:8787", "--local"]); await listo(ESTUDIO + "/"); // --local: sin la IA de Cloudflare (pediría sesión); el guion sale de prueba
    arrancar("worker-tours", ["--port", "8788", "--inspector-port", "9330"]); await listo(TOURS + "/");
    navegador = await chromium.launch();

    // 1. Escaparate
    const visita = await pagina(null);
    await paso("El escaparate abre con planes y precios", async () => {
      await visita.goto(ESTUDIO + "/"); await visita.waitForTimeout(1500);
      const t = await visita.textContent("body");
      exige(/Pro/.test(t) && /Desarrollos/.test(t) && /Cuenta de prueba/.test(t), "no se ven los planes");
      // Reporte de un usuario (13 nov 2026): «dice gratis y luego hay que pagar». Al usuario se le dice «cuenta de prueba»
      exige(!/\bgratis\b/i.test(t), "el escaparate todavía dice «gratis»");
    }, visita);

    // Revisión de registros (14 nov 2026): desde Instagram, Facebook y TikTok Google no deja entrar (su navegador interno)
    // y en iPhone había 0 entradas desde ahí. /entrar ahora pide abrirlo en Safari o Chrome; desde un navegador normal sigue a Google.
    await paso("Entrar desde Instagram, Facebook o TikTok: pide abrir Mozari en Safari o Chrome (Google no deja entrar ahí)", async () => {
      const UA = {
        instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 345.0.0.32.97 (iPhone14,5; iOS 17_5; es_MX)",
        facebook: "Mozilla/5.0 (Linux; Android 13; SM-A536E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0.6668.100 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/485.0.0.70.77;]",
        tiktok: "Mozilla/5.0 (Linux; Android 12; M2101K6G Build/SKQ1.210908.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 musical_ly_2023405030",
        safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      };
      const pedir = (ua, q) => fetch(ESTUDIO + "/entrar" + (q || ""), { headers: { "user-agent": ua }, redirect: "manual" }).then(async (r) => ({ s: r.status, loc: r.headers.get("location") || "", h: r.status === 200 ? await r.text() : "" }));
      const ig = await pedir(UA.instagram, "?comprar=pro"), fb = await pedir(UA.facebook), tt = await pedir(UA.tiktok), sf = await pedir(UA.safari);
      exige(ig.s === 200 && /Abrir en Safari/.test(ig.h) && /href="x-safari-http:\/\/localhost:8787\/entrar\?comprar=pro"/.test(ig.h) && /Instagram/.test(ig.h), "desde Instagram en iPhone no pidió abrir en Safari (o perdió el plan elegido): " + ig.s + " " + ig.h.slice(0, 120));
      exige(fb.s === 200 && /Abrir en Chrome/.test(fb.h) && /intent:\/\/localhost:8787\/entrar#Intent;scheme=https;package=com\.android\.chrome/.test(fb.h) && /Facebook/.test(fb.h), "desde Facebook en Android no ofreció abrir en Chrome");
      exige(tt.s === 200 && /TikTok/.test(tt.h) && /Copiar el link/.test(tt.h) && /tres puntos/.test(tt.h), "desde TikTok no salió la pantalla para abrir en el navegador");
      exige(sf.s === 302 && /accounts\.google\.com/.test(sf.loc), "desde Safari normal ya no manda a Google: " + sf.s + " " + sf.loc.slice(0, 60));
      // Así se ve en el celular
      const t = await pagina(null, Object.assign({}, devices["iPhone 13"], { userAgent: UA.instagram, acceptDownloads: false }));
      await t.goto(ESTUDIO + "/entrar"); await t.waitForTimeout(600);
      exige(await t.isVisible("#abrir") && await t.isVisible("#copiar"), "en el celular no se ven los botones");
      if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "entrar-desde-instagram.png") });
      exige(!t.errs.length, "errores: " + t.errs.join(" | ").slice(0, 160));
      await t.context().close();
      // El escaparate en el celular: la foto 360 llega hasta 1024 px por cara (antes bajaba 4 MB al abrir)
      const c = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })), piezas = [];
      c.on("request", (r) => { const m = r.url().match(/\/(escaparate-[a-z]+)\/(\d+)\/[a-z]\/\d+\/\d+\.jpg/); if (m) piezas.push([m[1], +m[2]]); });
      await c.goto(ESTUDIO + "/escaparate"); await c.waitForTimeout(5000);
      const niveles = {}; for (const e of ["escaparate-interior", "escaparate-aerea", "escaparate-esfera", "escaparate-mirador", "escaparate-cabo"]) niveles[e] = (await (await fetch(ESTUDIO + "/" + e + "/escena.json")).json()).niveles;
      const grandes = piezas.filter(([e, z]) => niveles[e] && niveles[e][z] && niveles[e][z].size > 1024);
      exige(piezas.length > 0 && !grandes.length, "en el celular el escaparate bajó fotos 360 de más de 1024 px por cara: " + grandes.length + " de " + piezas.length);
      exige(!c.errs.length, "errores en el escaparate: " + c.errs.join(" | ").slice(0, 160));
      await c.context().close();
    });
    // Pedido de Amar (16 nov 2026): portadas nuevas que se intercalan con las esferas del inicio (fotos de cámara,
    // operador y dron entre esfera y esfera) y dos desarrollos con lotes reales.
    await paso("Portadas del sitio: fotos y esferas se intercalan (y en el celular la foto ligera)", async () => {
      const ver = async (p, k) => { await p.click("#esfera-puntos button:nth-child(" + (k + 1) + ")"); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1900); };
      for (const [disp, nom] of [[{ viewport: { width: 1400, height: 900 } }, "compu"], [{ viewport: { width: 1024, height: 768 } }, "laptop"], [Object.assign({}, devices["iPhone 13"]), "cel"]]) {
        const p = await pagina(null, Object.assign({ acceptDownloads: false }, disp)), fotos = [];
        p.on("request", (r) => { const m = r.url().match(/\/(portada-[a-z]+(-cel)?)\.webp/); if (m) fotos.push(m[1]); });
        await p.goto(ESTUDIO + "/escaparate"); await p.waitForTimeout(3500);
        const alAbrir = fotos.slice();
        exige(alAbrir.length <= 1 && !alAbrir.some((x) => /dron|operador/.test(x)), "al abrir bajó fotos que todavía no tocan: " + alAbrir.join(","));
        const nombres = await p.$$eval("#esfera-puntos button", (bs) => bs.map((b) => b.getAttribute("aria-label")));
        exige(nombres.length === 8 && nombres[1] === "Cámara 360" && nombres[4] === "Lotes en la montaña" && nombres[6] === "Lotes con vista al mar", "no salen las 8 portadas en su orden: " + nombres.join(", "));
        await ver(p, 1);
        const f = await p.$eval("#portada-fotos img.ver", (e) => ({ ok: e.complete && e.naturalWidth > 0, op: +getComputedStyle(e).opacity, src: e.src.split("/").pop(), r: e.getBoundingClientRect().height })).catch(() => null);
        const dato = await p.$eval(".esfera-marco .esfera-dato", (e) => +getComputedStyle(e).opacity);
        exige(f && f.ok && f.op > 0.9 && f.r > 200 && dato < 0.1, "la foto de portada no se ve (o sigue «Arrastra para mirar»): " + JSON.stringify(f) + " " + dato);
        exige(nom === "cel" ? /-cel\.webp$/.test(f.src) : !/-cel/.test(f.src), "en " + nom + " bajó la foto equivocada: " + f.src);
        exige(await p.isVisible(".tarjeta-hero h1"), "la foto tapa la tarjeta del inicio");
        // Los puntos quedan sobre la foto o la esfera, no encima del texto de la tarjeta
        const choque = await p.evaluate(() => { const a = document.getElementById("esfera-puntos").getBoundingClientRect(), t = document.querySelector(".tarjeta-hero").getBoundingClientRect(); return a.bottom > t.top + 2 && a.top < t.bottom && a.right > t.left && a.left < t.right; });
        exige(!choque, "los puntos de las portadas quedan encima de la tarjeta");
        if (process.env.CAPTURAS) await p.screenshot({ path: path.join(process.env.CAPTURAS, "portada-foto-" + nom + ".png") });
        await ver(p, 4);
        exige((await p.textContent("#esfera-nombre")) === "Lotes en la montaña" && !(await p.$("#portada-fotos img.ver")) && (await p.$eval(".esfera-marco .esfera-dato", (e) => +getComputedStyle(e).opacity)) > 0.9, "al volver a una esfera no se quita la foto");
        await p.waitForTimeout(1500);
        if (process.env.CAPTURAS) await p.screenshot({ path: path.join(process.env.CAPTURAS, "portada-mirador-" + nom + ".png") });
        await ver(p, 6); await p.waitForTimeout(1500);
        exige((await p.textContent("#esfera-nombre")) === "Lotes con vista al mar", "no cambia a la esfera de vista al mar");
        if (process.env.CAPTURAS) await p.screenshot({ path: path.join(process.env.CAPTURAS, "portada-cabo-" + nom + ".png") });
        exige(!p.errs.length, "errores en el escaparate: " + p.errs.join(" | ").slice(0, 160));
        await p.context().close();
      }
    });
    // Pedido de Amar (11 nov 2026): «Contrata tu tour 360» hasta abajo del sitio. Mapa de Latinoamérica con las 95 ciudades
    // de la red de operadores (de su hoja COLEGAS: solo ciudad y país), 17 banderas, fotos de su carpeta de marca y la
    // solicitud de cotización: le llega al cliente un correo, al dueño un aviso y queda en el Panel de dueño → Solicitudes.
    // Pedido de Amar (17 nov 2026): al enviar, el cliente ve al instante su «Cotización tentativa» membretada (solo terreno o
    // desarrollo con lotes), la guarda como imagen y sigue por WhatsApp con el encargado de producción. Nunca hay tabla pública.
    await paso("Contrata tu tour 360: mapa, solicitud y cotización tentativa al instante (con folio, total + IVA, 50/50, WhatsApp e imagen); sin precio si no es terreno", async () => {
      const v = await pagina(null); await v.goto(ESTUDIO + "/"); await v.waitForTimeout(1200);
      await v.$eval("#contrata", (e) => e.scrollIntoView()); await v.waitForTimeout(1500);
      exige((await v.$$("#puntos-mapa circle")).length === 95, "el mapa no trae las 95 ciudades");
      exige((await v.textContent(".paises-lista")).split("·").length === 17, "no salen los 17 países");
      await v.hover('#puntos-mapa circle[data-c^="Lima"]'); await v.waitForTimeout(300);
      exige(/Lima, Perú/.test(await v.textContent("#mapa-dato")), "al pasar por un punto no sale su ciudad");
      exige(!/\+?\d{7,}|@/.test(await v.$eval("#mapa", (e) => e.innerHTML)), "el mapa trae datos de los operadores (teléfono o correo)");
      // Antes de enviar no hay precios en ninguna parte del sitio
      const html0 = await v.content();
      exige(!/Levantamiento con dron|Lotificación \(|por lote|\$3,500|\$8,000|\$25,000/.test(html0), "el sitio muestra tarifas antes de pedir la cotización");
      await v.click("[data-cotizar]"); await v.waitForTimeout(500);
      exige(await v.isVisible("#dlg-cot") && await v.isVisible("#cot-form") && !(await v.isVisible("#cot-listo")) && !(await v.isVisible("#cot-cotz")), "no abre el formulario de cotización");
      await v.click("#cot-enviar"); await v.waitForTimeout(300);
      exige(/Elige qué quieres mostrar/.test(await v.textContent("#cot-error")), "sin datos no avisa qué falta");
      const correo = "cliente-" + Date.now() + "@prueba.mx";
      await v.click('.opciones input[value="terreno"] + span'); await v.selectOption('#cot-form [name="pais"]', "México");
      exige(await v.isVisible("#cot-lotes"), "en terreno no pregunta cuántos lotes");
      await v.fill('#cot-form [name="ciudad"]', "León"); await v.fill('#cot-form [name="tamano"]', "5 hectáreas, 80 lotes");
      await v.fill('#cot-form [name="nombre"]', "Ana Prueba"); await v.fill('#cot-form [name="whatsapp"]', "+52 477 123 4567"); await v.fill('#cot-form [name="correo"]', correo);
      await v.fill('#cot-form [name="mas"]', "Ya tengo el plano en PDF"); await v.waitForTimeout(2600);
      await v.click("#cot-enviar"); await v.waitForTimeout(400);
      exige(/cuántos lotes/.test(await v.textContent("#cot-error")), "sin lotes no avisa que faltan");
      await v.fill('#cot-form [name="lotes"]', "300");
      if (process.env.CAPTURAS) await v.screenshot({ path: path.join(process.env.CAPTURAS, "contrata-formulario.png") });
      await v.click("#cot-enviar"); await v.waitForTimeout(2500);
      exige(await v.isVisible("#cot-cotz") && !(await v.isVisible("#cot-form")), "no salió la cotización tentativa: " + (await v.textContent("#cot-error").catch(() => "")));
      const cz = await v.textContent("#cot-cotz"), folio = await v.textContent("#cotz-folio");
      // 3,500 + 3,000 + 300 × 20 = 12,500 (entre 8,000 y 25,000); anticipo y contraentrega de 6,250
      exige(/^MZ-\d{6}-[A-Z0-9]{4}$/.test(folio) && /COTIZACIÓN TENTATIVA/.test(cz) && /Ana Prueba/.test(cz) && /León, México/.test(cz) && /\$12,500/.test(cz) && (cz.match(/\$6,250/g) || []).length === 2 &&
        /\+ IVA/.test(cz) && /viáticos aparte/i.test(cz) && /Vigencia 7 días/.test(cz) && /junta de revisión, valoración y planeación/.test(cz) && /esta misma semana/.test(cz) && /Levantamiento con dron\s*\$3,500/.test(cz) && /300 lotes × \$20\)\s*\$6,000/.test(cz), "la cotización no trae lo que debe: " + cz.replace(/\s+/g, " ").slice(0, 400));
      const wa = await v.getAttribute("#cotz-wa", "href"), msg = decodeURIComponent((wa.split("?text=")[1] || ""));
      exige(/^https:\/\/wa\.me\/524777217228\?text=/.test(wa) && msg.includes(folio) && /Ana Prueba/.test(msg) && /León, México/.test(msg) && /300 lotes/.test(msg) && /\$12,500/.test(msg), "el WhatsApp no lleva el folio, nombre, ubicación, lotes y total: " + msg);
      exige(/Seguir con el encargado de producción/.test(await v.textContent("#cotz-wa")), "falta el botón «Seguir con el encargado de producción»");
      if (process.env.CAPTURAS) await v.screenshot({ path: path.join(process.env.CAPTURAS, "cotizacion-compu.png") });
      // En un celular se lee completa, sin salirse de la pantalla
      await v.setViewportSize({ width: 390, height: 844 }); await v.waitForTimeout(500);
      exige(await v.evaluate(() => [...document.querySelectorAll("#cot-cotz *")].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)), "en el celular la cotización se sale de la pantalla");
      if (process.env.CAPTURAS) await v.screenshot({ path: path.join(process.env.CAPTURAS, "cotizacion-cel.png") });
      await v.setViewportSize({ width: 1400, height: 900 }); await v.waitForTimeout(300);
      const [dl] = await Promise.all([v.waitForEvent("download", { timeout: 15000 }), v.click("#cotz-guardar")]);
      const png = fs.readFileSync(await dl.path());
      exige(dl.suggestedFilename() === "Cotizacion-" + folio + ".png" && png.slice(1, 4).toString() === "PNG" && png.readUInt32BE(16) === 1800 && png.length > 20000, "no se guardó la cotización como imagen: " + dl.suggestedFilename() + " " + png.length);
      if (process.env.CAPTURAS) fs.copyFileSync(await dl.path(), path.join(process.env.CAPTURAS, "cotizacion-imagen.png"));
      // Robots: el campo escondido lleno se contesta «ok» pero no se guarda
      const trampa = await v.evaluate(() => fetch("cotizar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tipo: "casa", pais: "Perú", ciudad: "Lima", nombre: "Robot", whatsapp: "+51 999 999 999", correo: "robot@prueba.mx", sitio: "http://spam" }) }).then((r) => r.status));
      exige(trampa === 200, "la trampa para robots no respondió");
      await v.context().close();
      // Correo al cliente (Email Service simulado: queda en el registro de wrangler)
      await espera(1500);
      const reg = fs.readFileSync(path.join(DATOS, "worker-estudio.log"), "utf8").split("send_email binding called").slice(1).filter((b) => b.includes("To: " + correo));
      exige(reg.length === 1 && /cotizaci=C3=B3n tentativa|cotización tentativa/i.test(reg[0]), "al cliente no le llegó su correo con la cotización tentativa");
      // Otro tipo (casa): sin precio, «en minutos» y el mismo botón de WhatsApp (en el celular)
      const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); await m.goto(ESTUDIO + "/"); await m.waitForTimeout(1000);
      await m.click("[data-cotizar]"); await m.waitForTimeout(500);
      await m.click('.opciones input[value="casa"] + span'); exige(!(await m.isVisible("#cot-lotes")), "en casa pregunta lotes");
      await m.selectOption('#cot-form [name="pais"]', "Honduras"); await m.fill('#cot-form [name="ciudad"]', "Tegucigalpa");
      await m.fill('#cot-form [name="nombre"]', "Luis Casa"); await m.fill('#cot-form [name="whatsapp"]', "+504 9999 8888"); await m.fill('#cot-form [name="correo"]', "casa-" + Date.now() + "@prueba.mx");
      await m.waitForTimeout(3100); await m.click("#cot-enviar"); await m.waitForTimeout(2500);
      const lt = await m.textContent("#cot-listo").catch(() => ""), waC = await m.getAttribute("#cot-wa-sin", "href").catch(() => "");
      exige(await m.isVisible("#cot-listo") && /en minutos/.test(lt) && /MZ-\d{6}-/.test(lt) && !/\$/.test(await m.textContent("#dlg-cot")) && /^https:\/\/wa\.me\/524777217228\?text=/.test(waC) && /Luis Casa/.test(decodeURIComponent(waC)) && /Tegucigalpa, Honduras/.test(decodeURIComponent(waC)), "una casa no debe llevar precio y sí el WhatsApp: " + lt.slice(0, 160));
      if (process.env.CAPTURAS) await m.screenshot({ path: path.join(process.env.CAPTURAS, "cotizacion-sin-precio-cel.png") });
      const anchoBien = await m.evaluate(() => [...document.querySelectorAll("#cot-listo > *")].every((e) => e.getBoundingClientRect().right <= innerWidth + 1));
      exige(anchoBien, "en el celular algo se sale de la pantalla en la confirmación");
      await m.context().close();
      // Topes: pocos lotes dan el mínimo y muchísimos el máximo (viáticos aparte)
      const pide = (lotes, nombre) => fetch(ESTUDIO + "/cotizar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tipo: "terreno", lotes, pais: "México", ciudad: "Silao", nombre, whatsapp: "+52 477 000 0000", correo: nombre.toLowerCase().replace(/\s/g, "") + "@prueba.mx" }) }).then((r) => r.json());
      const qmin = (await pide(10, "Min Prueba")).cotizacion, qmax = (await pide(5000, "Max Prueba")).cotizacion;
      exige(qmin.total === 8000 && qmin.ajuste === "minimo" && qmin.anticipo === 4000 && qmax.total === 25000 && qmax.ajuste === "maximo" && qmax.contraentrega === 12500, "los topes no cuadran: " + JSON.stringify([qmin.total, qmax.total]));
      // El correo que le llega al dueño trae la misma cotización
      const { htmlCotizacion, textoCotizacion } = await import(path.join(__dirname, "../nube/correos.js"));
      const dd = await pagina(DUENO), guardada = (await dd.evaluate(() => fetch("api/admin/cotizaciones").then((r) => r.json()))).cotizaciones.find((x) => x.nombre === "Ana Prueba"); await dd.context().close();
      const tx = textoCotizacion(guardada, guardada.cotizacion), hx = htmlCotizacion(guardada, guardada.cotizacion);
      exige(tx.includes(folio) && /TOTAL TENTATIVO: \$12,500 MXN \+ IVA/.test(tx) && /Anticipo 50% para agendar: \$6,250/.test(tx) && hx.includes(folio) && hx.includes("#D5FF40") && hx.includes("$12,500"), "el correo del dueño no trae la misma cotización");
      // Panel de dueño → Solicitudes
      const d = await pagina(DUENO);
      const l = (await d.evaluate(() => fetch("api/admin/cotizaciones").then((r) => r.json()))).cotizaciones;
      const ana = l.find((x) => x.correo === correo);
      exige(l.length === 4 && ana && ana.estado === "nueva" && ana.ciudad === "León" && ana.lotes === 300 && ana.cotizacion && ana.cotizacion.total === 12500 && !l.some((x) => x.nombre === "Robot"), "la solicitud no quedó guardada bien: " + JSON.stringify(l).slice(0, 200));
      await d.click('#nav button:has-text("Mis Tours")'); await d.waitForTimeout(800);
      await d.click("#ver-cuentas"); await d.waitForTimeout(1200);
      await d.click('[data-dueno="solicitudes"]'); await d.waitForTimeout(1200);
      exige(/León, México/.test(await d.textContent("#cuentas")) && await d.$('#cuentas a[href^="https://wa.me/524771234567"]') && (await d.textContent("#cuentas")).includes(folio), "la solicitud no sale en el Panel de dueño con su WhatsApp y su folio");
      // Tarifas editables en el panel
      await d.click(".tarifas-cot summary"); await d.waitForTimeout(300);
      exige((await d.inputValue('[data-tarifa="dron"]')) === "3500" && (await d.inputValue('[data-tarifa="porLote"]')) === "20" && (await d.inputValue('[data-tarifa="whatsapp"]')) === "524777217228", "las tarifas no salen en el panel");
      if (process.env.CAPTURAS) await d.screenshot({ path: path.join(process.env.CAPTURAS, "panel-solicitudes.png") });
      await d.fill('[data-tarifa="porLote"]', "25"); await d.click("[data-tarifas-guardar]"); await d.waitForTimeout(1200);
      exige((await d.evaluate(() => fetch("api/admin/cotizacion-tarifas").then((r) => r.json()))).tarifas.porLote === 25, "no se guardó la tarifa nueva");
      await d.evaluate(() => fetch("api/admin/cotizacion-tarifas", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ porLote: 20 }) }));
      exige([401, 403].includes((await fetch(ESTUDIO + "/api/admin/cotizacion-tarifas")).status), "las tarifas se pueden leer sin ser el dueño");
      await d.selectOption('[data-sol="' + ana.id + '"]', "cotizada"); await d.waitForTimeout(1200);
      exige((await d.evaluate(() => fetch("api/admin/cotizaciones").then((r) => r.json()))).cotizaciones.find((x) => x.id === ana.id).estado === "cotizada", "no se guardó el estado de la solicitud");
      exige(!d.errs.length, "errores: " + d.errs.join(" | ").slice(0, 160));
      await d.context().close();
    });

    // 2. Dueño: tour completo
    const a = await pagina(DUENO);
    // El dueño ya vio los tutoriales nuevos (se prueban con una cuenta Pro); así no estorban a las demás pruebas
    await a.evaluate(async (l) => { for (const k of l) await fetch("api/guias/" + k, { method: "POST" }); }, GUIAS_NUEVAS); // uno por uno: en paralelo se pisaban y alguno no quedaba await a.reload(); await a.waitForTimeout(2500); await cerrarAnuncio(a);
    let tour = null;
    await paso("Crear un tour y subir una esfera", async () => { await nuevoTour(a, "Revision"); tour = await idTour(a); exige(tour, "sin id de tour"); }, a);
    await paso("Vista previa del tour", async () => {
      await a.click('button:has-text("Vista previa")'); await a.waitForTimeout(3500);
      exige(await a.$("#previa canvas"), "la vista previa no dibujó la esfera");
      await a.keyboard.press("Escape"); await a.waitForTimeout(500);
    }, a);
    await paso("Dibujar un lote a mano y marcarlo vendido", async () => {
      await irCapas(a);
      await a.click("#add-lote"); await a.waitForTimeout(300); await pasarGuias(a);
      for (const [x, y] of [[460, 700], [560, 700], [560, 780], [460, 780]]) { await a.mouse.click(x, y); await a.waitForTimeout(120); }
      await a.keyboard.press("Enter"); await a.waitForTimeout(800);
      exige((await lotes(a)).length === 1, "no apareció el lote");
      await a.click('[data-estado="vendido"]'); await a.waitForTimeout(400);
      await a.click('[data-acc="quitar-lote"]').catch(() => {}); // lo deja como polígono para no estorbar
      await a.waitForTimeout(400);
    }, a);
    await paso("Manzana con 10 lotes", async () => {
      await dibujarManzana(a, [[500, 640], [620, 630], [740, 625], [860, 630], [980, 640]], [[480, 800], [740, 800], [1000, 800]]);
      const l = await lotes(a);
      exige(l.length === 10, "salieron " + l.length + " lotes en vez de 10");
    }, a);
    await paso("Un número de lote escrito a mano se respeta al ajustar la manzana", async () => {
      await a.click('#lista li:has-text("Lote 3 ·")'); await a.waitForTimeout(500);
      await a.fill('[data-k="lote.numero"]', "30"); await a.press('[data-k="lote.numero"]', "Tab"); await a.waitForTimeout(500);
      await a.click('#lista li:has-text("Manzana 1")'); await a.waitForTimeout(500);
      await a.click('[data-mz-n="1"]'); await a.waitForTimeout(700); await a.click("[data-mz-parejo]"); await a.waitForTimeout(700);
      const l = await lotes(a);
      exige(l.length === 11, "no se agregó el lote (" + l.length + ")");
      exige(l.some((t) => /^Lote 30 ·/.test(t)) && !l.some((t) => /^Lote 3 ·/.test(t)), "el número 30 se perdió");
    }, a);
    await paso("Dos manzanas: cada una con su número y sus lotes no se mezclan", async () => {
      await dibujarManzana(a, [[520, 560], [980, 560]], [[520, 600], [980, 600]]);
      const c = await capas(a);
      exige(c.includes("Manzana 1") && c.includes("Manzana 2"), "las manzanas no tienen números distintos: " + c.filter((t) => /Manzana/.test(t)).join(", "));
      await a.click('#lista li:has-text("Lote 2 · M1")'); await a.waitForTimeout(400);
      await a.click('[data-estado="vendido"]'); await a.waitForTimeout(400);
      const colores = await a.$$eval("#lista li", (l) => l.filter((x) => /^Lote 2 ·/.test(x.innerText)).map((x) => x.innerText.split("\n")[0] + "=" + getComputedStyle(x.querySelector(".punto-estado")).backgroundColor));
      exige(colores.filter((x) => /M1=/.test(x) && /229, 72, 77/.test(x)).length === 1, "el Lote 2 · M1 no quedó vendido");
      exige(!colores.some((x) => /M2=/.test(x) && /229, 72, 77/.test(x)), "también se marcó vendido el de la otra manzana");
    }, a);
    await paso("Desde un lote se puede editar la manzana completa", async () => {
      await a.click('[data-acc="ir-manzana"]'); await a.waitForTimeout(400);
      exige(/Manzana/.test(await a.textContent("#props-titulo")), "no se abrió la manzana");
    }, a);
    await paso("La rueda del mouse acerca la vista aunque el cursor esté sobre un lote", async () => {
      const zona = { x: 385, y: 110, width: 715, height: 780 };
      const antes = await a.screenshot({ clip: zona });
      await a.mouse.move(740, 700); await a.mouse.wheel(0, -400); await a.waitForTimeout(600);
      exige(!antes.equals(await a.screenshot({ clip: zona })), "la vista no cambió");
      await a.mouse.wheel(0, 400); await a.waitForTimeout(400);
    }, a);
    await paso("Barra espaciadora: sale la manita y arrastrar gira la esfera sin mover ni seleccionar lotes", async () => {
      await a.keyboard.press("Escape"); await a.waitForTimeout(300);
      const lote = await a.$$eval(".cp-pol", (ps) => { const r = ps.map((p) => p.getBoundingClientRect()).find((r) => r.width > 20 && r.height > 8 && r.x > 400 && r.y > 150 && r.y < 850); return r && [r.x + r.width / 2, r.y + r.height / 2]; });
      exige(lote, "no encontré un lote en la esfera");
      await a.mouse.click(lote[0], lote[1]); await a.waitForTimeout(400);
      exige((await a.textContent("#props-titulo")) !== "Propiedades", "sin la manita, el clic debería tomar el lote");
      await a.keyboard.press("Escape"); await a.waitForTimeout(300);
      await a.keyboard.down("Space"); await a.waitForTimeout(150);
      exige(await a.evaluate(() => document.body.classList.contains("mano")), "no se activó la manita");
      exige((await a.$eval("#ed-stage", (e) => getComputedStyle(e).cursor)) === "grab", "el cursor no es la manita");
      const zona = { x: 385, y: 110, width: 715, height: 780 };
      const antes = await a.screenshot({ clip: zona });
      await a.mouse.down(); await a.mouse.move(lote[0] + 160, lote[1] + 20, { steps: 8 });
      exige((await a.$eval("#ed-stage", (e) => getComputedStyle(e).cursor)) === "grabbing", "al arrastrar no cierra la manita");
      await a.mouse.up(); await a.waitForTimeout(500);
      exige(!antes.equals(await a.screenshot({ clip: zona })), "la esfera no giró");
      exige((await a.textContent("#props-titulo")) === "Propiedades", "se tomó un lote: " + (await a.textContent("#props-titulo")));
      await a.mouse.click(lote[0], lote[1]); await a.waitForTimeout(400);
      exige((await a.textContent("#props-titulo")) === "Propiedades", "un clic con la manita seleccionó algo");
      await a.keyboard.up("Space"); await a.waitForTimeout(150);
      exige(!(await a.evaluate(() => document.body.classList.contains("mano"))), "la manita no se quitó al soltar la barra");
      await a.mouse.move(lote[0] - 160, lote[1] - 20); await a.mouse.down(); await a.mouse.move(lote[0], lote[1], { steps: 8 }); await a.mouse.up(); await a.waitForTimeout(300);
    }, a);
    await paso("Punto de interés: sigue a la cámara o fijo en el entorno 3D", async () => {
      await a.keyboard.press("Escape"); await a.click("#add-pi"); await a.waitForTimeout(600); await pasarGuias(a);
      exige(await a.$(".cp-interes"), "no apareció el punto de interés");
      exige(!(await a.$eval(".cp-interes", (e) => e.classList.contains("en3d"))), "debería empezar siguiendo a la cámara");
      await a.click('[data-k="en3d"][data-v="true"]'); await a.waitForTimeout(600);
      exige(await a.$eval(".cp-interes", (e) => e.classList.contains("en3d") && /perspective/.test(e.style.transform)), "no quedó fijo en 3D");
      for (const [k, v] of [["t3d.rotar", "30"], ["t3d.inclinar", "40"]]) await a.$eval('[data-k="' + k + '"]', (e, val) => { e.value = val; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
      await a.waitForTimeout(500);
      exige(await a.$eval(".cp-interes", (e) => /rotateX\(40deg\)/.test(e.style.transform) && /rotateZ\(30deg\)/.test(e.style.transform)), "no se puede rotar ni inclinar en 3D");
      await a.click('[data-acc="t3d-reset"]'); await a.waitForTimeout(400);
      await a.click('[data-k="en3d"][data-v="false"]'); await a.waitForTimeout(600);
      exige(await a.$eval(".cp-interes", (e) => !e.classList.contains("en3d") && /translate\(/.test(e.style.transform)), "no regresó a seguir la cámara");
    }, a);
    await paso("Laboratorio · calle curva y esquinas redondeadas", async () => {
      await a.click('#lista li:has-text("Manzana 1")'); await a.waitForTimeout(500);
      const cuantos = (await lotes(a)).length;
      exige(await a.$("[data-mz-suave]"), "no aparecen las herramientas de curva para el dueño");
      await a.click("[data-mz-suave]"); await a.waitForTimeout(500); await a.click("[data-mz-esquinas]"); await a.waitForTimeout(600);
      exige(await a.$$eval(".mz-asa.curva", (l) => l.length) > 0 && await a.$$eval(".mz-asa.radio", (l) => l.length) > 0, "no salen las manijas rojas");
      exige((await lotes(a)).length === cuantos, "cambió la cantidad de lotes");
      await a.click('[data-mz-modo="lotes"]'); await a.waitForTimeout(400); // de regreso a los puntos verdes
    }, a);
    await paso("Manzana doble y fila de atrás desfasada", async () => {
      const antes = (await lotes(a)).length; // manzana 1 (11 lotes) + manzana 2 (10)
      await a.check('[data-k="_mzDoble"]').catch(async () => { await a.click("text=Doble: lotes por los dos lados"); });
      await a.waitForTimeout(800);
      exige((await lotes(a)).length === antes + 11, "la doble no duplicó los 11 lotes (" + (await lotes(a)).length + ")");
      await a.fill('[data-mz="nB"]', "7"); await a.press('[data-mz="nB"]', "Enter"); await a.waitForTimeout(800);
      exige((await lotes(a)).length === antes + 7, "la fila de atrás no tomó 7 lotes (" + (await lotes(a)).length + ")");
    }, a);
    await paso("Laboratorio · ficha diseñada del lote", async () => {
      await a.click('#subtabs button:has-text("Fichas técnicas")'); await a.waitForTimeout(1200); await pasarGuias(a);
      exige(await a.isVisible("#ficha-editor"), "no aparece el creador de fichas");
      await a.check('[data-fe="activa"]'); await a.waitForTimeout(500);
      exige(await a.$("#fe-lienzo .ficha-d"), "no se dibuja la ficha");
      const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEklEQVR4nGPgyt/8Hx9mGBkKACvRisEGqcWiAAAAAElFTkSuQmCC", "base64");
      await a.setInputFiles("#fe-logo2", { name: "inmobiliaria.png", mimeType: "image/png", buffer: png });
      await a.waitForSelector("#fe-lienzo .fd-logo2", { timeout: 8000 }).catch(() => {}); // se sube y luego se dibuja: a veces tarda más de 2 s
      exige(await a.$("#fe-lienzo .fd-logo2"), "el segundo logo no sale al pie de la ficha");
      await a.click('[data-fe-plantilla="ubicacion"]'); await a.waitForTimeout(400); await a.click('[data-fe-plantilla="banda"]'); await a.waitForTimeout(400);
      exige(await a.$("#fe-lienzo .fd-pie .fd-logo2"), "la banda de color perdió el segundo logo");
    }, a);
    await paso("Laboratorio · interiorismo: ficha técnica con plano, datos y planes de pago que recalculan el precio", async () => {
      const foto = (p, n) => (process.env.CAPTURAS ? p.screenshot({ path: path.join(process.env.CAPTURAS, n + ".png") }) : null);
      const png = await a.evaluate(() => { const c = document.createElement("canvas"); c.width = 300; c.height = 420; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 300, 420); g.lineWidth = 8; g.strokeRect(20, 20, 260, 380); g.lineWidth = 4; g.beginPath(); g.moveTo(20, 220); g.lineTo(180, 220); g.lineTo(180, 400); g.stroke(); return c.toDataURL("image/png").split(",")[1]; });
      const fila = await a.$eval("#lotes-tabla tr[data-k]", (tr) => tr.dataset.k);
      await a.click('#lotes-tabla tr[data-k="' + fila + '"] [data-estado="disponible"]'); await a.waitForTimeout(400);
      await a.fill('#lotes-tabla tr[data-k="' + fila + '"] [data-campo="precio"]', "610456"); await a.waitForTimeout(400);
      exige(await a.$('[data-fe-plantilla="tecnica"]'), "no está el diseño Técnica en el Laboratorio");
      await a.click('[data-fe-plantilla="tecnica"]'); await a.waitForTimeout(500);
      await a.selectOption("#fe-muestra", fila); await a.waitForTimeout(500);
      await a.click("[data-ft-mas-tipo]"); await a.waitForTimeout(500);
      const T = '[data-ft-tipo="0"] ';
      await a.fill(T + '[data-ft-t="nombre"]', "A"); await a.fill(T + '[data-ft-t="int"]', "68.58"); await a.fill(T + '[data-ft-t="ext"]', "10.70");
      for (const [i, v] of [[0, "1"], [1, "2.0"], [2, "1"], [3, "Closet"]]) await a.fill(T + '[data-ft-dv="' + i + '"]', v);
      await a.setInputFiles(T + "[data-ft-plano]", { name: "plano-a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") }); await a.waitForTimeout(2000);
      await a.selectOption(T + '[data-ft-t="esfera"]', { index: 1 }); await a.waitForTimeout(400);
      await a.click("[data-ft-mas-plan]"); await a.waitForTimeout(300); await a.click("[data-ft-mas-plan]"); await a.waitForTimeout(300);
      await a.fill('[data-ft-pt="0"]', "40% de enganche, 30% a 18 meses y 30% a la entrega"); await a.fill('[data-ft-pd="0"]', "20");
      await a.fill('[data-ft-pt="1"]', "30% de enganche y 70% a la entrega"); await a.fill('[data-ft-pd="1"]', "8");
      await a.fill('[data-fe="extraT"]', "Paquete llave en mano"); await a.fill('[data-fe="extraM"]', "39000"); await a.fill('[data-fe="notas"]', "Reserva con $10,000");
      await a.selectOption("#ft-tipo-muestra", { index: 1 }); await a.waitForTimeout(500);
      await a.fill("#ft-vista-muestra", "Laguna"); await a.waitForTimeout(600);
      const f = "#fe-lienzo .fd-tecnica";
      exige(await a.$(f + " .ft-plano img"), "la ficha no muestra el plano del tipo");
      const tabla = (await a.textContent(f + " .ft-tabla")).replace(/\s+/g, " ");
      exige(/Tipo ?A/.test(tabla) && /Recámaras ?1/.test(tabla) && /Vista ?Laguna/.test(tabla), "faltan datos en la tabla: " + tabla);
      exige(/79\.28 m²/.test(await a.textContent(f + " .ft-sup")), "no suma la superficie total");
      const fin = () => a.textContent(f + ' [data-ft-v="final"]');
      exige(/527,365/.test(await fin()), "precio final con el primer plan: " + (await fin()));
      await a.click(f + ' [data-ft-plan="1"]'); await a.waitForTimeout(200);
      exige(/600,620/.test(await fin()), "al elegir otro plan no se recalculó: " + (await fin()));
      exige(await a.$(f + " .ft-360"), "falta el botón Recorrido 360");
      await a.$eval("#fe-lienzo", (e) => e.scrollIntoView({ block: "start" })); await a.waitForTimeout(300); await foto(a, "interior-ficha-editor");
    }, a);
    await paso("Laboratorio · interiorismo: skin Interior con menú por espacios y la ficha técnica en el tour", async () => {
      const foto = (p, n) => (process.env.CAPTURAS ? p.screenshot({ path: path.join(process.env.CAPTURAS, n + ".png") }) : null);
      try {
        await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(1200); await pasarGuias(a);
        exige(await a.$('[data-sk-k="plantilla"][data-v="interior"]'), "no está la plantilla Interior");
        await a.click('[data-sk-k="plantilla"][data-v="interior"]'); await a.waitForTimeout(900);
        exige(await a.$("#sk-ui.t-interior .i-espacio"), "no se dibuja la skin Interior");
        exige((await a.textContent("#sk-ui .i-espacio b")).trim().length > 0, "no dice el nombre del espacio");
        await a.click('#sk-ui [data-sk="cajon"]'); await a.waitForTimeout(300);
        exige(await a.isVisible("#sk-ui .i-menu"), "no abre el menú de espacios");
        await foto(a, "interior-skin"); await a.click('#sk-ui [data-sk="cajon"]'); await a.waitForTimeout(200);
        await a.click('#subtabs button:has-text("9:16")'); await a.waitForTimeout(1000); await foto(a, "interior-skin-v");
        await a.click('#subtabs button:has-text("16:9")'); await a.waitForTimeout(600);
        // Vista previa: tocar la unidad A abre la ficha técnica y «Recorrido 360» lleva a su esfera
        await a.click('button:has-text("Vista previa")'); await a.waitForTimeout(3500);
        const centros = await a.$$eval("#previa path.cp-pol.con-accion", (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width * r.height]; }).filter((x) => x[2] > 80 && x[0] > 0 && x[1] > 0 && x[0] < 1400 && x[1] < 900).sort((p, q) => q[2] - p[2]));
        let abierta = false;
        for (const [x, y] of centros) {
          await a.mouse.click(x, y); await a.waitForTimeout(600);
          if (await a.$("#previa .pop .fd-tecnica .ft-360")) { abierta = true; break; }
          if (await a.$("#previa .pop .pop-x")) { await a.click("#previa .pop .pop-x"); await a.waitForTimeout(300); }
        }
        exige(abierta, "en la vista previa la unidad A no abrió la ficha técnica (" + centros.length + " lotes tocados)");
        await foto(a, "interior-ficha-tour");
        await a.click("#previa .pop .ft-360"); await a.waitForTimeout(1200);
        exige(!(await a.isVisible("#previa .pop .pop-caja")), "Recorrido 360 no cerró la ficha");
        await a.keyboard.press("Escape"); await a.waitForTimeout(600);
      } finally {
        if (await a.isVisible("#previa")) { await a.keyboard.press("Escape"); await a.waitForTimeout(400); await a.keyboard.press("Escape"); await a.waitForTimeout(400); }
        await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(800);
        await a.click('[data-sk-k="plantilla"][data-v="cine"]'); await a.waitForTimeout(500);
        await a.click('#nav button:has-text("Panoramas")'); await a.waitForTimeout(800); await a.click('#subtabs button:has-text("Fichas técnicas")'); await a.waitForTimeout(1000);
        await a.click('[data-fe-plantilla="banda"]'); await a.waitForTimeout(500);
      }
    }, a);
    await paso("Laboratorio · Edificio: la fachada se parte en pisos y departamentos numerados por piso", async () => {
      const foto = (p, n) => (process.env.CAPTURAS ? p.screenshot({ path: path.join(process.env.CAPTURAS, n + ".png") }) : null);
      await irCapas(a); await a.keyboard.press("Escape"); await a.waitForTimeout(300);
      exige(await a.isVisible("#add-edificio"), "no está el botón Edificio");
      await a.click("#add-edificio"); await a.waitForTimeout(400); await pasarGuias(a);
      for (const [x, y] of [[905, 470], [620, 285], [900, 278], [615, 480]]) { await a.mouse.click(x, y); await a.waitForTimeout(180); }
      await a.waitForTimeout(900);
      exige(/^Edificio/.test(await a.textContent("#props-titulo")), "no se creó el edificio: " + (await a.textContent("#props-titulo")));
      const deps = async () => (await capas(a)).filter((t) => / · Torre A$/.test(t));
      let d = await deps();
      exige(d.length === 32, "debían salir 8 pisos × 4 = 32 departamentos y salieron " + d.length);
      exige(d.some((t) => /^Depto 801 /.test(t)) && d.some((t) => /^Depto 104 /.test(t)), "no se numeran por piso como «Depto 801… arriba, 101… abajo»: " + d.slice(0, 6).join(", "));
      const caja = await a.evaluate(() => { const l = [...document.querySelectorAll("#ed-stage path.cp-pol")].map((e) => e.getBoundingClientRect()).filter((r) => r.top > 260 && r.bottom < 500 && r.width > 4); return l.length; });
      exige(caja >= 32, "los departamentos no se dibujan en la fachada (" + caja + ")");
      await foto(a, "edificio");
      // Nodos verdes: uno por punta de cada línea de piso y de cada división (7 pisos + 3 divisiones, en sus 2 puntas)
      const nodos = await a.$$eval("#ed-stage .mz-asa.corte", (l) => l.map((e) => [+e.getAttribute("cx"), +e.getAttribute("cy")]));
      exige(nodos.length === 20, "debían salir 20 nodos verdes y salieron " + nodos.length);
      const r0 = await a.$eval("#ed-stage", (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y]; });
      const [nx, ny] = nodos[0];
      await a.mouse.move(r0[0] + nx, r0[1] + ny); await a.mouse.down(); await a.mouse.move(r0[0] + nx, r0[1] + ny + 14, { steps: 6 }); await a.mouse.up(); await a.waitForTimeout(600);
      exige(await a.$("[data-ed-parejo]"), "mover un nodo verde no cambió el piso");
      await a.selectOption('[data-ed="unidad"]', "Loft"); await a.waitForTimeout(500);
      exige((await deps()).every((t) => /^Loft /.test(t)), "no se cambió el nombre de los departamentos a Loft");
      await a.click('[data-ed-n="pisos"][data-d="1"]'); await a.waitForTimeout(500);
      d = await deps();
      exige(d.length === 36 && d.some((t) => /^Loft 901 /.test(t)), "al agregar un piso no salió el 9.º: " + d.length);
      await a.fill('[data-ed="prefijo"]', "A-"); await a.press('[data-ed="prefijo"]', "Tab"); await a.waitForTimeout(500);
      exige((await deps()).some((t) => /^Loft A-901 /.test(t)), "el prefijo no se aplicó");
      // Un departamento con su propio color, sin cambiar los demás
      await a.click('#lista li:has-text("Loft A-901 ")'); await a.waitForTimeout(500);
      await a.$eval('[data-k="lote.colorPropio"][type="color"]', (e) => { e.value = "#3366ff"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }); await a.waitForTimeout(500);
      const fills = await a.$$eval("#ed-stage path.cp-pol", (l) => l.map((e) => getComputedStyle(e).getPropertyValue("--f").trim()));
      exige(fills.filter((f) => /#3366ff/i.test(f)).length === 1, "el color propio no quedó en un solo departamento: " + fills.filter((f) => /#3366ff/i.test(f)).length);
      await a.click('[data-acc="ir-manzana"]'); await a.waitForTimeout(400);
      exige(/^Edificio/.test(await a.textContent("#props-titulo")), "desde el departamento no se regresa al edificio");
      await a.click("#props-titulo"); await a.keyboard.press("Delete"); await a.waitForTimeout(600);
      exige(!(await deps()).length, "al borrar el edificio quedaron departamentos");
    }, a);
    let link = null;
    await paso("Publicar y abrir el tour público en computadora", async () => {
      await a.click('#nav button:has-text("Publicar")'); await a.waitForTimeout(800);
      // La descarga (.zip) se ve antes de publicar, apagada y con la razón (antes no aparecía y no se encontraba)
      exige(await a.$('#proximo .pub-hosting button[disabled]:has-text("Descargar tour (.zip)")'), "antes de publicar no se ve dónde descargar el tour");
      await a.click("#pub-publicar"); await a.waitForTimeout(3500);
      exige(await a.$("#pub-descargar:not([disabled])"), "después de publicar no se puede descargar el tour");
      link = TOURS + "/" + tour + "/";
      const t = await pagina(null); await t.goto(link); await t.waitForTimeout(4500);
      exige(await t.$("canvas"), "el tour no dibujó la esfera");
      exige(!(await t.$(".agua-mozari")), "el tour del dueño salió con marca de agua");
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
      await t.context().close();
    }, a);
    await paso("El tour abre sin esperar a bajar toda la esfera en alta (conexión 4G)", async () => {
      // Reporte (nov 2026): el tour tardaba 10-15 s en abrir porque esperaba las 6 caras en alta y las vecinas
      if (!link) { await a.click('#nav button:has-text("Publicar")'); await a.waitForTimeout(800); await a.click("#pub-publicar"); await a.waitForTimeout(3500); link = TOURS + "/" + tour + "/"; }
      // Pantalla angosta y nítida (sin ser celular, que usa la resolución ligera): pide el nivel alto y ve solo una parte
      const ctx = await navegador.newContext({ viewport: { width: 430, height: 900 }, deviceScaleFactor: 3 }), t = await ctx.newPage();
      await t.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
      const cdp = await ctx.newCDPSession(t); await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 120, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (2 * 1024 * 1024) / 8 });
      const pedidas = []; t.on("request", (r) => { const m = r.url().match(/\/escenas\/([^/]+)\/(\d+)\//); if (m) pedidas.push([m[1], +m[2]]); });
      await t.goto(link, { waitUntil: "commit" });
      await t.waitForFunction(() => { const c = document.getElementById("pv-carga"); return c && c.hidden; }, null, { timeout: 30000 });
      const alAbrir = pedidas.slice();
      const pj = await (await fetch(link + "proyecto.json")).json(), ini = pj.proyecto.escenaInicial || pj.escenas[0].id;
      const meta = await (await fetch(link + "escenas/" + ini + "/escena.json")).json();
      const z = Math.max(...alAbrir.filter((x) => x[0] === ini).map((x) => x[1])), nv = meta.niveles[z], total = 6 * Math.ceil(nv.size / nv.tileSize) ** 2;
      const de = alAbrir.filter((x) => x[0] === ini && x[1] === z).length;
      exige(z >= 2 && de > 0, "no pidió la esfera en alta para abrir");
      exige(de < total, "esperó las " + total + " piezas en alta de la esfera antes de abrir (solo hacen falta las que se ven)");
      exige(!alAbrir.some((x) => x[0] !== ini && x[1] >= 1), "antes de abrir bajó otras esferas");
      await t.waitForTimeout(4000);
      if (pj.escenas.length > 1) exige(pedidas.some((x) => x[0] !== ini), "con el tour abierto no se bajaron las esferas vecinas");
      exige(pedidas.filter((x) => x[0] === ini && x[1] === z).length > de, "con el tour abierto no se bajó el resto de la esfera en alta");
      await ctx.close();
    }, a);
    await paso("En celular el tour usa la resolución ligera (hasta 1024 px por cara) y no baja piezas grandes", async () => {
      // Reporte (nov 2026): en celular se trababa los primeros segundos mientras subía piezas grandes a la tarjeta de video
      if (!link) { await a.click('#nav button:has-text("Publicar")'); await a.waitForTimeout(800); await a.click("#pub-publicar"); await a.waitForTimeout(3500); link = TOURS + "/" + tour + "/"; }
      const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"])), t = await ctx.newPage();
      await t.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
      const pedidas = []; t.on("request", (r) => { const m = r.url().match(/\/escenas\/([^/]+)\/(\d+)\//); if (m) pedidas.push([m[1], +m[2]]); });
      await t.goto(link); await t.waitForFunction(() => { const c = document.getElementById("pv-carga"); return c && c.hidden; }, null, { timeout: 30000 });
      for (let r = 0; r < 2; r++) { await t.mouse.move(300, 330); await t.mouse.down(); for (let k = 1; k <= 12; k++) await t.mouse.move(300 - k * 18, 330); await t.mouse.up(); }
      await t.waitForTimeout(3000);
      const pj = await (await fetch(link + "proyecto.json")).json(), metas = {};
      for (const e of pj.escenas) metas[e.id] = await (await fetch(link + "escenas/" + e.id + "/escena.json")).json();
      // El nivel más alto permitido: el mayor de hasta 1024 px (o el primero, si la esfera no tiene uno así de chico).
      // Si ese queda muy abajo (768 en esferas grandes) y el siguiente no pasa de 1638 px, se permite el siguiente.
      const tope = (e) => {
        const nv = metas[e].niveles; let cabe = 0, sig = Infinity;
        nv.forEach((l, i) => { if (i >= 1) { if (l.size <= 1024) cabe = Math.max(cabe, l.size); else sig = Math.min(sig, l.size); } });
        const t = cabe < 1024 * 0.8 && sig <= 1024 * 1.6 ? sig : 1024; let z = 1;
        nv.forEach((l, i) => { if (i >= 1 && l.size <= t) z = i; }); return z;
      };
      const grandes = pedidas.filter(([e, z]) => metas[e] && z > tope(e));
      exige(pedidas.length > 0, "el celular no pidió ninguna pieza");
      const cuenta = {}; pedidas.forEach(([e, z]) => { const k = metas[e] ? metas[e].niveles[z].size : z; cuenta[k] = (cuenta[k] || 0) + 1; });
      exige(!grandes.length, "en celular bajó piezas de más de 1024 px por cara (" + grandes.length + "; niveles " + Object.values(metas).map((m) => m.niveles.map((l) => l.size).join("/")).join(" · ") + "; pedidas por tamaño " + JSON.stringify(cuenta) + "; celular " + (await t.evaluate(() => matchMedia("(pointer: coarse)").matches + " " + screen.width)) + ")");
      await ctx.close();
    }, a);
    // Pedido de Amar (nov 2026): calidad por tour como en 3DVista (Equilibrada por default)
    await paso("Calidad del tour: Equilibrada por default, Máxima pide la foto completa y Ligera la más ligera", async () => {
      const n = await pagina(DUENO);
      await n.fill("#nuevo-tour input", "Calidad"); await n.click("#nuevo-tour button"); await n.waitForTimeout(3000);
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(600);
      await n.evaluate(async () => { // una esfera grande (8192): niveles de 768, 1536 y 3072 por cara
        const cv = document.createElement("canvas"); cv.width = 8192; cv.height = 4096; const x = cv.getContext("2d");
        x.fillStyle = "#7ab"; x.fillRect(0, 0, 8192, 2048); x.fillStyle = "#6a5"; x.fillRect(0, 2048, 8192, 2048);
        x.strokeStyle = "#cdb"; x.lineWidth = 5; for (let i = 0; i < 128; i++) { x.beginPath(); x.moveTo(i * 64, 2048); x.lineTo(i * 64, 4096); x.stroke(); }
        const bl = await new Promise((o) => cv.toBlob(o, "image/jpeg", 0.85));
        const inp = document.querySelector("#subir-zona input[type=file]"), dt = new DataTransfer(); dt.items.add(new File([bl], "grande.jpg", { type: "image/jpeg" }));
        inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
      });
      for (let i = 0; i < 90; i++) { await n.waitForTimeout(1000); if (await n.$("#pano-lista [data-abrir]")) break; }
      await n.waitForTimeout(1500);
      const id = await idTour(n), url = TOURS + "/" + id + "/";
      const publicar = async () => { await n.click('#nav button:has-text("Publicar")'); await n.waitForTimeout(500); await n.click('#subtabs button:has-text("Web")'); await n.waitForTimeout(800); await n.click("#pub-publicar"); await n.waitForTimeout(3500); };
      const elegir = async (c) => { await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(600); await n.click('#p-calidad [data-calidad="' + c + '"]'); await n.waitForTimeout(800); };
      const tamanos = async (cel) => { // compu con pantalla muy nítida: pediría la resolución más alta si la calidad lo deja
        const ctx = await navegador.newContext(cel ? Object.assign({}, devices["iPhone 13"]) : { viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 3 }), t = await ctx.newPage(), z = new Set();
        await t.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
        t.on("request", (r) => { const m = r.url().match(/\/escenas\/[^/]+\/(\d+)\//); if (m) z.add(+m[1]); });
        await t.goto(url); await t.waitForFunction(() => { const c = document.getElementById("pv-carga"); return c && c.hidden; }, null, { timeout: 30000 }); await t.waitForTimeout(3000);
        await ctx.close();
        const meta = await (await fetch(url + "escenas/" + (await (await fetch(url + "proyecto.json")).json()).escenas[0].id + "/escena.json")).json();
        return Math.max(...[...z].map((k) => meta.niveles[k].size));
      };
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(600);
      exige(await n.$('#p-calidad [data-calidad="equilibrada"][aria-pressed="true"]'), "la calidad no empieza en Equilibrada");
      if (process.env.CAPTURAS) { await n.$eval("#p-calidad", (e) => e.scrollIntoView({ block: "center" })); await n.waitForTimeout(300); await n.screenshot({ path: path.join(process.env.CAPTURAS, "calidad.png") }); }
      await publicar(); let m = await tamanos();
      exige(m > 1024 && m <= 2048, "Equilibrada pidió caras de " + m + " px (debe ser hasta 2048)");
      // Reporte (nov 2026): en el celular esta esfera (niveles 768/1536/3072) se quedaba en 768 y se veía pixelada
      m = await tamanos(true);
      exige(m === 1536, "en celular, Equilibrada pidió caras de " + m + " px en una esfera grande (debe ser 1536, no 768 pixelado ni 3072 pesado)");
      // Reporte (nov 2026): «la imagen se ve partida, no precarga bien». Si las piezas en alta tardan, lo que falta se
      // rellena con el nivel de 768 (parejo) y no con la vista previa de 256 (cuadros borrosos junto a nítidos).
      // Se bloquean las piezas en alta y se mide qué tan nítido queda el piso (rayas finas) contra la pura vista previa.
      const nitidez = async (bloquear) => {
        const ctx = await navegador.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2 }), t = await ctx.newPage();
        await t.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
        await t.route(bloquear, (r) => r.abort());
        await t.goto(url); await t.waitForFunction(() => { const c = document.getElementById("pv-carga"); return c && c.hidden; }, null, { timeout: 30000 }); await t.waitForTimeout(3500);
        const png = (await t.screenshot()).toString("base64");
        if (process.env.CAPTURAS) fs.writeFileSync(path.join(process.env.CAPTURAS, "parejo-" + (String(bloquear).includes("[2-9]") ? "fondo" : "previa") + ".png"), Buffer.from(png, "base64"));
        const v = await t.evaluate(async (b64) => {
          const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
          const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
          const y0 = Math.round(img.height * 0.6), y1 = Math.round(img.height * 0.8), w = img.width, d = x.getImageData(0, y0, w, y1 - y0).data;
          let s = 0, n = 0;
          for (let y = 0; y < y1 - y0; y += 3) for (let i = 1; i < w; i++) { const k = (y * w + i) * 4; s += Math.abs(d[k] - d[k - 4]) + Math.abs(d[k + 1] - d[k - 3]); n++; }
          return s / n;
        }, png);
        await ctx.close(); return v;
      };
      const conFondo = await nitidez(/\/escenas\/[^/]+\/[2-9]\//), soloPrevia = await nitidez(/\/escenas\/[^/]+\/[1-9]\//);
      console.log("    piezas en alta sin llegar · nitidez del relleno: " + conFondo.toFixed(2) + " (con nivel 768) vs " + soloPrevia.toFixed(2) + " (solo vista previa)");
      exige(conFondo > soloPrevia * 1.5, "mientras llegan las piezas en alta, el relleno es la vista previa borrosa (se ve partido): " + conFondo.toFixed(2) + " vs " + soloPrevia.toFixed(2));
      await elegir("maxima"); await publicar(); m = await tamanos();
      exige(m > 2048, "Máxima no pidió la foto completa (" + m + " px)");
      await elegir("ligera"); await publicar(); m = await tamanos();
      exige(m <= 1024, "Ligera pidió caras de " + m + " px");
      m = await tamanos(true);
      exige(m <= 1024, "en celular, Ligera pidió caras de " + m + " px");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);
    await paso("Laboratorio · estadísticas: una visita al tour se cuenta (con el lote que abrió)", async () => {
      const t = await pagina(null); await t.goto(link); await t.waitForTimeout(4500);
      const centro = await t.$$eval("path.cp-pol.con-accion", (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width * r.height]; }).filter((x) => x[2] > 400).sort((a, b) => b[2] - a[2])[0]);
      exige(centro, "no hay lotes que tocar en el tour");
      await t.mouse.click(centro[0], centro[1]); await t.waitForTimeout(800);
      await t.evaluate(() => window.dispatchEvent(new Event("pagehide"))); await t.waitForTimeout(1500);
      await t.context().close();
      const d = await a.evaluate((id) => fetch("api/tours/" + id + "/estadisticas?dias=7").then((r) => r.json()), tour);
      exige(d.total >= 1, "no se contó la visita");
      exige(Object.keys(d.lotes || {}).length >= 1, "no se contó el lote que se abrió");
      await a.click('#nav button:has-text("Publicar")'); await a.waitForTimeout(500);
      await a.click('#subtabs button:has-text("Estadísticas")'); await a.waitForTimeout(1500);
      exige(await a.isVisible(".est-kpis"), "no se ve la pestaña de Estadísticas");
      await a.click('#subtabs button:has-text("Web")'); await a.waitForTimeout(800);
    }, a);
    await paso("Arrastrar encima de un lote gira la esfera; solo un toque abre su ficha", async () => {
      const t = await pagina(null); await t.goto(link); await t.waitForTimeout(4500);
      const mayor = () => t.$$eval("path.cp-pol.con-accion", (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width * r.height]; }).filter((x) => x[2] > 400).sort((a, b) => b[2] - a[2])[0]);
      const antes = await mayor(); exige(antes, "no hay lotes en el tour");
      await t.mouse.move(antes[0], antes[1]); await t.mouse.down();
      for (let i = 1; i <= 12; i++) { await t.mouse.move(antes[0] - i * 18, antes[1]); await t.waitForTimeout(16); }
      await t.mouse.up(); await t.waitForTimeout(900);
      const despues = await mayor();
      exige(despues && Math.abs(despues[0] - antes[0]) > 60, "arrastrar sobre el lote no giró la esfera");
      exige(!(await t.isVisible(".pop .pop-caja")), "al arrastrar se abrió la ficha del lote");
      await t.mouse.click(despues[0], despues[1]); await t.waitForTimeout(700);
      exige(await t.isVisible(".pop .pop-caja"), "un toque en el lote ya no abre su ficha");
      await t.context().close();
    }, a);
    await paso("Botón de escena limpia: esconde puntos y lotes y los regresa", async () => {
      const t = await pagina(null); await t.goto(link); await t.waitForTimeout(4500);
      const vis = () => t.$eval(".capas", (e) => getComputedStyle(e).visibility);
      exige(await t.$('[data-sk="limpiar"]'), "el tour no trae el botón de escena limpia");
      await t.click('[data-sk="limpiar"]'); await t.waitForTimeout(500);
      exige((await vis()) === "hidden", "el botón no escondió los lotes");
      await t.click('[data-sk="limpiar"]'); await t.waitForTimeout(500);
      exige((await vis()) === "visible", "el botón no regresó los lotes");
      await t.context().close();
    }, a);
    await paso("El tour público abre en celular", async () => {
      const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      await m.goto(link); await m.waitForTimeout(5000);
      exige(await m.$("canvas"), "el tour no dibujó la esfera en celular");
      const cp = await capasPesadas(m); // lo grande encima de algo animado o en 3D le cuesta muchísima memoria al iPhone
      exige(cp.n <= MAX_CAPAS_GRANDES, "demasiadas capas de pantalla completa para un iPhone: " + JSON.stringify(cp));
      exige(!m.errs.length, "errores en celular: " + m.errs.join(" | ").slice(0, 160));
      await m.context().close();
    });
    // Aviso si se cae: si el navegador tumba el tour mientras está en pantalla (sin memoria), la próxima vez que se
    // abre en ese celular llega un reporte al Panel de dueño. Un cierre normal (salir, cambiar de página) no avisa.
    await paso("Aviso si se cae: un tour que se cierra solo en el celular llega como reporte al Panel de dueño", async () => {
      link = link || TOURS + "/" + tour + "/";
      const caidas = async () => (await a.evaluate(() => fetch("api/admin/reportes", { cache: "no-store" }).then((r) => r.json()))).reportes.filter((x) => x.tipo === "caida");
      const antes = (await caidas()).length;
      exige((await a.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), tour)) === 200, "no se pudo publicar el tour de prueba");
      const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      await m.goto(link); await m.waitForTimeout(5000);
      const marca = await m.evaluate((id) => JSON.parse(sessionStorage.getItem("mz-vivo:" + id) || "null"), tour);
      exige(marca && marca.visible && marca.esfera, "el tour no deja su marca mientras está abierto: " + JSON.stringify(marca));
      // El navegador lo tumba (como Safari sin memoria): no alcanza a quitar su marca. Aquí se simula dejando la
      // marca tal cual estaba en pantalla y abriendo el tour otra vez en el mismo celular.
      await m.goto(TOURS + "/"); // salir normal: el tour quita su marca
      exige((await m.evaluate((k) => sessionStorage.getItem(k), "mz-vivo:" + tour)) === null, "al salir normal del tour no se quitó su marca");
      // Falsa alarma de El Mirador (nov 2026): cerrar la pestaña y abrir el tour minutos después no es caída
      await m.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify(Object.assign({}, v, { t: Date.now() - 10 * 60e3 }))), ["mz-vivo:" + tour, marca]);
      await m.goto(link); await m.waitForTimeout(3000);
      exige((await caidas()).length === antes, "una marca vieja (pestaña cerrada hace 10 minutos) mandó aviso de caída");
      // Falsa alarma de un usuario (nov 2026): cerrar Safari desde el multitarea y abrirlo 45 s después tampoco
      await m.goto(TOURS + "/");
      await m.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify(Object.assign({}, v, { t: Date.now() - 45e3 }))), ["mz-vivo:" + tour, marca]);
      await m.goto(link); await m.waitForTimeout(3000);
      exige((await caidas()).length === antes, "reabrir Safari 45 s después mandó aviso de caída");
      // Ni si el tour ya no estaba al frente (en el multitarea pierde el foco) aunque se abra luego luego
      await m.goto(TOURS + "/");
      await m.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify(Object.assign({}, v, { t: Date.now() - 4000, foco: false }))), ["mz-vivo:" + tour, marca]);
      await m.goto(link); await m.waitForTimeout(3000);
      exige((await caidas()).length === antes, "un tour que estaba en el multitarea mandó aviso de caída");
      // Una versión vieja del tour (no dice en cuántos segundos se reabrió) no manda aviso
      exige((await a.evaluate((id) => fetch("/c/" + id, { method: "POST", body: JSON.stringify({ esfera: "x", lotes: 1, dur: 60, veces: 1 }) }).then((r) => r.status).catch(() => 0), tour)) === 204, "el servidor no aceptó (sin guardar) el aviso viejo");
      await m.waitForTimeout(800);
      exige((await caidas()).length === antes, "un aviso sin segundos de reapertura (versión vieja) llegó como caída");
      // Falsa alarma de Senderos del Rejón (nov 2026): lo cerraron (el navegador de una app no avisa) y lo volvieron a abrir
      // con el link a los 4 s. Abrir con el link («navigate») no es caída: cuando Safari se cae, él mismo RECARGA la página.
      await m.goto(TOURS + "/");
      await m.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify(Object.assign({}, v, { t: Date.now() - 4000 }))), ["mz-vivo:" + tour, marca]);
      await m.goto(link); await m.waitForTimeout(3000);
      exige((await caidas()).length === antes, "volver a abrir el tour con su link a los 4 s mandó aviso de caída");
      exige((await a.evaluate((id) => fetch("/c/" + id, { method: "POST", body: JSON.stringify({ esfera: "x", lotes: 1, dur: 60, veces: 1, hueco: 4, nav: "navigate" }) }).then((r) => r.status).catch(() => 0), tour)) === 204, "el servidor no aceptó (sin guardar) el aviso de un tour abierto con su link");
      await m.waitForTimeout(800);
      exige((await caidas()).length === antes, "el servidor guardó como caída un tour abierto con su link");
      // Caída de verdad: el navegador tumba la página (aquí se truena a propósito) y la recarga solo
      await m.goto(link); await m.waitForTimeout(5000);
      // (se simula: al salir, la marca se queda como estaba en pantalla, como cuando el navegador no alcanza a quitarla)
      await m.evaluate((k) => { window.addEventListener("pagehide", () => { const v = JSON.parse(sessionStorage.getItem(k) || "null") || window.__marca; sessionStorage.setItem(k, JSON.stringify(Object.assign({}, v, { t: Date.now() }))); }); window.__marca = JSON.parse(sessionStorage.getItem(k)); }, "mz-vivo:" + tour);
      const m2 = m; m2.errs = [];
      await m2.reload(); await m2.waitForTimeout(4000);
      let lista = []; for (let i = 0; i < 10 && lista.length <= antes; i++) { await new Promise((r) => setTimeout(r, 500)); lista = await caidas(); }
      exige(lista.length === antes + 1, "no llegó el aviso de que el tour se cerró solo (" + lista.length + " vs " + antes + ")");
      const rep = lista[0];
      console.log("    aviso: " + rep.texto);
      exige(rep.contexto.tour === tour && /iPhone/.test(rep.texto) && /esfera «/.test(rep.texto) && /abrir a los \d+ s/.test(rep.texto) && rep.caida && rep.caida.lotes === marca.lotes, "el aviso no dice el tour, el celular, la esfera o los lotes: " + rep.texto);
      // Cerrarlo normal (irse a otra página) no es falla: al volver a abrirlo no llega otro aviso
      await m2.goto("about:blank"); await m2.waitForTimeout(500);
      await m2.goto(link); await m2.waitForTimeout(4000);
      exige((await caidas()).length === antes + 1, "un cierre normal mandó un aviso de caída");
      // En el Panel de dueño sale marcado como aviso automático, con el link al tour
      const dn = await pagina(DUENO);
      await dn.click('#nav button:has-text("Mis Tours")'); await dn.waitForTimeout(800);
      await dn.click("#ver-cuentas"); await dn.waitForTimeout(1200);
      await dn.click('[data-dueno="reportes"]'); await dn.waitForTimeout(1200);
      exige(await dn.isVisible(".rep-item.caida"), "el aviso no sale en el Panel de dueño");
      exige(/Abrir el tour/.test(await dn.textContent(".rep-item.caida")), "el aviso no trae el link al tour");
      if (process.env.CAPTURAS) { await dn.$eval(".rep-item.caida", (e) => e.scrollIntoView({ block: "center" })); await dn.screenshot({ path: path.join(process.env.CAPTURAS, "aviso-caida.png") }); }
      await dn.context().close();
      exige(!m2.errs.length, "errores en el celular: " + m2.errs.join(" | ").slice(0, 160));
      await m.context().close();
    });
    // Manual dentro de Mozari (Laboratorio): primero se busca la respuesta ahí; si no, «Reportar un error»
    await paso("Manual: abre con los temas de la sección, busca, muestra los pasos y lleva a Reportar un error", async () => {
      const dn = await pagina(DUENO);
      await dn.goto(ESTUDIO + "/#t=" + tour); await dn.reload(); await dn.waitForTimeout(2500); await cerrarAnuncio(dn); await cerrarGuia(dn);
      await dn.click('#nav button:has-text("Panoramas")'); await dn.waitForTimeout(500);
      await dn.click('#subtabs button:has-text("Capas")'); await dn.waitForTimeout(1500); await cerrarGuia(dn);
      exige(await dn.isVisible("#abrir-manual"), "no está el botón del Manual");
      await dn.click("#abrir-manual"); await dn.waitForTimeout(400);
      exige(await dn.isVisible("#manual"), "no se abrió el Manual");
      const sug = await dn.$$eval("#mn-cuerpo .mn-cap", (l) => l.map((e) => e.textContent));
      exige(sug[0] === "Para esta sección" && /Hotspots/.test(await dn.textContent("#mn-cuerpo")), "el Manual no sugiere los temas de Capas: " + sug.join(" | "));
      if (process.env.CAPTURAS) await dn.screenshot({ path: path.join(process.env.CAPTURAS, "manual-capas.png") });
      await dn.fill("#mn-buscar", "pdf"); await dn.waitForTimeout(300);
      exige(/Lotes desde tu PDF/.test(await dn.textContent("#mn-cuerpo")), "buscar «pdf» no encontró el tema de Lotes desde tu PDF");
      await dn.click('[data-mn="3.5"]'); await dn.waitForTimeout(300);
      exige(/Lotes desde tu PDF/.test(await dn.textContent("#mn-cuerpo h3")) && (await dn.$$("#mn-cuerpo ol li")).length >= 6 && /Plano bueno/.test(await dn.textContent("#mn-cuerpo")), "el tema 3.5 no muestra sus pasos");
      if (process.env.CAPTURAS) await dn.screenshot({ path: path.join(process.env.CAPTURAS, "manual-tema.png") });
      await dn.click("#manual [data-reportar]"); await dn.waitForTimeout(400);
      exige(await dn.isVisible("#rep-texto"), "«Reportar un error» del Manual no abre el reporte");
      await dn.click("[data-dp-cerrar]").catch(() => dn.keyboard.press("Escape")); await dn.waitForTimeout(300);
      await dn.click("#mn-cerrar"); await dn.waitForTimeout(200);
      exige(!(await dn.isVisible("#manual")), "el Manual no se cierra");
      exige(!dn.errs.length, "errores en el estudio: " + dn.errs.join(" | ").slice(0, 200));
      await dn.context().close();
      // Es del Laboratorio («Solo yo» al nacer): una cuenta normal todavía no lo ve
      const u = await pagina("manual-" + Date.now() + "@prueba.mx");
      exige(!(await u.isVisible("#abrir-manual")), "una cuenta normal ya ve el Manual (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    // Reporte (El Mirador, nov 2026): el tour se cerraba solo en iPhone («Ocurrió un problema varias veces»).
    // Los lotes del PDF se hicieron después del hotspot y del punto de interés, así que quedaban encima de ellos.
    // Cada lote encima de algo animado o en 3D le costaba al iPhone una capa del tamaño de la pantalla.
    // Ahora los polígonos siempre van abajo y los puntos arriba, sin importar en qué orden se crearon.
    await paso("En el tour los lotes van abajo y los puntos arriba aunque se hayan creado después (iPhone sin memoria)", async () => {
      link = link || TOURS + "/" + tour + "/";
      const leer = () => a.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), tour);
      const guardar = (d) => a.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [tour, d]);
      const publicar = () => a.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), tour);
      // Como en El Mirador: un texto en 3D hasta abajo de la lista y TODOS los lotes creados después de él
      const original = await leer(), d = JSON.parse(JSON.stringify(original));
      const esc = [d.proyecto.escenaInicial || (d.escenas[0] || {}).id].find((k) => (d.capas[k] || []).some((c) => c.tipo === "poligono" && c.visible !== false));
      exige(esc, "el tour de prueba no tiene lotes");
      const vista = (d.escenas.find((e) => e.id === esc) || {}).vista || {}, y0 = vista.yaw || 0, p0 = vista.pitch || 0; // a la vista, como el hotspot de El Mirador
      d.capas[esc].unshift({ id: "orden-prueba", tipo: "texto", nombre: "Texto", visible: true, en3d: true, yaw: y0, pitch: p0, texto: "Encima", tamano: 18, peso: 600, color: "#FFFFFF", fondo: { activo: false, color: "#0B0B0B" } });
      exige((await guardar(d)) === 200 && (await publicar()) === 200, "no se pudo preparar el tour de prueba");
      const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      try { await m.goto(link); await m.waitForTimeout(5000); }
      finally { await guardar(original); await publicar(); } // el tour regresa a como estaba
      const r = await m.evaluate(() => {
        const hijos = [...document.querySelectorAll(".capas > *")];
        const pols = hijos.map((e, i) => (e.classList.contains("cp-poligono") ? i : -1)).filter((i) => i >= 0);
        const puntos = hijos.map((e, i) => (e.classList.contains("cp") && !e.classList.contains("cp-poligono") ? i : -1)).filter((i) => i >= 0);
        const etq = hijos.findIndex((e) => e.classList.contains("capa-etq"));
        return { pols: pols.length, puntos: puntos.length, ultimoPol: Math.max(...pols), primerPunto: Math.min(...puntos), etq };
      });
      exige(r.pols && r.puntos, "no se ven lotes y puntos en el tour (" + JSON.stringify(r) + ")");
      const cp = await capasPesadas(m);
      console.log("    capas grandes en el celular: " + JSON.stringify(cp));
      exige(cp.n <= MAX_CAPAS_GRANDES, "demasiadas capas de pantalla completa para un iPhone: " + JSON.stringify(cp));
      exige(r.ultimoPol < r.etq && r.etq < r.primerPunto, "un polígono quedó encima de un punto: " + JSON.stringify(r));
      exige(!m.errs.length, "errores en celular: " + m.errs.join(" | ").slice(0, 160));
      await m.context().close();
    });
    // Reporte de un usuario (nov 2026): el piloto miraba al suelo y los puntos de interés en 3D del horizonte quedaban
    // estirados miles de píxeles fuera de pantalla, cada uno una capa enorme con su latido en el iPhone
    await paso("Un punto en 3D casi de lado (mirando al suelo) se oculta y vuelve al mirarlo (iPhone sin memoria)", async () => {
      link = link || TOURS + "/" + tour + "/";
      const leer = () => a.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), tour);
      const guardar = (d) => a.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [tour, d]);
      const publicar = () => a.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), tour);
      const original = await leer();
      const esc = original.proyecto.escenaInicial || (original.escenas[0] || {}).id;
      const yaw = ((original.escenas.find((e) => e.id === esc) || {}).vista || {}).yaw || 0;
      const pi = (id, nombre, pitch) => ({ id, tipo: "interes", nombre, visible: true, en3d: true, yaw, pitch, t3d: { inclinar: -7, girar: 16, rotar: 0, ancho: 1, alto: 1 },
        pi: { dato: "TERMINAL", nombre, detalle: "a 2 cuadras", color: "#0B0B0B", grosor: 1.5, linea: "continua", punto: "doble", lado: "der", alto: 20, angulo: 63, horiz: 9, tam: 0.6, contraste: "caja-clara", animar: true, latido: true } });
      const probar = async (pitchVista) => {
        const d = JSON.parse(JSON.stringify(original)), e = d.escenas.find((x) => x.id === esc);
        e.vista = Object.assign({}, e.vista, { yaw, pitch: pitchVista, fov: 1.4 }); delete e.piloto;
        d.proyecto.presentacion = { activa: false };
        d.capas[esc] = (d.capas[esc] || []).concat([pi("pi-horizonte", "HORIZONTE", 0.05), pi("pi-abajo", "ABAJO", 1.2)]);
        exige((await guardar(d)) === 200 && (await publicar()) === 200, "no se pudo preparar el tour de prueba");
        const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
        await m.goto(link); await m.waitForTimeout(5000);
        const r = await m.evaluate(() => {
          const de = (txt) => { const el = [...document.querySelectorAll(".cp-interes")].find((x) => x.textContent.includes(txt)); if (!el) return null; const b = el.querySelector(".pi-etq").getBoundingClientRect(); return { display: getComputedStyle(el).display, w: Math.round(b.width), h: Math.round(b.height) }; };
          let grande = 0; document.querySelectorAll(".cp-interes *").forEach((x) => { const b = x.getBoundingClientRect(), s = getComputedStyle(x.closest(".cp-interes")); if (s.display !== "none" && s.visibility !== "hidden") grande = Math.max(grande, b.width, b.height); });
          return { horizonte: de("HORIZONTE"), abajo: de("ABAJO"), grande: Math.round(grande), alto: innerHeight };
        });
        const cp = await capasPesadas(m);
        exige(!m.errs.length, "errores en celular: " + m.errs.join(" | ").slice(0, 160));
        await m.context().close();
        return Object.assign(r, { capas: cp.n });
      };
      let suelo, frente;
      try { suelo = await probar(1.5); frente = await probar(0.05); }
      finally { await guardar(original); await publicar(); } // el tour regresa a como estaba
      console.log("    mirando al suelo: " + JSON.stringify(suelo) + " · al frente: " + JSON.stringify(frente));
      exige(suelo.horizonte && suelo.horizonte.display === "none", "mirando al suelo, el punto del horizonte sigue dibujado fuera de pantalla: " + JSON.stringify(suelo));
      exige(suelo.abajo && suelo.abajo.display !== "none" && suelo.abajo.w > 20, "mirando al suelo, el punto que sí se ve desapareció: " + JSON.stringify(suelo));
      exige(suelo.grande < 3 * suelo.alto, "mirando al suelo, un punto en 3D quedó enorme: " + JSON.stringify(suelo));
      exige(frente.horizonte && frente.horizonte.display !== "none" && frente.horizonte.w > 20, "al mirarlo de frente, el punto del horizonte no regresó: " + JSON.stringify(frente));
      exige(suelo.capas <= MAX_CAPAS_GRANDES && frente.capas <= MAX_CAPAS_GRANDES, "demasiadas capas grandes para un iPhone: " + suelo.capas + " / " + frente.capas);
    });
    // Reporte de KANO OFICIAL (1 dic 2026): una laptop con Windows y la escala al 150 % mide 911×434. Mozari le ponía la
    // pantalla del celular («Mozari se usa en computadora», «Mándame el link a mi correo»): abría el link de su correo en la
    // misma compu y volvía a la misma pantalla, sin poder entrar. La pantalla del celular ahora es solo para pantallas táctiles.
    await paso("En una compu con la pantalla chica (911×434) abre el estudio, no la pantalla del celular, y avisa cómo alejar el zoom", async () => {
      const u = await pagina("chica-" + Date.now() + "@prueba.mx", { viewport: { width: 911, height: 434 } });
      await u.waitForTimeout(1500); await pasarGuias(u);
      const ver = () => u.evaluate(() => {
        const v = (q) => { const e = document.querySelector(q); return !!(e && e.getClientRects().length && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden"); };
        return { app: v(".app"), movil: v(".movil"), compu: v("#mv-compu"), aviso: v("#aviso-zoom"), txt: (document.getElementById("aviso-zoom-t") || {}).textContent || "", ancho: Math.round(document.querySelector(".app").getBoundingClientRect().width), nuevo: v("#nuevo-tour input") };
      });
      let r = await ver();
      if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "pantalla-chica.png") });
      exige(r.app && !r.movil && !r.compu, "en una compu con la pantalla chica sale la pantalla del celular: " + JSON.stringify(r));
      exige(r.aviso && /zoom/.test(r.txt) && /Ctrl/.test(r.txt), "no sale el aviso para alejar el zoom: " + JSON.stringify(r));
      exige(r.ancho >= 960 && r.nuevo, "el estudio quedó apachurrado o no deja crear un tour: " + JSON.stringify(r));
      // «Entendido» quita el aviso y ya puede crear su primer tour ahí mismo
      await u.click("#aviso-zoom-ok"); await u.waitForTimeout(300);
      exige(!(await ver()).aviso, "«Entendido» no quitó el aviso del zoom");
      await nuevoTour(u, "Pantalla chica");
      exige(await idTour(u), "con la pantalla chica no pudo crear su primer tour");
      exige(!u.errs.length, "errores con la pantalla chica: " + u.errs.join(" | ").slice(0, 160));
      await u.context().close();
      // Con la ventana grande no sale el aviso
      const g = await pagina("grande-" + Date.now() + "@prueba.mx"); await g.waitForTimeout(1200);
      exige(await g.isVisible(".app") && !(await g.isVisible("#aviso-zoom")), "con la ventana grande sale el aviso del zoom");
      await g.setViewportSize({ width: 1000, height: 600 }); await g.waitForTimeout(400);
      exige(await g.isVisible("#aviso-zoom"), "al achicar la ventana de la compu no salió el aviso del zoom");
      await g.context().close();
      // En el teléfono sigue su pantalla de siempre, sin el aviso del zoom
      const cel = await pagina("chica-cel-" + Date.now() + "@prueba.mx", Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); await cel.waitForTimeout(1200);
      exige(await cel.isVisible("#mv-compu") && await cel.isVisible("#mv-mail") && !(await cel.isVisible(".app")) && !(await cel.isVisible("#aviso-zoom")), "en el teléfono cambió su pantalla (o le sale el aviso del zoom)");
      await cel.context().close();
    });
    // Reporte de Diego Ponce (1 dic 2026, tour «Diucas»): en el celular, al mover con el dedo después del piloto, la página
    // se recargaba sola. Sus logos en 3D (más de 1,000 px) quedaban sin verse, estirados miles de píxeles a un lado de la
    // pantalla: la regla de «casi de lado» solo miraba el centro. Ahora lo que queda todo fuera de la pantalla no se dibuja.
    await paso("Una imagen y un texto en 3D que quedan fuera de la pantalla no se dibujan y vuelven al mirarlos (celular)", async () => {
      link = link || TOURS + "/" + tour + "/";
      const leer = () => a.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), tour);
      const guardar = (d) => a.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [tour, d]);
      const publicar = () => a.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), tour);
      const original = await leer();
      const esc = original.proyecto.escenaInicial || (original.escenas[0] || {}).id;
      const yaw = ((original.escenas.find((e) => e.id === esc) || {}).vista || {}).yaw || 0;
      const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
      // Como en el tour del reporte: un logo grande (520) en el cielo y un rótulo de calle girado, a 60° a la derecha
      const nuevas = [
        { id: "img-cielo", tipo: "imagen", nombre: "Logo en el cielo", visible: true, yaw, pitch: -1.14, en3d: true, foto: PNG, proporcion: 0.6371, tamano: 520, opacidad: 1 },
        { id: "txt-lado", tipo: "texto", nombre: "Texto", visible: true, en3d: true, yaw: yaw + 1.05, pitch: 0, texto: "CALLE DE CIRCULACION", tamano: 30, peso: 800, color: "#FFFFFF", fondo: { activo: false, color: "#0B0B0B" }, t3d: { inclinar: 0, girar: 0, rotar: -55, ancho: 1, alto: 1 } },
      ];
      const probar = async (vista) => {
        const d = JSON.parse(JSON.stringify(original)), e = d.escenas.find((x) => x.id === esc);
        e.vista = Object.assign({}, e.vista, vista, { fov: 1.14 }); delete e.piloto;
        d.proyecto.presentacion = { activa: false };
        d.capas[esc] = (d.capas[esc] || []).concat(nuevas);
        exige((await guardar(d)) === 200 && (await publicar()) === 200, "no se pudo preparar el tour de prueba");
        const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
        await m.goto(link); await m.waitForTimeout(5000);
        const r = await m.evaluate(() => {
          const W = innerWidth, H = innerHeight;
          const de = (el) => { if (!el) return null; const s = getComputedStyle(el.closest(".cp")), b = el.getBoundingClientRect(); return { display: s.display, w: Math.round(b.width), h: Math.round(b.height), dentro: b.left < W && b.right > 0 && b.top < H && b.bottom > 0 }; };
          return { img: de(document.querySelector(".cp-img")), txt: de([...document.querySelectorAll(".cp-texto")].find((x) => x.textContent.includes("CALLE DE CIRCULACION"))) };
        });
        const cp = await capasPesadas(m);
        exige(!m.errs.length, "errores en celular: " + m.errs.join(" | ").slice(0, 160));
        await m.context().close();
        return Object.assign(r, { capas: cp.n });
      };
      let horizonte, alLogo, aMedias, alTexto;
      try {
        horizonte = await probar({ yaw, pitch: 0 }); // el logo queda 65° arriba y el texto 60° a la derecha: ninguno se ve
        alLogo = await probar({ yaw, pitch: -1.14 }); // de frente al logo
        aMedias = await probar({ yaw, pitch: -0.55 }); // el logo entra a medias por arriba: se tiene que ver
        alTexto = await probar({ yaw: yaw + 1.05, pitch: 0 }); // de frente al texto
      } finally { await guardar(original); await publicar(); } // el tour regresa a como estaba
      console.log("    al horizonte: " + JSON.stringify(horizonte) + " · al logo: " + JSON.stringify(alLogo) + " · a medias: " + JSON.stringify(aMedias) + " · al texto: " + JSON.stringify(alTexto));
      exige(horizonte.img && horizonte.img.display === "none", "mirando al horizonte, el logo del cielo (fuera de pantalla) sigue dibujado: " + JSON.stringify(horizonte));
      exige(horizonte.txt && horizonte.txt.display === "none", "mirando al horizonte, el texto de la derecha (fuera de pantalla) sigue dibujado: " + JSON.stringify(horizonte));
      exige(alLogo.img && alLogo.img.display !== "none" && alLogo.img.dentro && alLogo.img.w > 200, "de frente, el logo no regresó: " + JSON.stringify(alLogo));
      exige(aMedias.img && aMedias.img.display !== "none" && aMedias.img.dentro, "el logo que entra a medias en la pantalla desapareció: " + JSON.stringify(aMedias));
      exige(alTexto.txt && alTexto.txt.display !== "none" && alTexto.txt.dentro && alTexto.txt.w > 60, "de frente, el texto no regresó: " + JSON.stringify(alTexto));
      exige([horizonte, alLogo, aMedias, alTexto].every((x) => x.capas <= MAX_CAPAS_GRANDES), "demasiadas capas grandes para un iPhone: " + [horizonte, alLogo, aMedias, alTexto].map((x) => x.capas).join(" / "));
    });
    // Reporte de un usuario (27 nov 2026, «no funciona la función rollover»): un polígono normal (sin acción ni lote)
    // con Rollover no se iluminaba en el tour, porque el tour solo buscaba debajo del mouse los que abren algo.
    // Ahora se ilumina al pasar el mouse (o al tocarlo en el celular), no pone la mano y tocarlo no abre nada.
    // «Invisible hasta pasar el mouse» aparece solo al pasar encima.
    await paso("Rollover en un polígono sin acción: se ilumina al pasar el mouse (y al tocarlo en celular) y no abre nada", async () => {
      link = link || TOURS + "/" + tour + "/";
      const leer = () => a.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), tour);
      const guardar = (d) => a.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [tour, d]);
      const publicar = () => a.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), tour);
      const original = await leer(), d = JSON.parse(JSON.stringify(original));
      const esc = d.proyecto.escenaInicial || (d.escenas[0] || {}).id, e = d.escenas.find((x) => x.id === esc);
      const y = (e.vista || {}).yaw || 0, p = 0.05;
      e.vista = Object.assign({}, e.vista, { yaw: y, pitch: p, fov: 1.4 }); delete e.piloto;
      d.proyecto.presentacion = { activa: false };
      const pol = (id, x0, oculto) => ({ id, tipo: "poligono", nombre: "Polígono", visible: true, puntos: [[y + x0, p - 0.12], [y + x0 + 0.22, p - 0.12], [y + x0 + 0.22, p + 0.12], [y + x0, p + 0.12]],
        relleno: { color: "#FFFFFF", opacidad: 0.15 }, trazo: { color: "#FFFFFF", grosor: 1.5, opacidad: 1 },
        rollover: { activo: true, oculto: !!oculto, relleno: { color: "#D5FF40", opacidad: 0.6 }, trazo: { color: "#FFFFFF", grosor: 3, opacidad: 1 } } });
      d.capas[esc] = (d.capas[esc] || []).filter((c) => c.tipo !== "poligono").concat([pol("ro-normal", -0.3), pol("ro-oculto", 0.08, true)]);
      exige((await guardar(d)) === 200 && (await publicar()) === 200, "no se pudo preparar el tour de prueba");
      let r = {}, cel = {};
      try {
        const t = await pagina(null); await t.goto(link); await t.waitForTimeout(5000);
        const cajas = async () => (await t.$$eval("path.cp-pol.con-rollover", (l) => l.map((x) => { const b = x.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width * b.height]; }))).sort((u, v) => u[0] - v[0]);
        const estado = () => t.evaluate(() => [...document.querySelectorAll("path.cp-pol.con-rollover")].sort((u, v) => u.getBoundingClientRect().x - v.getBoundingClientRect().x)
          .map((x) => ({ hov: x.classList.contains("hov"), trazo: +getComputedStyle(x).strokeOpacity, mano: document.querySelector(".sobre-lote") !== null })));
        const c = await cajas();
        r.n = c.length;
        if (c.length === 2 && c[0][2] > 300 && c[1][2] > 300) {
          r.antes = await estado();
          await t.mouse.move(c[0][0], c[0][1]); await t.mouse.move(c[0][0] + 3, c[0][1] + 2); await t.waitForTimeout(400); r.normal = await estado();
          await t.mouse.click(c[0][0] + 3, c[0][1] + 2); await t.waitForTimeout(700); r.abre = await t.isVisible(".pop .pop-caja");
          await t.mouse.move(c[1][0], c[1][1]); await t.mouse.move(c[1][0] + 3, c[1][1] + 2); await t.waitForTimeout(400); r.oculto = await estado();
          await t.mouse.move(40, 450); await t.mouse.move(44, 452); await t.waitForTimeout(400); r.fuera = await estado();
        }
        exige(!t.errs.length, "errores: " + t.errs.join(" | ").slice(0, 160));
        await t.context().close();
        const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
        await m.goto(link); await m.waitForTimeout(5000);
        const mc = (await m.$$eval("path.cp-pol.con-rollover", (l) => l.map((x) => { const b = x.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }))).sort((u, v) => u[0] - v[0]);
        const hovs = () => m.evaluate(() => [...document.querySelectorAll("path.cp-pol.con-rollover")].sort((u, v) => u.getBoundingClientRect().x - v.getBoundingClientRect().x).map((x) => x.classList.contains("hov")));
        if (mc.length === 2) {
          await m.touchscreen.tap(mc[0][0], mc[0][1]); await m.waitForTimeout(500); cel.toque = await hovs(); cel.abre = await m.isVisible(".pop .pop-caja");
          await m.touchscreen.tap(mc[0][0], 60 + (mc[0][1] - 60) * 0.2); await m.waitForTimeout(500); cel.fuera = await hovs();
        }
        exige(!m.errs.length, "errores en celular: " + m.errs.join(" | ").slice(0, 160));
        await m.context().close();
      } finally { await guardar(original); await publicar(); } // el tour regresa a como estaba
      console.log("    rollover: " + JSON.stringify(r) + " · celular: " + JSON.stringify(cel));
      exige(r.n === 2, "el tour no marcó los 2 polígonos con rollover: " + r.n);
      exige(r.antes && !r.antes[0].hov && r.antes[1].trazo === 0, "antes de pasar el mouse: " + JSON.stringify(r.antes));
      exige(r.normal && r.normal[0].hov && !r.normal[0].mano, "al pasar el mouse el polígono no se iluminó (o salió la mano): " + JSON.stringify(r.normal));
      exige(r.abre === false, "tocar un polígono sin acción abrió algo");
      exige(r.oculto && r.oculto[1].hov && r.oculto[1].trazo > 0.5 && !r.oculto[0].hov, "«Invisible hasta pasar el mouse» no apareció al pasar encima: " + JSON.stringify(r.oculto));
      exige(r.fuera && !r.fuera[0].hov && !r.fuera[1].hov && r.fuera[1].trazo === 0, "al salir no se apagó: " + JSON.stringify(r.fuera));
      exige(cel.toque && cel.toque[0] && !cel.abre, "en celular, tocar el polígono no lo iluminó (o abrió algo): " + JSON.stringify(cel));
      exige(cel.fuera && !cel.fuera[0], "en celular, tocar fuera no lo apagó: " + JSON.stringify(cel));
    });
    await paso("Descargar el tour (.zip) para otro hosting", async () => {
      const [dl] = await Promise.all([a.waitForEvent("download", { timeout: 60000 }), a.click("#pub-descargar")]);
      const destino = path.join(DATOS, "tour.zip"); await dl.saveAs(destino);
      const zip = require(LIB.fflate).unzipSync(new Uint8Array(fs.readFileSync(destino)));
      const nombres = Object.keys(zip);
      exige(nombres.some((n) => n.endsWith("/index.html")) && nombres.some((n) => n.endsWith("/proyecto.json")) && nombres.some((n) => n.includes("/escenas/")), "el zip está incompleto");
      // El tour descargado lleva sus librerías: no depende de jsDelivr ni de ningún otro servidor
      exige(nombres.some((n) => n.endsWith("/lib/marzipano.js")) && nombres.some((n) => n.endsWith("/lib/d3.min.js")), "el zip no trae las librerías del visor");
      const ix = new TextDecoder().decode(zip[nombres.find((n) => n.endsWith("/index.html"))]);
      exige(ix.includes('src="lib/marzipano.js"') && !/cdn\.jsdelivr|unpkg\.com|cdnjs/.test(ix), "el index.html del zip todavía pide librerías a otro servidor");
      // Marca blanca (pedido de un cliente con licencia Desarrollos): nada en el .zip nombra a la plataforma ni lleva a ella
      const textos = nombres.filter((n) => /\.(html|json|txt|js)$/.test(n) && !/\/lib\//.test(n)).map((n) => [n, new TextDecoder().decode(zip[n])]);
      const marca = textos.filter(([, t]) => /mozari|r360/i.test(t)).map(([n, t]) => n + ": " + (t.match(/.{0,30}(mozari|r360).{0,30}/i) || [""])[0]);
      exige(!marca.length, "el .zip todavía nombra a la plataforma: " + marca.join(" | ").slice(0, 220));
      exige(!/<link[^>]+href="\//.test(ix) && !/og:image|og:url/.test(ix), "el index.html del zip trae íconos o vista previa de la plataforma");
      // (compactado pesa cerca de 1.2 MB y crece con cada función nueva; sin compactar pasa de 1.4 MB.
      // 27 nov 2026: de 1.2 a 1.25 MB por las monedas de todo el mundo y el hotspot de regreso.
      // 1 dic 2026: a 1.3 MB por las maquetas digitales (su visor 3D va aparte, en lib/maqueta.js) y lo que sigue)
      exige(ix.length < 1300000 && !/"cap":\s*"1\. Empezar"/.test(ix) && !/\n\s*\/\/ [A-Za-zÁÉÍÓÚáéíóú¿«]/.test(ix), "el index.html del zip trae el manual o los comentarios del estudio");
    }, a);
    // El .zip subido a otro hosting: se descomprime en una carpeta, la sirve un servidor aparte (como el cPanel del
    // cliente) y el tour tiene que abrir completo sin pedirle nada a Mozari
    await paso("El tour descargado (.zip) funciona subido a otro hosting, sin Mozari", async () => {
      const zip = require(LIB.fflate).unzipSync(new Uint8Array(fs.readFileSync(path.join(DATOS, "tour.zip"))));
      const raiz = path.join(DATOS, "hosting");
      for (const [n, datos] of Object.entries(zip)) { if (n.endsWith("/")) continue; const f = path.join(raiz, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(datos)); }
      const carpeta = Object.keys(zip).find((n) => n.endsWith("/index.html")).replace(/index\.html$/, "");
      const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".css": "text/css", ".woff2": "font/woff2" };
      const srv = require("http").createServer((req, res) => {
        let ruta = decodeURIComponent(new URL(req.url, "http://x").pathname); if (ruta.endsWith("/")) ruta += "index.html";
        const f = path.join(raiz, ruta);
        if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("no"); return; }
        res.writeHead(200, { "content-type": TIPOS[path.extname(f).toLowerCase()] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
      });
      await new Promise((ok) => srv.listen(8795, ok));
      try {
        const h = await pagina(null), aMozari = [];
        h.on("request", (r) => { if (/localhost:87(87|88)|mozari\.app/.test(r.url())) aMozari.push(r.url()); });
        await h.goto("http://localhost:8795/" + carpeta); await h.waitForTimeout(5000);
        exige(await h.$("canvas"), "en el otro hosting el tour no dibujó la esfera");
        exige(!h.errs.length, "errores en el otro hosting: " + h.errs.join(" | ").slice(0, 200));
        const lote = await h.$$eval("path.cp-pol.con-accion", (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width * r.height]; }).filter((x) => x[2] > 300 && x[0] > 0 && x[1] > 0 && x[0] < 1400 && x[1] < 900).sort((p, q) => q[2] - p[2])[0]);
        exige(lote, "en el otro hosting no salen los lotes");
        await h.mouse.click(lote[0], lote[1]); await h.waitForTimeout(700);
        exige(await h.isVisible(".pop .pop-caja"), "en el otro hosting el lote no abre su ficha");
        exige(!aMozari.length, "el tour del otro hosting le pidió cosas a Mozari: " + aMozari.slice(0, 3).join(" , "));
        await h.context().close();
      } finally { srv.close(); }
    }, a);
    await paso("Modo privado: el tour se oculta sin borrarlo y vuelve igual", async () => {
      await pasarGuias(a); // el mini tutorial del «Link para tu cliente» sale una vez en Publicar y tapa el botón
      exige(await a.$("#pub-privado"), "no está el botón de modo privado");
      await a.click("#pub-privado"); await a.waitForTimeout(1500);
      exige(/Mostrar/.test(await a.textContent("#pub-privado")), "el botón no cambió a Mostrar tour");
      if (process.env.CAPTURAS) { await a.$eval("#pub-privado", (e) => e.scrollIntoView({ block: "center" })); await a.screenshot({ path: path.join(process.env.CAPTURAS, "privado-oculto.png") }); }
      const t = await pagina(null), r = await t.goto(TOURS + "/" + tour + "/"); await t.waitForTimeout(500);
      exige(r.status() === 403 && /no está disponible/.test(await t.textContent("body")), "el tour oculto todavía se ve (" + r.status() + ")");
      if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "privado-link.png") });
      exige((await fetch(TOURS + "/" + tour + "/proyecto.json")).status === 404, "los datos del tour oculto siguen a la vista");
      const priv = await a.evaluate((id) => fetch("api/tours").then((x) => x.json()).then((l) => (l.tours.find((x) => x.id === id) || {}).privado), tour);
      exige(priv === "1", "Mis Tours no sabe que está oculto");
      if (process.env.CAPTURAS) {
        const m = await pagina(DUENO); await m.waitForTimeout(1500);
        await m.screenshot({ path: path.join(process.env.CAPTURAS, "privado-mis-tours.png") }); await m.context().close();
      }
      await a.click("#pub-privado"); await a.waitForTimeout(1500);
      exige(/Ocultar/.test(await a.textContent("#pub-privado")), "el botón no regresó a Ocultar tour");
      await t.goto(TOURS + "/" + tour + "/"); await t.waitForTimeout(4000);
      exige(await t.$("canvas"), "al mostrarlo, el tour no volvió");
      await t.context().close();
    }, a);
    await paso("Compartir: link, código para insertar y QR que se lee", async () => {
      await pasarGuias(a); await a.click('#subtabs button:has-text("Compartir")'); await a.waitForTimeout(1500);
      const url = (await a.textContent(".comp .pub-caja code")).trim();
      exige(url.endsWith("/" + tour + "/"), "el link de Compartir no es el del tour (" + url + ")");
      exige(!(await a.$(".comp-aviso")), "dice que no está publicado y sí lo está");
      exige((await a.inputValue("#comp-codigo")).includes('src="' + url + '"'), "el código para insertar no trae el link del tour");
      await a.click('[data-comp-modo="alto"]'); await a.waitForTimeout(300); await a.fill("#comp-alto", "700"); await a.waitForTimeout(200);
      exige((await a.inputValue("#comp-codigo")).includes('height="700"'), "el alto fijo no cambió el código");
      await a.waitForSelector("#comp-qr svg", { timeout: 15000 });
      const [dl] = await Promise.all([a.waitForEvent("download", { timeout: 30000 }), a.click('[data-comp="png"]')]);
      const destino = path.join(DATOS, "qr.png"); await dl.saveAs(destino);
      const img = require(LIB.pngjs).PNG.sync.read(fs.readFileSync(destino)), leido = require(LIB.jsqr)(new Uint8ClampedArray(img.data), img.width, img.height);
      exige(leido && leido.data === url + "?utm_source=qr", "el QR descargado no se lee o no lleva al tour (" + (leido && leido.data) + ")");
      const [dl2] = await Promise.all([a.waitForEvent("download", { timeout: 30000 }), a.click('[data-comp="svg"]')]);
      exige((await dl2.suggestedFilename()).endsWith(".svg"), "no bajó el SVG");
    }, a);
    // Pedido de un cliente (nov 2026): leyenda de colores de los lotes con cuántos hay de cada estado
    await paso("Leyenda de lotes en el tour: el color de cada estado y cuántos hay", async () => {
      const foto = (p, n) => (process.env.CAPTURAS ? p.screenshot({ path: path.join(process.env.CAPTURAS, n + ".png") }) : null);
      await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(1200);
      exige(!(await a.$("#sk-ui .sk-leyenda")), "la leyenda sale sin prenderla");
      await a.check('[data-sk-k="extra.leyenda"]'); await a.waitForTimeout(900);
      const ley = await a.$$eval("#sk-ui .sk-leyenda .ley-it", (l) => l.map((x) => x.textContent.trim()));
      exige(ley.some((x) => /^Disponible\d+$/.test(x)) && ley.some((x) => /^Vendido\d+$/.test(x)), "la leyenda no muestra Disponible y Vendido con su cantidad: " + JSON.stringify(ley));
      exige(!ley.some((x) => /^Apartado/.test(x)), "la leyenda muestra un estado que no tiene lotes");
      for (const pl of ["cine", "desarrollo", "dock", "brujula"]) {
        await a.click('[data-sk-k="plantilla"][data-v="' + pl + '"]'); await a.waitForTimeout(700);
        exige(await a.$("#sk-ui .sk-leyenda"), "la leyenda no sale en la plantilla " + pl);
        await foto(a, "leyenda-" + pl);
      }
      await a.click('#subtabs button:has-text("9:16")'); await a.waitForTimeout(1000); await foto(a, "leyenda-brujula-v");
      await a.click('[data-sk-k="plantilla"][data-v="cine"]'); await a.waitForTimeout(700); await foto(a, "leyenda-cine-v");
      await a.click('#subtabs button:has-text("16:9")'); await a.waitForTimeout(700);
      await a.uncheck('[data-sk-k="extra.leyendaCantidad"]'); await a.waitForTimeout(700);
      exige(await a.$$eval("#sk-ui .sk-leyenda .ley-it b", (l) => l.length) === 0, "«Con cuántos hay» no quita las cantidades");
      await a.check('[data-sk-k="extra.leyendaCantidad"]'); await a.waitForTimeout(500);
      // En el tour publicado
      await a.click('#nav button:has-text("Publicar")'); await a.waitForTimeout(500); await a.click('#subtabs button:has-text("Web")'); await a.waitForTimeout(800); await a.click("#pub-publicar"); await a.waitForTimeout(3500);
      const t = await pagina(null); await t.goto(TOURS + "/" + tour + "/"); await t.waitForTimeout(4500);
      const pub = await t.$$eval(".sk-leyenda .ley-it", (l) => l.map((x) => x.textContent.trim()));
      exige(JSON.stringify(pub) === JSON.stringify(ley), "el tour publicado no muestra la misma leyenda: " + JSON.stringify(pub));
      await foto(t, "leyenda-publicado");
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
      await t.context().close();
      // Se apaga para no cambiar las demás pruebas
      await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(1000); await a.uncheck('[data-sk-k="extra.leyenda"]'); await a.waitForTimeout(600);
    }, a);
    // Pedido de un cliente (nov 2026): su propio crédito abajo del tour («Desarrollado por…»)
    await paso("Crédito propio abajo del tour («Desarrollado por…») con su enlace", async () => {
      const foto = (p, n) => (process.env.CAPTURAS ? p.screenshot({ path: path.join(process.env.CAPTURAS, n + ".png") }) : null);
      await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(1000);
      exige(!(await a.$("#sk-ui .sk-credito")), "sale un crédito sin escribirlo");
      await a.fill('[data-sk-k="credito.texto"]', "Desarrollado por R360"); await a.fill('[data-sk-k="credito.enlace"]', "r360.mx"); await a.waitForTimeout(900);
      const c = await a.$eval("#sk-ui .sk-credito", (e) => [e.textContent, e.getAttribute("href"), e.getAttribute("target")]).catch(() => null);
      exige(c && c[0] === "Desarrollado por R360" && c[1] === "https://r360.mx" && c[2] === "_blank", "el crédito no sale con su enlace: " + JSON.stringify(c));
      await a.click('[data-sk-k="plantilla"][data-v="desarrollo"]'); await a.waitForTimeout(700);
      exige(await a.$("#sk-ui .d-pie .sk-credito"), "en la plantilla Desarrollo el crédito no va dentro del panel");
      await foto(a, "credito-desarrollo");
      await a.click('[data-sk-k="plantilla"][data-v="dock"]'); await a.waitForTimeout(700); await foto(a, "credito-dock");
      await a.click('[data-sk-k="plantilla"][data-v="cine"]'); await a.waitForTimeout(700);
      await a.click('#nav button:has-text("Publicar")'); await a.waitForTimeout(500); await a.click('#subtabs button:has-text("Web")'); await a.waitForTimeout(800); await a.click("#pub-publicar"); await a.waitForTimeout(3500);
      const t = await pagina(null); await t.goto(TOURS + "/" + tour + "/"); await t.waitForTimeout(4500);
      exige(await t.$eval(".sk-credito", (e) => e.textContent + " " + e.getAttribute("href")).catch(() => "") === "Desarrollado por R360 https://r360.mx", "el tour publicado no trae el crédito");
      await foto(t, "credito-publicado");
      await t.context().close();
      await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(1000);
      await a.fill('[data-sk-k="credito.texto"]', ""); await a.fill('[data-sk-k="credito.enlace"]', ""); await a.waitForTimeout(600);
      exige(!(await a.$("#sk-ui .sk-credito")), "al borrar el texto el crédito no se quita");
    }, a);
    await paso("Pantalla de carga con el logo del proyecto, no con Mozari", async () => {
      const foto = (p, n) => (process.env.CAPTURAS ? p.screenshot({ path: path.join(process.env.CAPTURAS, n + ".png") }) : null);
      const publicar = async () => { await a.click('#nav button:has-text("Publicar")'); await a.waitForTimeout(500); await a.click('#subtabs button:has-text("Web")'); await a.waitForTimeout(800); await a.click("#pub-publicar"); await a.waitForTimeout(3500); };
      const crudo = async () => (await fetch(TOURS + "/" + tour + "/")).text();
      // Sin logo en el Skin: solo el nombre del proyecto (y nada de Mozari ni del crédito)
      await publicar();
      let h = await crudo();
      exige(/<div class="splash propia sin-logo" id="splash"/.test(h), "sin logo: el servidor no puso la pantalla de carga del proyecto");
      const splash = (x) => { const i = x.indexOf('id="splash"'), j = i < 0 ? -1 : x.indexOf("</div></div>", i); return i < 0 ? "" : x.slice(i, j < 0 ? i + 600 : j + 12); };
      exige(!/MOZARI|Created by|R360/.test(splash(h)), "la pantalla de carga todavía muestra a Mozari: " + splash(h).slice(0, 160));
      exige(h.includes('class="splash-nombre">Revision</b>'), "sin logo: no sale el nombre del proyecto");
      // Con el logo del cliente en el Skin y paneles blancos: sale el logo, con letras oscuras que se leen
      await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(1200);
      await a.click('button[data-sk-k="logo.tipo"][data-v="propio"]'); await a.waitForTimeout(500);
      await a.evaluate(async () => {
        const cv = document.createElement("canvas"); cv.width = 480; cv.height = 200; const x = cv.getContext("2d");
        x.fillStyle = "#1F4D3A"; x.beginPath(); x.moveTo(60, 170); x.lineTo(110, 40); x.lineTo(160, 170); x.closePath(); x.fill();
        x.fillStyle = "#3E7D5E"; x.beginPath(); x.moveTo(110, 170); x.lineTo(150, 70); x.lineTo(190, 170); x.closePath(); x.fill();
        x.fillStyle = "#1F4D3A"; x.font = "700 52px Arial"; x.fillText("BOSQUE", 210, 105); x.font = "400 40px Arial"; x.fillText("ALTO", 212, 160);
        const bl = await new Promise((o) => cv.toBlob(o, "image/png"));
        const inp = document.getElementById("sk-logo-archivo"), dt = new DataTransfer(); dt.items.add(new File([bl], "logo.png", { type: "image/png" }));
        inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await a.waitForTimeout(2000);
      await a.click('button[data-sk-k="panel"][data-v="#FFFFFF"]'); await a.waitForTimeout(400);
      await a.click('button[data-sk-k="acento"][data-v="#127A5E"]'); await a.waitForTimeout(900);
      exige(await a.$eval(".grupo .nota", (e) => /carga con este logo/.test(e.textContent)).catch(() => false) || /carga con este logo/.test(await a.textContent("body")), "el Skin no avisa que el logo sale en la carga");
      await publicar();
      h = await crudo();
      const src = (h.match(/<img class="splash-logo" src="([^"]+)"/) || [])[1];
      exige(src && /^archivos\//.test(src), "con logo: la pantalla de carga no trae el logo del Skin");
      exige((await fetch(TOURS + "/" + tour + "/" + src)).status === 200, "el logo de la carga no se puede abrir en el tour público");
      exige(/--c-fondo:#FFFFFF;--c-acento:#127A5E;--c-texto:#1C1C1C/i.test(h), "la carga no usa los colores del Skin (o el texto no se lee)");
      // El visitante: la carga con el logo se ve desde el inicio y se quita cuando la esfera está lista
      const t = await pagina(null);
      await t.route(/\/escenas\/.*\/[1-9]\//, async (r) => { await espera(1500); r.continue(); }); // esferas lentas, como en celular
      await t.goto(TOURS + "/" + tour + "/", { waitUntil: "commit" }); await t.waitForTimeout(900);
      exige(await t.$eval("#splash", (e) => e.classList.contains("propia") && getComputedStyle(e).visibility !== "hidden" && e.querySelector(".splash-logo").complete && e.querySelector(".splash-logo").naturalWidth > 0).catch(() => false), "el visitante no ve el logo mientras carga");
      await foto(t, "carga-logo");
      for (let i = 0; i < 30 && (await t.$("#splash")); i++) await t.waitForTimeout(500);
      exige(!(await t.$("#splash")), "la pantalla de carga no se quitó al terminar");
      exige(await t.$("canvas") && !(await t.$(".agua-mozari")) && !(await t.$(".intro-mozari")), "el tour no quedó listo o salió con marca de Mozari");
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
      await t.context().close();
      // Vista previa del estudio: igual que el tour publicado
      await a.click('button:has-text("Vista previa")'); await a.waitForTimeout(300);
      exige(await a.$("#previa .splash.propia.en-previa .splash-logo"), "la vista previa no muestra la carga con el logo");
      await foto(a, "carga-previa");
      for (let i = 0; i < 30 && (await a.$("#previa .splash.en-previa")); i++) await a.waitForTimeout(500);
      exige(!(await a.$("#previa .splash.en-previa")), "en la vista previa la carga no se quitó");
      for (let i = 0; i < 4 && (await a.isVisible("#previa")); i++) { await a.keyboard.press("Escape"); await a.waitForTimeout(500); }
      exige(!(await a.isVisible("#previa")), "la vista previa no se cerró");
      // El tour descargado para otro hosting también trae la carga con el logo
      const d = await a.evaluate((id) => fetch("api/tours/" + id + "/descargar").then((r) => r.json()), tour);
      exige(/<div class="splash propia" id="splash"/.test(d.html || "") && (d.html || "").includes('src="' + src + '"'), "el tour descargado no trae la carga con el logo");
      // Se regresa el Skin como estaba para las demás pruebas
      await a.click('#nav button:has-text("Interfaz")'); await a.waitForTimeout(800);
      await a.click('button[data-sk-k="logo.tipo"][data-v="ninguno"]'); await a.click('button[data-sk-k="panel"][data-v="#111111"]'); await a.waitForTimeout(600);
      await publicar();
    }, a);
    await paso("Panel de dueño: cuentas, links, reportes, laboratorio y actualizaciones", async () => {
      const u = await pagina("pais-" + Date.now() + "@prueba.mx"); await u.waitForTimeout(1500); await u.context().close(); // un usuario que entra (su país se guarda)
      await a.click('#nav button:has-text("Mis Tours")'); await a.waitForTimeout(800); await pasarGuias(a);
      await a.click("#ver-cuentas"); await a.waitForTimeout(1200);
      exige(await a.isVisible(".cuentas-conteo"), "no se ve el conteo de usuarios");
      if (process.env.CAPTURAS) await a.screenshot({ path: path.join(process.env.CAPTURAS, "panel-tours.png") });
      const tt = await a.textContent(".tours-conteo").catch(() => "");
      exige(/[1-9]\d* tours publicados/.test(tt) && /creados en total/.test(tt), "no se ve cuántos tours se han publicado: " + tt);
      // Pedido de Amar: los publicados separados por plan (Desarrollos, Pro, Gratis y los suyos) y que sumen
      exige(/\d+ de Desarrollos/.test(tt) && /\d+ de Pro/.test(tt) && /\d+ de Gratis/.test(tt) && /\d+ tuyos/.test(tt), "los tours publicados no vienen separados por plan: " + tt);
      const nums = (re) => +((tt.match(re) || [])[1] || NaN);
      exige(nums(/(\d+) de Desarrollos/) + nums(/(\d+) de Pro/) + nums(/(\d+) de Gratis/) + nums(/(\d+) tuyos/) === nums(/(\d+) tours publicados/), "las partes no suman el total: " + tt);
      // De qué países son los usuarios, con bandera (aquí Cloudflare dice Estados Unidos)
      const pz = await a.textContent(".paises-conteo").catch(() => "");
      exige(/🇺🇸\s*[1-9]\d*\s*Estados Unidos/.test(pz), "no se ven los países de los usuarios con su bandera: " + pz);
      exige(/🇺🇸/.test(await a.textContent(".cuenta-pais").catch(() => "")), "las cuentas no traen su bandera");
      const cs = await a.evaluate(() => fetch("api/admin/cuentas").then((r) => r.json()));
      exige(cs.cuentas.filter((c) => !c.admin && c.pais === "US").length >= 1, "el país no se guarda en las cuentas: " + JSON.stringify(cs.cuentas.slice(0, 3).map((c) => c.pais)));
      if (process.env.CAPTURAS) { await a.$eval(".paises-conteo", (e) => e.scrollIntoView({ block: "center" })); await a.screenshot({ path: path.join(process.env.CAPTURAS, "panel-paises.png") }); }
      for (const t of ["links", "reportes", "laboratorio", "novedades"]) { await a.click('[data-dueno="' + t + '"]'); await a.waitForTimeout(900); }
    }, a);

    // Amar sin su compu (nov 2026): el Panel de dueño se usa desde el celular
    await paso("Panel de dueño en el celular: se lee sin salirse de la pantalla", async () => {
      const u0 = await pagina("alguien-" + Date.now() + "@prueba.mx"); await u0.waitForTimeout(800); await u0.context().close(); // una cuenta más en la lista
      const m = await pagina(DUENO, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      await m.waitForTimeout(1500); await pasarGuias(m);
      const ver = async (nombre) => { if (process.env.CAPTURAS) await m.screenshot({ path: path.join(process.env.CAPTURAS, "movil-" + nombre + ".png"), fullPage: true }); };
      // Nada se sale de la pantalla a lo ancho (se lee sin mover de lado)
      const ancho = () => m.evaluate(() => { const mv = document.querySelector(".movil"), W = innerWidth; let peor = null;
        mv.querySelectorAll("*").forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > W + 2 && !e.closest(".rep-tabs") && (!peor || r.right > peor.r)) peor = { r: Math.round(r.right), e: e.tagName + "." + String(e.className).slice(0, 30) }; });
        return { W, peor, scroll: mv.scrollWidth > mv.clientWidth + 2 }; });
      await m.waitForTimeout(2500);
      exige(await m.isVisible(".movil #cuentas .cuentas-conteo"), "en el celular no sale el Panel de dueño");
      exige(!(await m.isVisible("#mv-compu")), "al dueño le sale «Mozari se usa en computadora» en lugar de su panel");
      exige(/usuarios/.test(await m.textContent(".movil .cuentas-conteo")) && (await m.$$(".movil #cuentas tbody tr")).length >= 2, "el panel del celular no trae las cuentas");
      await ver("cuentas");
      if (process.env.CAPTURAS) { await m.$eval(".movil #cuentas table", (e) => e.scrollIntoView({ block: "start" })); await m.waitForTimeout(300); await m.screenshot({ path: path.join(process.env.CAPTURAS, "movil-cuentas-lista.png") }); }
      let a0 = await ancho(); exige(!a0.peor && !a0.scroll, "en el celular algo de las cuentas se sale de la pantalla: " + JSON.stringify(a0));
      for (const t of ["reportes", "links", "laboratorio", "novedades"]) {
        await m.click('.movil [data-dueno="' + t + '"]'); await m.waitForTimeout(1500); await ver(t);
        const a1 = await ancho(); exige(!a1.peor && !a1.scroll, "en el celular algo de «" + t + "» se sale de la pantalla: " + JSON.stringify(a1));
      }
      await m.click('.movil [data-dueno="reportes"]'); await m.waitForTimeout(1200);
      exige(await m.isVisible('.movil [data-dueno="reportes"].primario') && ((await m.$$(".movil .rep-item")).length > 0) === ((await m.evaluate(() => fetch("api/admin/reportes").then((r) => r.json()))).reportes.length > 0), "en el celular no se ven los reportes");
      exige(!m.errs.length, "errores en el celular: " + m.errs.join(" | ").slice(0, 200));
      await m.context().close();
      // Un usuario normal en el celular sigue viendo «se usa en computadora» y nada del panel
      const u = await pagina("cel-" + Date.now() + "@prueba.mx", Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      exige(await u.isVisible("#mv-compu") && !(await u.$(".movil #cuentas")), "a un usuario normal en el celular le salió el panel de dueño");
      // Reporte de un usuario (13 nov 2026): desde el celular vio precios y creyó que lo queríamos cobrar. La cuenta de
      // prueba ve primero que no paga nada (sin tarjeta, sin vencimiento) y que la licencia es solo para quitar la marca.
      const cel = await u.evaluate(() => ({ tit: document.getElementById("mv-compu-tit").textContent, lista: !document.getElementById("mv-prueba").hidden, txt: document.querySelector(".movil").innerText }));
      exige(/cuenta de prueba ya está lista/i.test(cel.tit) && cel.lista && /No pagas nada/.test(cel.txt) && /sin marca/.test(cel.txt), "en el celular la cuenta de prueba no dice claro que no paga nada: " + cel.tit);
      exige(!/\bgratis\b/i.test(cel.txt), "en el celular todavía dice «gratis»");
      if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "celular-cuenta-prueba.png"), fullPage: true });
      await u.context().close();
    });
    // Nov 2026: la cuenta de prueba hace los tours que quiera para practicar (siempre con marca de agua). Si topa con
    // las 5 esferas de un tour, se le dice cómo seguir sin pagar (un usuario creyó que solo podía pagar)
    await paso("Cuenta de prueba: tours sin límite para practicar; al topar las esferas explica cómo seguir", async () => {
      const u = await pagina("practica-" + Date.now() + "@prueba.mx");
      const crear = (n) => u.evaluate((n) => fetch("api/tours", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nombre: n }) }).then(async (r) => ({ s: r.status, d: await r.json().catch(() => ({})) })), n);
      const hechos = []; for (let i = 1; i <= 4; i++) hechos.push(await crear("Práctica " + i));
      exige(hechos.every((t) => t.s === 201), "la cuenta de prueba no deja crear varios tours: " + hechos.map((t) => t.s).join(","));
      const id = hechos[0].d.id, p = hechos[0].d.proyecto;
      p.escenas = Array.from({ length: 6 }, (_, k) => ({ id: "e" + k, nombre: "Esfera " + k }));
      const r = await u.evaluate(([id, p]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(p) }).then(async (x) => ({ s: x.status, d: await x.json().catch(() => ({})) })), [id, p]);
      exige(r.s === 403 && /5 esferas/.test(r.d.error) && /borra una/.test(r.d.error) && !/gratis/i.test(r.d.error), "al pasar de 5 esferas no explica cómo seguir practicando: " + JSON.stringify(r));
      // Y lo que publica sigue con marca de agua
      exige((await u.evaluate(() => fetch("api/uso").then((x) => x.json()))).plan.marca === true, "la cuenta de prueba ya no lleva marca de agua");
      await u.context().close();
    });
    // Cupo de cuentas (beta): al llenarse, una cuenta nueva queda en lista de espera; quien compra entra siempre
    await paso("Cupo de cuentas: lleno manda a lista de espera, quien compra entra, y el dueño lo cambia en el Panel", async () => {
      const dn = await pagina(DUENO), api = (ruta, op) => dn.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const ponerCupo = (n) => api("api/admin/cupo", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ cupo: n }) });
      const antes = (await api("api/admin/cupo")).d;
      exige(antes && antes.cupo === 300, "el cupo no empieza en 300: " + JSON.stringify(antes && antes.cupo));
      const t = Date.now(), ya = "ya-" + t + "@prueba.mx", nuevo = "espera-" + t + "@prueba.mx", compra = "compra-" + t + "@prueba.mx";
      const entra = async (correo, extra) => {
        const x = await pagina(null); await x.goto(ESTUDIO + "/entrar?dev=" + encodeURIComponent(correo) + (extra || "")); await x.waitForTimeout(1500);
        const yo = await x.evaluate(() => fetch("api/yo").then((r) => r.status).catch(() => 0));
        return { x, adentro: yo === 200, texto: await x.textContent("body") };
      };
      const e1 = await entra(ya); await e1.x.context().close(); // una cuenta que ya existía antes de llenarse
      try {
        const n = (await api("api/admin/cupo")).d.cuentas;
        exige((await ponerCupo(n)).s === 200, "no se pudo cambiar el cupo");
        const e2 = await entra(nuevo);
        exige(!e2.adentro && /Cupo lleno/.test(e2.texto) && e2.texto.includes(nuevo), "con el cupo lleno, una cuenta nueva entró o no vio «Cupo lleno»");
        exige(!/gratis/i.test(e2.texto), "la página de cupo lleno dice «gratis»");
        if (process.env.CAPTURAS) { await e2.x.setViewportSize({ width: 430, height: 820 }); await e2.x.screenshot({ path: path.join(process.env.CAPTURAS, "cupo-lleno.png") }); }
        await e2.x.context().close();
        exige((await api("api/admin/cupo")).d.cuentas === n, "con el cupo lleno se creó la cuenta de todos modos");
        const e3 = await entra(ya); exige(e3.adentro, "una cuenta que ya existía no pudo entrar con el cupo lleno"); await e3.x.context().close();
        const e4 = await entra(compra, "&comprar=pro"); exige(e4.adentro, "quien viene a comprar no pudo entrar con el cupo lleno"); await e4.x.context().close();
        // En el Panel de dueño: cupo lleno, la lista de espera con su correo, y se cambia el número
        await dn.click('#nav button:has-text("Mis Tours")'); await dn.waitForTimeout(600);
        await dn.click("#ver-cuentas"); await dn.waitForTimeout(1200);
        exige(await dn.isVisible(".cupo-fila.lleno"), "el Panel no dice que el cupo está lleno");
        await dn.click("#cupo-espera"); await dn.waitForTimeout(200);
        exige((await dn.textContent("#cupo-lista")).includes(nuevo), "la lista de espera no trae el correo de quien llegó");
        if (process.env.CAPTURAS) { await dn.$eval(".cupo-fila", (e) => e.scrollIntoView({ block: "center" })); await dn.screenshot({ path: path.join(process.env.CAPTURAS, "cupo-panel.png") }); }
        await dn.fill("#cupo-num", String(n + 20)); await dn.click("#cupo-guardar"); await dn.waitForTimeout(1200);
        exige((await api("api/admin/cupo")).d.cupo === n + 20, "el botón Guardar no cambió el cupo");
        const e5 = await entra(nuevo); exige(e5.adentro, "con lugar libre, quien estaba en espera no pudo entrar"); await e5.x.context().close();
        exige(!dn.errs.length, "errores en el estudio: " + dn.errs.join(" | ").slice(0, 200));
      } finally { await ponerCupo(antes.cupo); await dn.context().close(); }
    });
    // 3. Plan Gratis
    const g = await pagina("gratis-" + Date.now() + "@prueba.mx");
    await paso("Respaldos: se copian los proyectos y un tour dañado se puede regresar", async () => {
      const api = (ruta, op) => a.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const r = await api("api/admin/respaldos", { method: "POST" });
      exige(r.s === 200 && r.d.listo && r.d.ultimo.archivos > 0, "no se hizo el respaldo");
      const sello = r.d.ultimo.sello, antes = (await api("api/tours/" + tour)).d;
      const danado = JSON.parse(JSON.stringify(antes)); danado.proyecto.nombre = "DAÑADO";
      await api("api/tours/" + tour, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(danado) });
      exige((await api("api/tours/" + tour)).d.proyecto.nombre === "DAÑADO", "no se pudo cambiar el tour para la prueba");
      exige((await api("api/admin/respaldos/" + sello + "/restaurar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tour }) })).s === 200, "no se pudo restaurar");
      exige((await api("api/tours/" + tour)).d.proyecto.nombre === antes.proyecto.nombre, "el tour no regresó a como estaba");
      exige(((await api("api/admin/respaldos")).d.lista || []).length >= 1, "el panel no lista los respaldos");
      exige((await api("api/admin/tours/" + tour)).d.proyecto.nombre === antes.proyecto.nombre, "el dueño no puede leer un tour para soporte");
    }, a);
    await paso("Plan Gratis: crear, publicar con marca «Creado por Mozari» y sin descarga", async () => {
      await nuevoTour(g, "Gratis");
      const id = await idTour(g);
      await g.click('#nav button:has-text("Publicar")'); await g.waitForTimeout(800);
      exige(!(await g.$("#pub-descargar")), "el plan Gratis ve el botón de descargar");
      await g.click("#pub-publicar"); await g.waitForTimeout(3500);
      const st = await g.evaluate((t) => fetch("api/tours/" + t + "/descargar").then((r) => r.status), id);
      const est = await g.evaluate((t) => fetch("api/tours/" + t + "/estadisticas").then((r) => r.status), id);
      exige(est === 403, "un usuario normal puede ver estadísticas del Laboratorio (" + est + ")");
      exige(st === 403, "el servidor dejó descargar al plan Gratis (" + st + ")");
      const t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(4000);
      exige(await t.$(".agua-mozari"), "el tour Gratis salió sin marca de agua");
      exige(!/<div class="splash propia[^"]*" id="splash"/.test(await (await fetch(TOURS + "/" + id + "/")).text()), "el plan Gratis quitó la pantalla de carga de Mozari");
      await t.context().close();
    }, g);
    await paso("Plan Gratis no ve herramientas del Laboratorio ni el panel de dueño", async () => {
      const yo = await g.evaluate(() => fetch("api/yo").then((r) => r.json()));
      exige(!(yo.lab || []).length, "un usuario normal tiene funciones del Laboratorio: " + yo.lab);
      exige(!(await g.$("#ver-cuentas")), "un usuario normal ve el Panel de dueño");
      const st = await g.evaluate(() => fetch("api/admin/cuentas").then((r) => r.status));
      exige(st === 403, "un usuario normal entró a la API del dueño (" + st + ")");
      const st2 = await g.evaluate((t) => fetch("api/admin/tours/" + t).then((r) => r.status), tour);
      exige(st2 === 403, "un usuario normal pudo leer el tour de otra cuenta (" + st2 + ")");
      // Ninguna ruta del dueño responde a una cuenta normal, y no ve nada marcado LAB ni del panel
      for (const r of ["cuentas", "cupones", "reportes", "laboratorio", "novedades", "respaldos", "galeria", "campanas", "correos", "ventas-link"]) {
        const x = await g.evaluate((r) => fetch("api/admin/" + r).then((y) => y.status), r);
        exige(x === 403, "un usuario normal entró a api/admin/" + r + " (" + x + ")");
      }
      exige((await g.evaluate((t) => fetch("api/tours/" + t).then((y) => y.status), tour)) === 404, "un usuario normal pudo abrir el tour de otra cuenta");
      exige(!(await g.$(".chip-lab")), "un usuario normal ve la etiqueta LAB");
      exige(!(await g.$("#cuentas .cuentas-titulo")), "un usuario normal ve algo del Panel de dueño");
      // Si abre el link de edición de un tour ajeno, ve un aviso claro (no una pantalla rota)
      await g.goto("about:blank"); await g.goto(ESTUDIO + "/#t=" + tour); await g.waitForTimeout(2500);
      exige(/Este tour es de otra cuenta/.test(await g.textContent("body")), "el link de edición de un tour ajeno no explica qué pasa");
      await g.goto(ESTUDIO + "/"); await g.waitForTimeout(2500); await cerrarAnuncio(g);
    }, g);

    await paso("Pro: tiene todas las herramientas nuevas, sin etiqueta LAB y con su tutorial la primera vez", async () => {
      const correo = "pro-" + Date.now() + "@prueba.mx", pr = await pagina(correo);
      const foto = (n) => (process.env.CAPTURAS ? pr.screenshot({ path: path.join(process.env.CAPTURAS, n + ".png") }) : null);
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const cta = ((await api(a, "api/admin/cuentas")).d.cuentas || []).find((x) => x.email === correo);
      exige(cta, "no aparece la cuenta nueva en el panel");
      exige((await api(a, "api/admin/cuentas/" + cta.uid, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: "pro" }) })).s === 200, "no se pudo poner en Pro");
      await pr.reload(); await pr.waitForTimeout(2500); await cerrarAnuncio(pr);
      const lab = (await api(pr, "api/yo")).d.lab || [];
      exige(LANZADAS.every((k) => lab.includes(k)), "a la cuenta Pro le faltan herramientas: " + LANZADAS.filter((k) => !lab.includes(k)).join(", "));
      await nuevoTour(pr, "Pro"); await irCapas(pr);
      await pr.waitForSelector(".guia-tarjeta", { timeout: 6000 }).catch(() => {});
      exige(/plano de referencia/i.test(await pr.textContent(".guia-tarjeta").catch(() => "")), "en Capas no salió el tutorial de las herramientas nuevas");
      exige(await pr.$(".guia-tarjeta .guia-anim"), "el tutorial no trae su animación");
      await pr.waitForTimeout(2500); await foto("tuto-capas");
      await pr.click('.guia-tarjeta [data-guia="seguir"]'); await pr.waitForTimeout(400);
      exige(/foto 360/i.test(await pr.textContent(".guia-tarjeta").catch(() => "")), "no explica la foto 360");
      await pr.click('.guia-tarjeta [data-guia="seguir"]'); await pr.waitForTimeout(400);
      exige(!(await pr.isVisible(".guia-tarjeta")), "el tutorial no se cerró");
      await pr.click("#ref-boton"); await pr.waitForTimeout(400);
      await pr.waitForSelector(".guia-tarjeta", { timeout: 6000 }).catch(() => {});
      exige(/sube tu plano/i.test(await pr.textContent(".guia-tarjeta").catch(() => "")), "al abrir el plano de referencia no explica cómo usarlo");
      await pr.keyboard.press("Escape"); await pr.click("#ref-boton"); await pr.waitForTimeout(300);
      await pr.click('#nav button:has-text("Interfaz")'); await pr.waitForTimeout(400);
      await pr.waitForSelector(".guia-tarjeta", { timeout: 6000 }).catch(() => {});
      exige(/logo al cargar/i.test(await pr.textContent(".guia-tarjeta").catch(() => "")), "en Skin no salió el tutorial del logo en la carga");
      await pr.waitForTimeout(2500); await foto("tuto-skin");
      // En Interfaz hay más de un tutorial nuevo (el del logo en la carga y luego el del ícono de la pestaña): se cierran
      // todos antes de ir a Publicar (con la máquina cargada el segundo tarda en salir)
      for (let k = 0; k < 4; k++) {
        await pr.keyboard.press("Escape");
        await pr.waitForFunction(() => !document.querySelector(".guia-tarjeta"), null, { timeout: 2500 }).catch(() => {});
        await pr.waitForTimeout(700);
        if (!(await pr.$(".guia-tarjeta"))) break;
      }
      await pr.click('#nav button:has-text("Publicar")'); await pr.waitForTimeout(400);
      await pr.waitForFunction(() => /estadísticas/i.test((document.querySelector(".guia-tarjeta") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {});
      exige(/estadísticas/i.test(await pr.textContent(".guia-tarjeta").catch(() => "")), "en Publicar no salió el tutorial de estadísticas (salió: «" + (await pr.textContent(".guia-tarjeta").catch(() => "nada")).slice(0, 80) + "»)");
      await pr.keyboard.press("Escape");
      exige(!(await pr.$(".chip-lab")) && !/\bLAB\b/.test(await pr.innerText("body")), "todavía se ve la etiqueta LAB");
      // Una vez vistos ya no salen
      await pr.reload(); await pr.waitForTimeout(3000); await cerrarAnuncio(pr); await irCapas(pr); await pr.waitForTimeout(2500);
      exige(!(await pr.isVisible(".guia-tarjeta")), "el tutorial de Capas salió otra vez");
      // Si una falla, el dueño la regresa a «Solo yo» y la cuenta Pro deja de tenerla
      const cambia = (modo) => api(a, "api/admin/laboratorio/foto360", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ modo }) });
      exige((await cambia("yo")).s === 200, "no se pudo regresar a «Solo yo»");
      exige(!((await api(pr, "api/yo")).d.lab || []).includes("foto360"), "la cuenta Pro sigue con una función regresada a «Solo yo»");
      exige(((await api(pr, "api/yo")).d.lab || []).includes("fichas"), "al cambiar una, las demás se movieron");
      await cambia("pago");
      exige(((await api(pr, "api/yo")).d.lab || []).includes("foto360"), "no regresó a Pro y Desarrollos");
      exige(!pr.errs.length, "errores: " + pr.errs.join(" | ").slice(0, 160));
      await pr.context().close();
    }, a);
    await paso("Una cuenta se usa en 2 dispositivos; en el 3.º elige cuál cerrar", async () => {
      const correo = "dispositivos-" + Date.now() + "@prueba.mx", UA = ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"];
      const ps = [];
      for (const ua of UA) { const p = await pagina(null, { userAgent: ua }); await p.goto(ESTUDIO + "/entrar?dev=" + correo); await p.waitForTimeout(1500); ps.push(p); }
      const yo = (p) => p.evaluate(() => fetch("/api/yo").then((r) => r.status));
      exige((await yo(ps[0])) === 200 && (await yo(ps[1])) === 200, "los 2 primeros dispositivos no entraron");
      exige(ps[2].url().endsWith("/dispositivos"), "el 3.er dispositivo entró sin elegir cuál cerrar");
      exige((await ps[2].$$(".disp")).length === 2, "no muestra los 2 dispositivos activos");
      exige((await yo(ps[2])) === 401, "el 3.er dispositivo tiene sesión sin haber cerrado otro");
      await ps[2].click(".disp >> nth=0 >> button"); await ps[2].waitForTimeout(1500);
      exige((await yo(ps[2])) === 200, "al cerrar uno, el 3.º no pudo entrar");
      exige((await yo(ps[0])) === 401, "el dispositivo cerrado sigue con sesión");
      await ps[1].goto(ESTUDIO + "/salir"); await ps[1].waitForTimeout(800);
      await ps[0].goto(ESTUDIO + "/entrar?dev=" + correo); await ps[0].waitForTimeout(1500);
      exige((await yo(ps[0])) === 200, "salir no liberó el lugar del dispositivo");
      for (const p of ps) await p.context().close();
    }, a);
    await paso("Tutoriales (manzana, lote, Lotes/Excel): salen la primera vez y luego ya no", async () => {
      const t = await pagina("tutorial-" + Date.now() + "@prueba.mx");
      await nuevoTour(t, "Tutorial"); await irCapas(t);
      await t.click("#add-manzana"); await t.waitForTimeout(600);
      exige(await t.isVisible(".guia-tarjeta .guia-anim"), "no salió el tutorial con su animación");
      await t.click('.guia-tarjeta [data-guia="seguir"]'); await t.waitForTimeout(400);
      exige(await t.evaluate(() => document.body.classList.contains("dibujando")), "después del tutorial no empezó a dibujar");
      for (const [x, y] of [[500, 640], [980, 640]]) { await t.mouse.click(x, y); await t.waitForTimeout(120); }
      await t.keyboard.press("Enter"); await t.waitForTimeout(400);
      for (const [x, y] of [[480, 800], [1000, 800]]) { await t.mouse.click(x, y); await t.waitForTimeout(120); }
      await t.keyboard.press("Enter"); await t.waitForTimeout(1600);
      exige(await t.isVisible(".guia-tarjeta"), "no salió el tutorial de cómo editar la manzana");
      await t.click('.guia-tarjeta [data-guia="seguir"]'); await t.waitForTimeout(300); await t.click('.guia-tarjeta [data-guia="seguir"]'); await t.waitForTimeout(300);
      await t.click('#subtabs button:has-text("Fichas técnicas")'); await t.waitForTimeout(1500);
      exige(await t.isVisible(".guia-tarjeta"), "no salió el tutorial de la vista Lotes (Excel)");
      await pasarGuias(t);
      await irCapas(t); await t.click("#add-lote"); await t.waitForTimeout(500);
      exige(await t.isVisible(".guia-tarjeta .guia-anim"), "no salió el tutorial de Lote");
      await pasarGuias(t); await t.keyboard.press("Escape");
      await t.reload(); await t.waitForTimeout(3500); await irCapas(t);
      await t.click("#add-manzana"); await t.waitForTimeout(600);
      exige(!(await t.isVisible(".guia-tarjeta")), "el tutorial de manzana salió otra vez");
      await t.keyboard.press("Escape"); await t.click("#add-lote"); await t.waitForTimeout(600);
      exige(!(await t.isVisible(".guia-tarjeta")), "el tutorial de lote salió otra vez");
      await t.keyboard.press("Escape");
      await t.click('#subtabs button:has-text("Fichas técnicas")'); await t.waitForTimeout(1500);
      exige(!(await t.isVisible(".guia-tarjeta")), "el tutorial de Lotes salió otra vez");
      exige(!t.errs.length, "errores: " + t.errs.join(" | ").slice(0, 160));
      await t.context().close();
    });

    // 4. Actualizaciones: se ven una sola vez
    await paso("Una actualización publicada se ve una sola vez por cuenta", async () => {
      const id = await a.evaluate(async () => {
        const j = (u, m, b) => fetch(u, { method: m, headers: { "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined }).then((r) => r.json());
        const { novedad } = await j("api/admin/novedades", "POST");
        await j("api/admin/novedades/" + novedad.id, "PUT", { titulo: "Prueba de revisión", texto: "Uno\nDos", activa: true });
        return novedad.id;
      });
      const u = await pagina(null); await u.goto(ESTUDIO + "/entrar?dev=una-vez-" + Date.now() + "@prueba.mx"); await u.waitForTimeout(3500);
      exige(await u.isVisible("#dlg-nov"), "no apareció la actualización");
      await u.click("[data-nov-cerrar]"); await u.waitForTimeout(500);
      await u.reload(); await u.waitForTimeout(3500);
      exige(!(await u.isVisible("#dlg-nov")), "la actualización apareció otra vez");
      await u.context().close();
      await a.evaluate((x) => fetch("api/admin/novedades/" + x, { method: "DELETE" }), id);
    });

    // Reporte de un usuario (nov 2026): con el dron mirando hacia abajo, una manzana que empieza casi debajo
    // de él salía con el fondo volteado (lotes cruzados en X, los cortes de atrás amontonados en una punta).
    await paso("Manzana dibujada bajo el dron (mirando hacia abajo): lotes derechos, sin cruzarse", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Bajo el dron");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      const r = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      const [cx, cy] = r;
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      await n.waitForTimeout(800);
      await dibujarManzana(n, [[cx + 6, cy + 6], [cx + 6, cy + 220]], [[cx + 200, cy + 6], [cx + 200, cy + 220]]);
      await n.waitForTimeout(2500);
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const derecha = (m) => m.manzana.cortes.every((k) => Math.abs(k.b - k.f) < 0.12);
      let d = await leer(), m = Object.values(d.capas).flat().find((c) => c.manzana);
      exige(m && derecha(m), "los lotes salen cruzados: " + JSON.stringify(m && m.manzana.cortes.map((k) => [+k.f.toFixed(2), +k.b.toFixed(2)])));
      // Una manzana que ya quedó volteada se endereza con «Repartir parejo»
      const F = m.manzana.nFrente; m.puntos = m.puntos.slice(0, F).concat(m.puntos.slice(F).reverse());
      await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }), [id, d]);
      await n.reload(); await n.waitForTimeout(3500); await cerrarGuia(n);
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(800);
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await cerrarGuia(n);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(500);
      await n.click("[data-mz-parejo]"); await n.waitForTimeout(2500);
      d = await leer(); m = Object.values(d.capas).flat().find((c) => c.manzana);
      exige(derecha(m), "«Repartir parejo» no enderezó una manzana volteada");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // Reporte de Amar (nov 2026): en la foto 360 salía una línea atravesada de lado a lado (la figura que rodea al dron)
    await paso("Foto 360: un lote que rodea al dron no deja una línea atravesada y se rellena hasta abajo", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Nadir");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      const [cx, cy] = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      await n.waitForTimeout(800);
      await n.click("#add-lote"); await n.waitForTimeout(300); await pasarGuias(n);
      // Un triángulo con la punta lejos (como la manzana del reporte) y la cámara adentro
      for (const [x, y] of [[cx, cy - 230], [cx + 90, cy + 70], [cx - 90, cy + 70]]) { await n.mouse.click(x, y); await n.waitForTimeout(150); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(1500);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "nadir.png") });
      await cerrarGuia(n);
      exige((await lotes(n)).length === 1, "no se dibujó el lote debajo del dron");
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      const [descarga] = await Promise.all([n.waitForEvent("download", { timeout: 120000 }), n.click("#foto360-boton")]);
      const b64 = fs.readFileSync(await descarga.path()).toString("base64");
      if (process.env.CAPTURAS) fs.copyFileSync(await descarga.path(), path.join(process.env.CAPTURAS, "nadir-360.jpg"));
      const r = await n.evaluate(async (b64) => {
        const bl = await (await fetch("data:image/jpeg;base64," + b64)).blob(), bm = await createImageBitmap(bl), cv = document.createElement("canvas");
        cv.width = bm.width; cv.height = bm.height; const x = cv.getContext("2d"); x.drawImage(bm, 0, 0);
        const W = cv.width, H = cv.height, d = x.getImageData(0, 0, W, H).data;
        // Una línea de lado a lado (aunque vaya un poco inclinada): en una franja de 24 filas, casi todas las
        // columnas tienen un punto más claro que el de 3 filas arriba y 3 abajo
        const L = (y, i) => { const o = (y * W + i) * 4; return 0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2]; };
        const y0 = Math.round(H * 0.05), y1 = Math.round(H * 0.92), pico = new Uint8Array((y1 - y0) * W);
        for (let y = y0; y < y1; y++) for (let i = 0; i < W; i++) if (L(y, i) - Math.max(L(y - 3, i), L(y + 3, i)) > 35) pico[(y - y0) * W + i] = 1;
        let peor = 0, fila = -1;
        for (let y = y0; y + 24 <= y1; y += 4) { let b = 0; for (let i = 0; i < W; i++) { for (let k = 0; k < 24; k++) if (pico[(y - y0 + k) * W + i]) { b++; break; } } if (b / W > peor) { peor = b / W; fila = y; } }
        // Abajo (el nadir): el relleno verde del lote (#22B573) cubre filas completas; sin relleno el pasto es #66AA55
        let abajo = 0; { const y = Math.round(H * 0.975); for (let i = 0; i < W; i++) { const o = (y * W + i) * 4; if (d[o] < 92 && d[o + 1] > 140) abajo++; } abajo /= W; }
        return { W, H, peor: +peor.toFixed(2), fila, abajo: +abajo.toFixed(2) };
      }, b64);
      if (process.env.CAPTURAS) console.log("    nadir:", JSON.stringify(r));
      exige(r.peor < 0.5, "la foto 360 trae una línea atravesada en la fila " + r.fila + " (" + Math.round(r.peor * 100) + "% del ancho)");
      exige(r.abajo > 0.6, "el lote que rodea al dron no se rellena hasta abajo (" + Math.round(r.abajo * 100) + "%)");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // Pedido de Amar (nov 2026): en la foto 360 se pega todo (textos, rutas, polígonos, puntos de interés), no solo los lotes
    await paso("Foto 360: también se pegan los textos, las rutas, los polígonos y los puntos de interés", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Todo pegado");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      const [cx, cy] = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      const girar = async () => { await n.mouse.move(cx + 250, cy - 200); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx + 250 - k * 50, cy - 200); await n.mouse.up(); await n.waitForTimeout(400); };
      await n.click("#add-txt"); await n.waitForTimeout(600); await pasarGuias(n); await n.keyboard.press("Escape"); await girar();
      await n.click("#add-pi"); await n.waitForTimeout(600); await pasarGuias(n); await n.keyboard.press("Escape"); await girar();
      await n.click("#add-pol"); await n.waitForTimeout(300); await pasarGuias(n);
      for (const [x, y] of [[cx - 120, cy + 120], [cx + 120, cy + 120], [cx + 120, cy + 260], [cx - 120, cy + 260]]) { await n.mouse.click(x, y); await n.waitForTimeout(150); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(800); await cerrarGuia(n); await n.keyboard.press("Escape"); await girar();
      await n.click("#add-camino"); await n.waitForTimeout(300); await pasarGuias(n);
      for (const [x, y] of [[cx - 200, cy + 250], [cx, cy + 150], [cx + 200, cy + 250]]) { await n.mouse.click(x, y); await n.waitForTimeout(150); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(800); await cerrarGuia(n); await n.keyboard.press("Escape"); await n.waitForTimeout(1500);
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id), cs = Object.values(d.capas).flat();
      const txt = cs.find((c) => c.tipo === "texto"), pi = cs.find((c) => c.tipo === "interes"), pol = cs.find((c) => c.tipo === "poligono" && !c.camino && !c.lote), ruta = cs.find((c) => c.camino);
      exige(txt && pi && pol && ruta, "no se crearon todas las capas: " + cs.map((c) => c.tipo + (c.camino ? "/ruta" : "")).join(", "));
      const [descarga] = await Promise.all([n.waitForEvent("download", { timeout: 120000 }), n.click("#foto360-boton")]);
      if (process.env.CAPTURAS) fs.copyFileSync(await descarga.path(), path.join(process.env.CAPTURAS, "todo-360.jpg"));
      const b64 = fs.readFileSync(await descarga.path()).toString("base64");
      const centroPol = [pol.puntos.reduce((s, p) => s + p[0], 0) / pol.puntos.length, pol.puntos.reduce((s, p) => s + p[1], 0) / pol.puntos.length];
      const r = await n.evaluate(async ([b64, puntos]) => {
        const bl = await (await fetch("data:image/jpeg;base64," + b64)).blob(), bm = await createImageBitmap(bl), cv = document.createElement("canvas");
        cv.width = bm.width; cv.height = bm.height; const x = cv.getContext("2d"); x.drawImage(bm, 0, 0);
        const W = cv.width, H = cv.height, px = ([yaw, pitch]) => [Math.floor((((yaw / (2 * Math.PI) + 0.5) % 1) + 1) % 1 * W), Math.floor((pitch / Math.PI + 0.5) * H)];
        const cuenta = (pt, rr, f) => { const [X, Y] = px(pt), d = x.getImageData(Math.max(0, X - rr), Math.max(0, Y - rr), 2 * rr, 2 * rr).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) k++; return k; };
        const blanco = (r, g, b) => r > 225 && g > 225 && b > 225, lima = (r, g, b) => r > 180 && g > 225 && b < 130, tinte = (r, g, b) => r > 125 && g > 185 && b < 110;
        return { texto: cuenta(puntos.txt, 40, blanco), interes: cuenta(puntos.pi, 30, blanco), ruta: cuenta(puntos.ruta, 30, lima), poligono: cuenta(puntos.pol, 6, tinte) };
      }, [b64, { txt: [txt.yaw, txt.pitch], pi: [pi.yaw, pi.pitch], ruta: ruta.puntos[1], pol: centroPol }]);
      if (process.env.CAPTURAS) console.log("    todo:", JSON.stringify(r));
      exige(r.texto > 30, "el texto no se pegó en la foto 360");
      exige(r.interes > 15, "el punto de interés no se pegó en la foto 360");
      exige(r.ruta > 15, "la ruta no se pegó en la foto 360");
      exige(r.poligono > 60, "el polígono no se pegó en la foto 360");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // Reporte de un cliente (11 nov 2026): el lado de atrás en 3 tramos cortos dejaba las
    // medidas encimadas en la ficha. Ahora cada medida que no cabe junto a su lado sale afuera con su línea guía.
    await paso("Ficha: las medidas de tramos cortos no se enciman y llevan línea guía a su lado", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Medidas encimadas");
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id), esc = d.proyecto.escenaInicial || d.escenas[0].id;
      const suelo = (x, z) => [+Math.atan2(x, z).toFixed(5), +Math.asin(1 / Math.hypot(x, 1, z)).toFixed(5)];
      const P = [[0, 0], [6, 0], [6, 20], [4.67, 20.3], [1.33, 20.4], [0, 20.1]].map(([x, z]) => suelo(x * 0.08 - 0.24, 1.2 + z * 0.08));
      d.capas[esc] = (d.capas[esc] || []).concat([{ id: "lote58", tipo: "poligono", nombre: "Lote", visible: true, puntos: P, relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 },
        lote: { numero: "58", manzana: "1", estado: "disponible", area: "118.84", lados: ["6", "20.03", "1.33", "3.34", "1.33", "20.1"], frente: 0 } }]);
      await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }), [id, d]);
      await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n);
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(600);
      await n.click('#subtabs button:has-text("Fichas técnicas")'); await n.waitForTimeout(1200); await pasarGuias(n);
      await n.check('[data-fe="activa"]'); await n.waitForTimeout(400);
      const op = await n.evaluate(() => { const o = [...document.querySelectorAll("#fe-muestra option")].find((e) => /58/.test(e.textContent)); return o && o.value; });
      exige(op, "el lote 58 no está en «Ver con»"); await n.selectOption("#fe-muestra", op); await n.waitForTimeout(600);
      const r = await n.evaluate(() => {
        const t = [...document.querySelectorAll("#fe-lienzo .fd-medida")], cajas = t.map((e) => e.getBoundingClientRect());
        let encimadas = 0; for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) { const a = cajas[i], b = cajas[j]; if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) encimadas++; }
        return { medidas: t.map((e) => e.textContent), encimadas, guias: document.querySelectorAll("#fe-lienzo .fd-guia").length };
      });
      if (process.env.CAPTURAS) await n.locator("#fe-lienzo .fd-plano").screenshot({ path: path.join(process.env.CAPTURAS, "ficha-medidas.png") }).catch(() => {});
      exige(r.medidas.length === 6, "la ficha no muestra las 6 medidas: " + JSON.stringify(r.medidas));
      exige(r.encimadas === 0, "hay medidas encimadas: " + r.encimadas);
      exige(r.guias >= 2, "los tramos cortos no llevan línea guía: " + r.guias);
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    });

    // Pedido de Amar (11 nov 2026), funciones para interiores, 1 de 5: el plano del piso con las esferas como puntos;
    // en el tour sale chico, el punto de donde estás se ilumina, un cono gira hacia donde miras y tocar otro punto te lleva ahí.
    await paso("Plano con radar: pones las esferas en el plano, el cono sigue la vista y tocar un punto cambia de esfera (también publicado)", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Depa con plano"); await otraEsfera(n, "recamara", "#c9b", "#987");
      await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(400);
      await n.click('#subtabs button:has-text("Planos")'); await n.waitForTimeout(1600);
      exige(/plano con radar/i.test(await n.textContent(".guia-tarjeta").catch(() => "")), "la primera vez no sale el mini tutorial de Planos"); if (process.env.CAPTURAS) { await n.waitForTimeout(1800); await n.screenshot({ path: path.join(process.env.CAPTURAS, "tutorial-planos.png") }); } await pasarGuias(n);
      await n.click("[data-pl-ayuda]"); await n.waitForTimeout(400); exige(await n.isVisible(".guia-tarjeta"), "el botón «¿Cómo se usa?» no vuelve a mostrar el tutorial"); await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      exige(await n.isVisible("#v-planos"), "Media → Planos no abre el editor (sigue «Próximo bloque»)");
      await n.evaluate(async () => { // un plano sencillo de depa: muros negros sobre blanco
        const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 800; const x = cv.getContext("2d");
        x.fillStyle = "#fff"; x.fillRect(0, 0, 1200, 800); x.strokeStyle = "#222"; x.lineWidth = 14; x.strokeRect(40, 40, 1120, 720);
        x.beginPath(); x.moveTo(600, 40); x.lineTo(600, 330); x.moveTo(600, 470); x.lineTo(600, 760); x.moveTo(600, 420); x.lineTo(1160, 420); x.stroke();
        x.fillStyle = "#555"; x.font = "600 34px sans-serif"; x.fillText("SALA", 230, 420); x.fillText("RECÁMARA", 780, 250); x.fillText("COCINA", 800, 600);
        const bl = await new Promise((o) => cv.toBlob(o, "image/png"));
        const inp = document.getElementById("pl-archivo"), dt = new DataTransfer(); dt.items.add(new File([bl], "Planta depa.png", { type: "image/png" }));
        inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
      });
      for (let i = 0; i < 20; i++) { await n.waitForTimeout(500); if (await n.$("#pl-caja img")) break; }
      exige(await n.$("#pl-caja img"), "el plano no se subió");
      await n.waitForTimeout(800);
      const caja = await n.locator("#pl-svg").boundingBox(), en = (fx, fy) => [caja.x + caja.width * fx, caja.y + caja.height * fy];
      await n.click("#pl-tira [data-pl-esf] >> nth=0"); await n.waitForTimeout(500);
      await n.mouse.click(...en(0.27, 0.58)); await n.waitForTimeout(500);
      // El círculo del cono: jalarlo a la derecha del punto hace que el cono apunte a la derecha (90°)
      const g = await n.locator("[data-pl-giro]").boundingBox(), [px, py] = en(0.27, 0.58);
      await n.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await n.mouse.down();
      for (let k = 1; k <= 8; k++) await n.mouse.move(g.x + g.width / 2 + ((px + 120 - g.x - g.width / 2) * k) / 8, g.y + g.height / 2 + ((py - g.y - g.height / 2) * k) / 8);
      await n.mouse.up(); await n.waitForTimeout(400);
      await n.click("#pl-tira [data-pl-esf] >> nth=1"); await n.waitForTimeout(800);
      await n.mouse.click(...en(0.74, 0.3)); await n.waitForTimeout(800);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "plano-editor.png") });
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const pl = ((d.proyecto.planos || {}).lista || [])[0], [e1, e2] = d.escenas.map((e) => e.id);
      exige(pl && pl.archivo && pl.ancho === 1200 && pl.alto === 800, "el plano no se guardó: " + JSON.stringify(pl).slice(0, 120));
      exige(pl.pins[e1] && pl.pins[e2], "no se guardaron las 2 esferas en el plano: " + JSON.stringify(pl.pins));
      exige(Math.abs(pl.pins[e1].x - 0.27) < 0.02 && Math.abs(pl.pins[e1].y - 0.58) < 0.02, "el punto quedó en otro lugar: " + JSON.stringify(pl.pins[e1]));
      const yaw0 = ((d.escenas[0].vista || {}).yaw || 0) * 180 / Math.PI, giro = (((pl.pins[e1].giro + yaw0 - 90) % 360) + 540) % 360 - 180;
      exige(Math.abs(giro) < 8, "el cono no quedó apuntando a donde se jaló: giro " + pl.pins[e1].giro);
      // En la vista previa: plano chico, punto encendido y cono que gira con la vista
      const probar = async (t, raiz, nombre) => {
        await t.waitForSelector(raiz + " .mp:not([hidden]) .mp-pin.yo", { timeout: 15000 });
        const ang = () => t.$eval(raiz + " .mp-cono", (e) => +(e.getAttribute("transform").match(/rotate\(([-\d.]+)/) || [])[1]);
        const a0 = await ang(), b = await t.locator(raiz.replace("-ui", "-stage")).boundingBox();
        await t.mouse.move(b.x + b.width * 0.35, b.y + b.height * 0.5); await t.mouse.down();
        for (let k = 1; k <= 10; k++) await t.mouse.move(b.x + b.width * 0.35 + k * 30, b.y + b.height * 0.5);
        await t.mouse.up(); await t.waitForTimeout(900);
        const a1 = await ang();
        exige(Math.abs(a1 - a0) > 10, nombre + ": el cono no gira al mover la vista (" + a0 + " → " + a1 + ")");
        exige((await t.$eval(raiz + " [data-mp]", (e) => e.dataset.mp)) === e2, nombre + ": el otro punto no es la otra esfera");
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "plano-" + nombre + ".png") });
        await t.click(raiz + " [data-mp]"); await t.waitForTimeout(2500);
        exige((await t.$eval(raiz + " [data-mp]", (e) => e.dataset.mp)) === e1, nombre + ": tocar el punto no llevó a la otra esfera");
        if (process.env.CAPTURAS) await t.locator(raiz + " .mp-caja").screenshot({ path: path.join(process.env.CAPTURAS, "plano-" + nombre + "-zoom.png") });
        await t.click(raiz + " [data-mp-boton]"); await t.waitForTimeout(300);
        exige(!(await t.isVisible(raiz + " .mp-caja")), nombre + ": el botón no esconde el plano");
      };
      await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(3500);
      await probar(n, "#pv-ui", "previa");
      await n.keyboard.press("Escape"); await n.waitForTimeout(500);
      await n.click('#nav button:has-text("Publicar")'); await n.waitForTimeout(500); await n.click('#subtabs button:has-text("Web")'); await n.waitForTimeout(800); await n.click("#pub-publicar"); await n.waitForTimeout(3500);
      const t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(4500);
      await probar(t, "#pv-ui", "publicado");
      if (process.env.CAPTURAS) { const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"])), m = await ctx.newPage(); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); await m.goto(TOURS + "/" + id + "/"); await m.waitForTimeout(5000); await m.screenshot({ path: path.join(process.env.CAPTURAS, "plano-celular.png") }); await ctx.close(); }
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await t.context().close(); await n.context().close();
    });

    // Pedido de Amar (11 nov 2026), funciones para interiores, 2 de 5: una voz por espacio que suena al llegar a la esfera,
    // con subtítulo; la música baja mientras habla, la presentación espera y una pastilla la pausa o la repite.
    await paso("Narración por espacio: la voz de cada esfera suena al llegar, baja la música y se puede repetir (también publicado)", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Depa narrado"); await otraEsfera(n, "recamara", "#c9b", "#987");
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500); await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(500);
      await n.setInputFiles("#m-archivo", { name: "fondo.wav", mimeType: "audio/wav", buffer: wavPrueba(30) }); await n.waitForTimeout(3000);
      await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(400);
      await n.click('#subtabs button:has-text("Audios")'); await n.waitForTimeout(1600);
      exige(/narración/i.test(await n.textContent(".guia-tarjeta").catch(() => "")), "la primera vez no sale el mini tutorial de la narración"); if (process.env.CAPTURAS) { await n.waitForTimeout(1800); await n.screenshot({ path: path.join(process.env.CAPTURAS, "tutorial-narracion.png") }); } await pasarGuias(n);
      exige(await n.isVisible("#v-audios"), "Media → Audios no abre la narración (sigue «Próximo bloque»)");
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id), [e1, e2] = (await leer()).escenas.map((e) => e.id);
      await n.setInputFiles('[data-au-archivo="' + e1 + '"]', { name: "voz-sala.wav", mimeType: "audio/wav", buffer: wavPrueba(6) }); await n.waitForTimeout(2500);
      await n.fill('[data-au-texto="' + e1 + '"]', "Esta es la sala, con doble altura y luz todo el día."); await n.waitForTimeout(300);
      await n.setInputFiles('[data-au-archivo="' + e2 + '"]', { name: "voz-recamara.wav", mimeType: "audio/wav", buffer: wavPrueba(3) }); await n.waitForTimeout(2500);
      exige((await n.$$(".nr-fila.con")).length === 2, "no quedaron las 2 esferas con voz");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "narracion-editor.png") });
      const d = await leer(), n1 = d.escenas[0].narracion || {};
      exige(n1.archivo && /^archivos\/voz-/.test(n1.archivo) && Math.abs(n1.duracion - 6) < 0.3, "la voz no se guardó bien: " + JSON.stringify(n1).slice(0, 140));
      exige(/doble altura/.test(n1.texto || ""), "el subtítulo no se guardó");
      // En el tour: espera al primer toque (o suena sola), baja la música, sigue en la otra esfera y al volver se puede repetir
      const probar = async (t, nombre) => {
        await t.waitForSelector("#pv-ui .nr:not([hidden])", { timeout: 15000 });
        await t.waitForSelector("#pv-carga", { state: "hidden", timeout: 15000 }); await t.waitForTimeout(400);
        if (await t.$("#pv-ui .nr.espera")) await t.click("#pv-ui [data-voz]");
        await t.waitForSelector("#pv-ui .nr.sonando", { timeout: 5000 });
        exige(/doble altura/.test(await t.textContent("#pv-ui .nr-sub")), nombre + ": no sale el subtítulo");
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "narracion-" + nombre + ".png") });
        const vol = () => t.evaluate(() => (window.__medios || []).filter((m) => /musica-/.test(m.src)).map((m) => [m.paused, +m.volume.toFixed(2)])[0] || null);
        const v = await vol();
        exige(!v || v[0] || v[1] < 0.3, nombre + ": la música no bajó mientras habla: " + JSON.stringify(v));
        await t.waitForSelector("#pv-ui .nr.chica", { timeout: 9000 });
        const v2 = await vol();
        exige(!v || (v2 && v2[1] > 0.3), nombre + ": la música no regresó al terminar la voz: " + JSON.stringify(v2));
        await t.click('#pv-ui [data-sk="next"]');
        await t.waitForSelector('#pv-ui .nr.sonando[data-esfera="' + e2 + '"]', { timeout: 5000 }).catch(() => {});
        exige(await t.$('#pv-ui .nr.sonando[data-esfera="' + e2 + '"]'), nombre + ": en la otra esfera no suena su voz");
        await t.waitForSelector("#pv-ui .nr.chica", { timeout: 6000 });
        await t.click('#pv-ui [data-sk="prev"]'); await t.waitForTimeout(2500);
        exige(await t.$("#pv-ui .nr.chica"), nombre + ": al volver a la sala la voz se repitió sola (debe ser solo la primera vez)");
        await t.click("#pv-ui [data-voz]"); await t.waitForSelector("#pv-ui .nr.sonando", { timeout: 4000 });
        await t.click("#pv-ui [data-voz]"); await t.waitForSelector("#pv-ui .nr.pausa", { timeout: 4000 });
      };
      await n.addInitScript(() => { window.__medios = []; const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); return p.apply(this, arguments); }; });
      await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n);
      await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(3500);
      await probar(n, "previa");
      await n.keyboard.press("Escape"); await n.waitForTimeout(500);
      exige(!(await n.evaluate(() => (window.__medios || []).some((m) => !m.paused))), "al cerrar la vista previa la voz o la música siguieron sonando");
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const t = await pagina(null);
      await t.addInitScript(() => { window.__medios = []; const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); return p.apply(this, arguments); }; });
      await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(4500);
      await probar(t, "publicado");
      if (process.env.CAPTURAS) { const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"])), m = await ctx.newPage(); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); await m.goto(TOURS + "/" + id + "/"); await m.waitForTimeout(4500); await m.tap("#pv-ui [data-voz]").catch(() => {}); await m.waitForTimeout(600); await m.screenshot({ path: path.join(process.env.CAPTURAS, "narracion-celular.png") }); await ctx.close(); }
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await t.context().close(); await n.context().close();
    });

    // Pedido de Amar (11 nov 2026): «quitar lo de acabados, se ve repetitivo y confunde». La Ficha de acabados se quitó
    // por completo: ni el botón en Capas, ni la acción en los hotspots, ni en el Laboratorio.
    await paso("Ficha de acabados quitada: no sale en Capas, ni como acción de un hotspot, ni en el Laboratorio", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Sin acabados");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      exige(!(await n.$("#add-acab")), "sigue el botón «Acabado» en Capas");
      await n.click("#add-hs"); await n.waitForTimeout(800); await pasarGuias(n);
      const ops = await n.$$eval('#props [data-k="accion"] option', (o) => o.map((x) => x.value + " " + x.textContent));
      exige(ops.length > 2 && !ops.some((x) => /acabado/i.test(x)), "la acción «Ficha de acabados» sigue en los hotspots: " + ops.join(", "));
      const lab = await n.evaluate(() => fetch("api/admin/laboratorio").then((r) => r.json()));
      exige(!JSON.stringify(lab).includes("acabados"), "«Ficha de acabados» sigue en el Laboratorio");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    });

    // Pedido de Amar (11 nov 2026), funciones para interiores, 5 de 5: cotas en las paredes. Dos puntos en el piso dan el
    // largo del muro (o uno en el piso y otro arriba, la altura) con la altura de la cámara; o se escribe la medida del plano.
    await paso("Cotas en paredes: 2 puntos en el piso dan el largo, piso y arriba la altura; la medida escrita manda (también publicado)", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Recámara con cotas");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      exige(await n.isVisible("#add-cota"), "no sale el botón «Cota» en Agregar");
      const [cx, cy] = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      await n.click("#add-cota"); await n.waitForTimeout(500);
      exige(/cotas en las paredes/i.test(await n.textContent(".guia-tarjeta").catch(() => "")), "la primera vez no sale el mini tutorial de Cota"); 
      if (process.env.CAPTURAS) { await n.waitForTimeout(2200); await n.screenshot({ path: path.join(process.env.CAPTURAS, "tutorial-cota.png") }); }
      await pasarGuias(n);
      await n.mouse.click(cx - 220, cy + 210); await n.waitForTimeout(250); await n.mouse.click(cx + 220, cy + 210); await n.waitForTimeout(900);
      exige(/^Cota 1/.test(await n.textContent("#props-titulo")), "no se creó la cota");
      const etiqueta = () => n.$$eval(".cota-etq", (l) => l.filter((e) => e.getClientRects().length && getComputedStyle(e).display !== "none").map((e) => e.textContent));
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      await n.waitForTimeout(1200);
      let d = await leer(); const c1 = Object.values(d.capas).flat().find((c) => c.cota);
      const plano = ([y, p]) => [Math.sin(y) / Math.tan(p), Math.cos(y) / Math.tan(p)], [ga, gb] = c1.puntos.map(plano), largo = 1.5 * Math.hypot(ga[0] - gb[0], ga[1] - gb[1]);
      let e = await etiqueta();
      exige(e.length === 1 && e[0] === largo.toFixed(2) + " m", "la cota no calcula el largo del muro: " + JSON.stringify(e) + " (esperaba " + largo.toFixed(2) + " m)");
      // Con la cámara más alta todo mide más (proporcional)
      await n.fill("[data-cota-altura]", "2"); await n.press("[data-cota-altura]", "Tab"); await n.waitForTimeout(700);
      e = await etiqueta();
      exige(e[0] === ((largo * 2) / 1.5).toFixed(2) + " m", "la altura de la cámara no cambia la medida: " + JSON.stringify(e));
      // La medida del plano manda
      await n.fill('#props input[data-k="cota.medida"]', "4.20 m"); await n.waitForTimeout(600);
      e = await etiqueta();
      exige(e[0] === "4.20 m", "la medida escrita no sale en la cota: " + JSON.stringify(e));
      // Una altura: un punto en el piso y otro justo arriba
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      await n.click("#add-cota"); await n.waitForTimeout(300);
      await n.mouse.click(cx, cy + 180); await n.waitForTimeout(250); await n.mouse.click(cx, cy - 160); await n.waitForTimeout(900);
      e = await etiqueta();
      exige(e.length === 2 && e.every((x) => / m$/.test(x)), "la altura no se calcula: " + JSON.stringify(e));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "cotas-editor.png") });
      await n.keyboard.press("Escape"); await n.waitForTimeout(1200);
      d = await leer();
      exige(Object.values(d.capas).flat().filter((c) => c.cota).length === 2 && d.escenas[0].alturaCamara === 2, "las cotas o la altura de la cámara no se guardaron");
      const probar = async (t, nombre) => {
        await t.waitForSelector(".cota-etq", { timeout: 15000 }); await t.waitForTimeout(800);
        const l = await t.$$eval("#previa .cota-etq", (l) => l.filter((e) => getComputedStyle(e).display !== "none").map((e) => e.textContent));
        exige(l.length === 2 && l.includes("4.20 m"), nombre + ": las cotas no salen en el tour: " + JSON.stringify(l));
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "cotas-" + nombre + ".png") });
      };
      await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(3500);
      await probar(n, "previa");
      await n.keyboard.press("Escape"); await n.waitForTimeout(400);
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(4500);
      await probar(t, "publicado");
      if (process.env.CAPTURAS) { const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"])), m = await ctx.newPage(); await m.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); await m.goto(TOURS + "/" + id + "/"); await m.waitForTimeout(4500); await m.screenshot({ path: path.join(process.env.CAPTURAS, "cotas-celular.png") }); await ctx.close(); }
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await t.context().close(); await n.context().close();
    });

    // Pedido de Amar (11 nov 2026): «vendí algo y no estoy en mi compu: marcarlo como vendido desde el celular».
    // Cambia el borrador y el tour publicado al momento; el estudio abierto en la compu no lo regresa.
    await paso("Disponibilidad desde el celular: marcar un lote vendido cambia el tour publicado y la compu no lo regresa", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Mirador celular");
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const d = await leer(), esc = d.proyecto.escenaInicial || d.escenas[0].id, v = d.escenas.find((e) => e.id === esc).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.25;
      const lote = (num, dy) => ({ id: "lote-" + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, p], [y + dy, p], [y + dy, p + 0.08], [y - 0.1 + dy, p + 0.08]],
        relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 }, lote: { numero: num, manzana: "A", area: "160", precio: "450,000", lados: [], frente: 0, estado: "disponible" } });
      d.capas[esc] = (d.capas[esc] || []).concat([lote("1", 0), lote("2", 0.12), lote("3", 0.24)]);
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudieron poner los lotes");
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n); await cerrarGuia(n); // la compu queda abierta con el tour (lote 2 disponible)
      // En el celular
      const t = await pagina(DUENO, Object.assign({}, devices["iPhone 13"]));
      await t.waitForSelector("#mv-lotes:not([hidden])", { timeout: 15000 }); await t.waitForTimeout(1800);
      // El mini tutorial sale la primera vez; si en la revisión completa ya salió en otra prueba del celular (Panel de dueño), queda como visto
      const tutoAhora = /lotes desde el celular/i.test(await t.textContent(".guia-tarjeta").catch(() => ""));
      exige(tutoAhora || ((await t.evaluate(() => fetch("api/yo").then((r) => r.json()))).guias || []).includes("nuevo-lotes-movil"), "la primera vez no sale el mini tutorial de la disponibilidad");
      if (process.env.CAPTURAS) { await t.waitForTimeout(1500); await t.screenshot({ path: path.join(process.env.CAPTURAS, "celular-tutorial.png") }); }
      await pasarGuias(t);
      await t.selectOption("#lm-tour", id); await t.waitForSelector('#lm-lista .lm-lote', { timeout: 10000 });
      exige((await t.$$("#lm-lista .lm-lote")).length === 3, "no salen los 3 lotes del tour");
      await t.fill("#lm-buscar", "2"); await t.waitForTimeout(300);
      exige((await t.$$("#lm-lista .lm-lote")).length === 1, "el buscador no filtra por número");
      if (process.env.CAPTURAS) { await t.fill("#lm-buscar", ""); await t.waitForTimeout(200); await t.screenshot({ path: path.join(process.env.CAPTURAS, "celular-lotes.png") }); await t.fill("#lm-buscar", "2"); await t.waitForTimeout(200); }
      await t.click("#lm-lista .lm-lote"); await t.waitForSelector(".lm-hoja");
      if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "celular-hoja.png") });
      await t.click('.lm-hoja [data-lm-estado="vendido"]'); await t.waitForTimeout(1500);
      exige(/Vendido/.test(await t.textContent("#lm-lista .lm-lote")), "en el celular el lote no quedó Vendido");
      exige(/Ya se ve en tu tour/.test(await t.textContent("#toast").catch(() => "")), "no avisó que ya se ve en el tour");
      const estadoDe = (dd, num) => Object.values(dd.capas).flat().find((c) => c && c.lote && c.lote.numero === num).lote.estado;
      const pub = await (await fetch(TOURS + "/" + id + "/proyecto.json")).json();
      exige(estadoDe(pub, "2") === "vendido" && estadoDe(pub, "1") === "disponible", "el tour publicado no cambió al momento");
      exige(estadoDe(await leer(), "2") === "vendido", "el borrador no cambió");
      // La compu (abierta desde antes) guarda otra cosa: no debe regresar el lote 2 a disponible, y se entera
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500);
      await n.fill("#p-desc", "Cambio hecho en la compu"); await n.waitForTimeout(3000);
      exige(estadoDe(await leer(), "2") === "vendido", "la compu regresó el lote a disponible al guardar");
      exige(/Desde el celular/.test(await n.textContent("#toast").catch(() => "")), "la compu no avisó del cambio hecho en el celular");
      exige((await leer()).proyecto.descripcion === "Cambio hecho en la compu", "el cambio de la compu no se guardó");
      exige(!t.errs.length && !n.errs.length, "errores: " + t.errs.concat(n.errs).join(" | ").slice(0, 200));
      await t.context().close();
      // Pedido de Amar: solo para la licencia Desarrollos. Aunque esté prendida para «Pro y Desarrollos», Pro no la ve ni puede usarla
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, b) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      exige((await api(n, "api/admin/laboratorio/lotes-movil", J("PUT", { modo: "pago", probadores: [] }))).s === 200, "no se pudo prender para los de pago");
      const correo = "pro-cel-" + Date.now() + "@prueba.mx", c0 = await pagina(correo); await nuevoTour(c0, "Pro celular"); const suyo = await idTour(c0); await c0.context().close();
      const cta = ((await api(n, "api/admin/cuentas")).d.cuentas || []).find((x) => x.email === correo);
      let m = null; // un solo celular (la cuenta tiene tope de dispositivos): se cambia el plan y se recarga
      const cel = async (plan) => {
        exige((await api(n, "api/admin/cuentas/" + cta.uid, J("PUT", { plan }))).s === 200, "no se pudo poner en " + plan);
        if (!m) m = await pagina(correo, Object.assign({}, devices["iPhone 13"])); else await m.reload();
        await m.waitForTimeout(3000);
        return { tarjeta: await m.isVisible("#mv-lotes"), patch: (await api(m, "api/tours/" + suyo + "/estados", J("PATCH", { cambios: [{ mz: "A", num: "1", estado: "apartado" }] }))).s };
      };
      const pro = await cel("pro");
      exige(!pro.tarjeta && pro.patch === 403, "una cuenta Pro puede cambiar la disponibilidad desde el celular: " + JSON.stringify(pro));
      const des = await cel("desarrollos");
      exige(des.tarjeta && des.patch !== 403, "una cuenta Desarrollos no puede usar la Disponibilidad en el celular: " + JSON.stringify(des));
      await api(n, "api/admin/laboratorio/lotes-movil", J("PUT", { modo: "yo", probadores: [] }));
      await m.context().close(); await n.context().close();
    });

    // Pedido de Amar (21 nov 2026): «a un tour de terrenos con lotes, poder mandarle algo a mi cliente para que el cliente
    // literalmente pueda tener una herramienta donde él solito modifique su disponibilidad».
    await paso("Link de disponibilidad para el cliente: sin cuenta cambia el estado de los lotes (el tour publicado al momento), el dueño ve qué cambió y lo quita; sin Desarrollos va con marca de agua", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Lotes del cliente");
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const d = await leer(), esc = d.proyecto.escenaInicial || d.escenas[0].id, v = d.escenas.find((e) => e.id === esc).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.25;
      const lote = (num, mz, dy) => ({ id: "lote-" + mz + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, p], [y + dy, p], [y + dy, p + 0.08], [y - 0.1 + dy, p + 0.08]],
        relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 }, lote: { numero: num, manzana: mz, area: "160", precio: "450,000", lados: [], frente: 0, estado: "disponible" } });
      d.capas[esc] = (d.capas[esc] || []).concat([lote("1", "A", 0), lote("2", "A", 0.12), lote("1", "B", 0.24)]);
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudieron poner los lotes");
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n); await cerrarGuia(n);
      // Publicar → «Link para tu cliente», con su mini tutorial la primera vez
      await n.click('#nav button:has-text("Publicar")'); await n.waitForSelector("#cli-crear", { timeout: 10000 }); await n.waitForTimeout(1500);
      exige(/link de disponibilidad para tu cliente/i.test(await n.textContent(".guia-tarjeta").catch(() => "")) || ((await n.evaluate(() => fetch("api/yo").then((r) => r.json()))).guias || []).includes("nuevo-link-cliente"), "la primera vez no sale el mini tutorial del link para el cliente");
      if (process.env.CAPTURAS) { await n.waitForTimeout(1500); await n.screenshot({ path: path.join(process.env.CAPTURAS, "cliente-tutorial.png") }); }
      await pasarGuias(n);
      await n.click("#cli-crear"); await n.waitForSelector("#cli-link", { timeout: 8000 });
      const link = (await n.textContent("#cli-link")).trim(), token = link.split("/").pop();
      exige(/^http:\/\/localhost:8787\/disponibilidad\/[A-Za-z0-9_-]{32}$/.test(link), "el link para el cliente no tiene la forma esperada: " + link);
      exige(decodeURIComponent(await n.getAttribute("#cli-wa", "href")).includes(link), "«Mandar por WhatsApp» no lleva el link");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "cliente-estudio.png") });
      // El cliente: en su celular, sin cuenta
      const c = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      await c.goto(link); await c.waitForSelector(".lote", { timeout: 10000 });
      exige((await c.$$(".lote")).length === 3 && /Lotes del cliente/.test(await c.textContent("h1")), "el cliente no ve los 3 lotes de su tour");
      exige((await c.getAttribute(".ver-tour", "href")) === TOURS + "/" + id + "/", "no trae el botón para ver el tour publicado");
      exige(!/\bgratis\b/i.test(await c.textContent("body")), "la página del cliente dice «gratis»");
      exige(!(await c.$(".agua")), "con Desarrollos la página del cliente salió con marca de agua");
      if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "cliente-lista.png") });
      await c.click('#mzs [data-mz="B"]'); await c.waitForTimeout(200);
      exige((await c.$$(".lote")).length === 1, "el filtro por manzana no funciona");
      await c.click('#mzs [data-mz=""]'); await c.fill("#buscar", "2"); await c.waitForTimeout(250);
      exige((await c.$$(".lote")).length === 1, "el buscador no filtra por número");
      await c.click(".lote"); await c.waitForSelector(".hoja");
      if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "cliente-hoja.png") });
      await c.click('.hoja [data-estado="vendido"]'); await c.waitForTimeout(1500);
      exige(/Vendido/.test(await c.textContent(".lote")), "en la página del cliente el lote no quedó Vendido");
      exige(/Ya se ve en el tour/.test(await c.textContent("#aviso")), "no le avisó al cliente que ya se ve en el tour");
      const estadoDe = (dd, num, mz) => Object.values(dd.capas).flat().find((x) => x && x.lote && x.lote.numero === num && x.lote.manzana === mz).lote.estado;
      const pub = await (await fetch(TOURS + "/" + id + "/proyecto.json")).json();
      exige(estadoDe(pub, "2", "A") === "vendido" && estadoDe(pub, "1", "A") === "disponible" && estadoDe(pub, "1", "B") === "disponible", "el tour publicado no cambió al momento (o cambió otro lote)");
      exige(estadoDe(await leer(), "2", "A") === "vendido", "el borrador no cambió");
      // Con el link no se puede nada más: ni la API del estudio, ni desde otra página, ni un estado que no existe
      exige((await c.evaluate((id) => fetch("/api/tours/" + id).then((r) => r.status), id)) === 401, "con el link se puede leer la API del estudio");
      const ajena = await fetch(ESTUDIO + "/disponibilidad/" + token + "/estados", { method: "POST", headers: { "content-type": "application/json", origin: "https://otro.sitio" }, body: JSON.stringify({ cambios: [{ mz: "A", num: "1", estado: "vendido" }] }) });
      exige(ajena.status === 403, "aceptó un cambio desde otra página: " + ajena.status);
      const raro = await c.evaluate((t) => fetch("/disponibilidad/" + t + "/estados", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cambios: [{ mz: "A", num: "1", estado: "<b>robado</b>" }] }) }).then((r) => r.json()), token);
      exige(raro.cambiados === 0 && estadoDe(await leer(), "1", "A") === "disponible", "aceptó un estado que no existe");
      // El estudio abierto en la compu guarda otra cosa: no regresa el lote y avisa que fue el cliente
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500);
      await n.fill("#p-desc", "Cambio en la compu con el link del cliente"); await n.waitForTimeout(3000);
      exige(estadoDe(await leer(), "2", "A") === "vendido", "la compu regresó el lote del cliente a disponible");
      exige(/Tu cliente cambió/.test(await n.textContent("#toast").catch(() => "")), "la compu no avisó que el cliente cambió un lote");
      // El dueño ve qué cambió su cliente
      await n.click('#nav button:has-text("Publicar")'); await n.waitForSelector("#cli-cambios", { timeout: 10000 });
      exige(/Lote 2 \(Manzana A\) → Vendido/.test(await n.textContent("#cli-cambios")), "el dueño no ve lo que cambió su cliente: " + (await n.textContent("#cli-cambios")).slice(0, 120));
      // «Probar ahora» de la actualización (destino «publicar/cliente»): lleva a Publicar con su mini tutorial, aunque ya se haya visto
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(400);
      await n.evaluate(() => { const b = document.createElement("button"); b.dataset.novIr = "publicar/cliente"; document.getElementById("dlg-nov").appendChild(b); b.click(); b.remove(); });
      await n.waitForSelector(".guia-tarjeta", { timeout: 8000 });
      exige(/link de disponibilidad/i.test(await n.textContent(".guia-tarjeta")) && /Crea el link/.test(await n.textContent(".guia-tarjeta")) && await n.isVisible("#cli-cambios"), "«Probar ahora» de la actualización no llevó a Publicar con su mini tutorial");
      await pasarGuias(n);
      // Quitar el link: deja de funcionar al momento
      // (las páginas de prueba aceptan solas el «¿Quitar el link?»)
      await n.click("#cli-quitar"); await n.waitForSelector("#cli-crear", { timeout: 8000 });
      await c.reload(); await c.waitForSelector(".cerrado", { timeout: 8000 });
      if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "cliente-quitado.png") });
      const viejo = await fetch(ESTUDIO + "/disponibilidad/" + token + "/datos");
      exige(viejo.status === 404, "el link quitado todavía funciona: " + viejo.status);
      exige((await fetch(ESTUDIO + "/disponibilidad/x" + token.slice(1) + "/datos")).status === 404, "un link inventado responde");
      exige(!c.errs.length && !n.errs.length, "errores: " + c.errs.concat(n.errs).join(" | ").slice(0, 200));
      await c.context().close();
      // Pedido de Amar: es de Desarrollos, pero todos lo pueden usar; sin Desarrollos la página del cliente lleva marca de agua
      const J = (m, b) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      exige((await n.evaluate((o) => fetch("api/admin/laboratorio/link-cliente", o).then((r) => r.status), J("PUT", { modo: "todos", probadores: [] }))) === 200, "no se pudo prender para todos");
      const correo = "cliente-prueba-" + Date.now() + "@prueba.mx", g = await pagina(correo); await nuevoTour(g, "Sin licencia"); const suyo = await idTour(g);
      // En un tour sin lotes la caja sale igual (con su mini tutorial) y explica que el link es para tours con lotes
      await g.click('#nav button:has-text("Publicar")'); await g.waitForSelector("#pub-cliente", { timeout: 10000 }); await g.waitForTimeout(600);
      exige(/Funciona en tours con lotes/.test(await g.textContent("#pub-cliente")) && !(await g.$("#cli-crear")), "en un tour sin lotes la caja del link no explica que es para tours con lotes");
      await g.waitForSelector(".guia-tarjeta", { timeout: 6000 }).catch(() => {});
      exige(/link de disponibilidad/i.test(await g.textContent(".guia-tarjeta").catch(() => "")), "en un tour sin lotes no salió el mini tutorial del link");
      await pasarGuias(g);
      // «Probar ahora» sin ningún tour abierto (Mis Tours): el mini tutorial sale al centro y luego dice dónde está
      const h = await pagina("cliente-nov-" + Date.now() + "@prueba.mx"); await h.waitForTimeout(1500); await cerrarAnuncio(h); await cerrarGuia(h);
      await h.evaluate(() => { const b = document.createElement("button"); b.dataset.novIr = "publicar/cliente"; document.getElementById("dlg-nov").appendChild(b); b.click(); b.remove(); });
      await h.waitForSelector(".guia-tarjeta", { timeout: 6000 });
      exige(/En Publicar de un tour con lotes/.test(await h.textContent(".guia-tarjeta")), "sin tour abierto, «Probar ahora» no mostró el mini tutorial del link");
      if (process.env.CAPTURAS) { await h.waitForTimeout(1800); await h.screenshot({ path: path.join(process.env.CAPTURAS, "cliente-probar-sin-tour.png") }); }
      await pasarGuias(h); await h.waitForTimeout(300);
      exige(/Abre un tour con lotes/.test(await h.textContent("#toast").catch(() => "")), "después del mini tutorial no dice dónde encontrar el link");
      exige(!h.errs.length, "errores: " + h.errs.join(" | ").slice(0, 160));
      await h.context().close();
      const dg = await g.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), suyo), eg = dg.proyecto.escenaInicial || dg.escenas[0].id;
      dg.capas[eg] = (dg.capas[eg] || []).concat([lote("7", "C", 0)]);
      exige((await g.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [suyo, dg])) === 200, "no se pudo poner el lote en la cuenta de prueba");
      await g.reload(); await g.waitForTimeout(3000); await cerrarAnuncio(g); await cerrarGuia(g);
      const cg = await g.evaluate((id) => fetch("api/tours/" + id + "/cliente", { method: "POST" }).then(async (r) => ({ s: r.status, d: await r.json() })), suyo);
      exige(cg.s === 201 && cg.d.marca === true && /\/disponibilidad\//.test(cg.d.link), "la cuenta de prueba no puede crear su link (con marca): " + JSON.stringify(cg).slice(0, 160));
      await g.click('#nav button:has-text("Publicar")'); await g.waitForSelector("#cli-marca", { timeout: 10000 }); await pasarGuias(g);
      exige(/marca de agua/.test(await g.textContent("#cli-marca")) && await g.$('#cli-marca [data-comprar="desarrollos"]'), "en el estudio no avisa que el link lleva marca de agua sin Desarrollos");
      const cp = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      await cp.goto(cg.d.link); await cp.waitForSelector(".lote", { timeout: 10000 });
      exige(await cp.$(".agua") && /Creado por Mozari/.test(await cp.textContent(".pie")), "sin Desarrollos la página del cliente no lleva la marca de agua");
      if (process.env.CAPTURAS) await cp.screenshot({ path: path.join(process.env.CAPTURAS, "cliente-con-marca.png") });
      await cp.click(".lote"); await cp.waitForSelector(".hoja"); await cp.click('.hoja [data-estado="apartado"]'); await cp.waitForTimeout(1200);
      exige(/Apartado/.test(await cp.textContent(".lote")), "con marca de agua no se pudo cambiar el lote");
      exige(!cp.errs.length && !g.errs.length, "errores: " + cp.errs.concat(g.errs).join(" | ").slice(0, 200));
      await n.evaluate((o) => fetch("api/admin/laboratorio/link-cliente", o), J("PUT", { modo: "yo", probadores: [] }));
      // Apagado en el Laboratorio: el link queda en pausa
      const pausa = await fetch(cg.d.link + "/datos");
      exige(pausa.status === 403, "con la función apagada el link sigue funcionando: " + pausa.status);
      await cp.context().close(); await g.context().close(); await n.context().close();
    });

    // Pedido de Amar (10 nov 2026): «en edificios, al hacer zoom se borran los textos; que exista la opción de planchar
    // los departamentos para que no se muevan». Rótulo «Planchado en la fachada» y en la foto 360 van en la fachada.
    await paso("Edificio: los nombres de los departamentos no se borran con el zoom, se planchan en la fachada y salen en la foto 360", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Edificio planchado");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      await n.click("#add-edificio"); await n.waitForTimeout(400); await pasarGuias(n);
      for (const [x, y] of [[905, 470], [620, 285], [900, 278], [615, 480]]) { await n.mouse.click(x, y); await n.waitForTimeout(180); }
      await n.waitForTimeout(900); await cerrarGuia(n);
      exige(/^Edificio/.test(await n.textContent("#props-titulo")), "no se creó el edificio");
      const deFrente = () => n.$$eval("#ed-stage svg text.lt-nom", (l) => l.filter((e) => e.getClientRects().length).length);
      const planchados = () => n.$$eval("#ed-stage .lt-planos .lt-p.nom", (l) => l.filter((e) => { const s = getComputedStyle(e); return s.display !== "none" && s.visibility !== "hidden" && e.getClientRects().length; }).length);
      const zoom = async (b, k) => { for (let i = 0; i < k; i++) { await n.click(b); await n.waitForTimeout(100); } await n.waitForTimeout(700); };
      await zoom("#ed-menos", 10);
      exige((await deFrente()) === 32, "al alejar se borraron nombres de departamentos (de frente): " + (await deFrente()));
      await zoom("#ed-mas", 6);
      exige((await deFrente()) >= 20, "al acercar se borraron nombres de departamentos (de frente): " + (await deFrente()));
      await zoom("#ed-menos", 6);
      // «Planchado en la fachada» para todo el edificio
      exige(await n.$('#props select[data-k="_lotes.lote.rotulo"] option[value="fachada"]'), "el edificio no ofrece «Planchado en la fachada»");
      await n.selectOption('#props select[data-k="_lotes.lote.rotulo"]', "fachada"); await n.waitForTimeout(900);
      exige((await planchados()) === 32, "los departamentos no salen planchados en la fachada: " + (await planchados()));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "edificio-planchado.png") });
      await zoom("#ed-menos", 10);
      exige((await planchados()) === 32, "al alejar se borraron departamentos planchados: " + (await planchados()));
      await zoom("#ed-mas", 6);
      exige((await planchados()) >= 20, "al acercar se borraron departamentos planchados: " + (await planchados()));
      await zoom("#ed-menos", 6);
      // Foto 360: los nombres van en la fachada (blanco dentro de cada departamento)
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id), deps = Object.values(d.capas).flat().filter((c) => c.lote && c.deManzana);
      const [descarga] = await Promise.all([n.waitForEvent("download", { timeout: 180000 }), n.click("#foto360-boton")]);
      if (process.env.CAPTURAS) fs.copyFileSync(await descarga.path(), path.join(process.env.CAPTURAS, "edificio-360.jpg"));
      const b64 = fs.readFileSync(await descarga.path()).toString("base64");
      const r = await n.evaluate(async ([b64, cs]) => {
        const bl = await (await fetch("data:image/jpeg;base64," + b64)).blob(), bm = await createImageBitmap(bl), cv = document.createElement("canvas");
        cv.width = bm.width; cv.height = bm.height; const x = cv.getContext("2d"); x.drawImage(bm, 0, 0);
        const W = cv.width, H = cv.height, px = ([yaw, pitch]) => [Math.floor((((yaw / (2 * Math.PI) + 0.5) % 1) + 1) % 1 * W), Math.floor((pitch / Math.PI + 0.5) * H)];
        return cs.map((p) => { const [X, Y] = px(p), dd = x.getImageData(X - 14, Y - 6, 28, 12).data; let k = 0; for (let i = 0; i < dd.length; i += 4) if (dd[i] > 225 && dd[i + 1] > 225 && dd[i + 2] > 225) k++; return k; });
      }, [b64, deps.map((c) => [c.puntos.reduce((s, p) => s + p[0], 0) / 4, c.puntos.reduce((s, p) => s + p[1], 0) / 4])]);
      exige(r.filter((k) => k > 6).length >= 28, "los nombres de los departamentos no salieron en la foto 360: " + r.filter((k) => k > 6).length + " de 32");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    });

    // Pedido de Amar (10 nov 2026): «que se puedan exportar todos los hotspots tal cual y que no se rompan los textos».
    // La foto 360 ya no vuelve a dibujar a mano: le toma una foto a cada cosa como se ve en el editor y la pega.
    await paso("Foto 360: los hotspots salen tal cual (ícono y nombre) y los rótulos de lotes con su letra", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Hotspots en la foto");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      // Dos hotspots arriba del horizonte, uno con estilo «Información», y un texto con fondo
      await n.click("#add-hs"); await n.waitForTimeout(800); await pasarGuias(n);
      const B = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      const hs1 = await n.$("#lista li[aria-selected=true]");
      await n.click('#props .hs-estilo >> nth=3'); await n.waitForTimeout(500);
      await n.keyboard.press("Escape");
      // Otro con ícono animado (la cocina), un poco a la derecha
      await n.mouse.move(B[0] + 200, B[1] - 150); await n.mouse.down(); for (let k = 1; k <= 6; k++) await n.mouse.move(B[0] + 200 - k * 40, B[1] - 150); await n.mouse.up(); await n.waitForTimeout(400);
      await n.click("#add-hs"); await n.waitForTimeout(800); await pasarGuias(n);
      await n.click('.anim-op[data-v="cocina"]'); await n.waitForTimeout(600);
      await n.keyboard.press("Escape");
      await n.click("#add-txt"); await n.waitForTimeout(700); await pasarGuias(n);
      await n.fill('#props [data-k="texto"]', "Club de playa").catch(() => {}); await n.waitForTimeout(400);
      await n.keyboard.press("Escape"); await n.waitForTimeout(800);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "foto-editor.png") });
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id), cs = Object.values(d.capas).flat();
      const hs = cs.filter((c) => c.tipo === "hotspot"), txt = cs.find((c) => c.tipo === "texto"), lt = cs.filter((c) => c.lote);
      exige(hs.length === 2 && hs.some((c) => c.animado) && txt && lt.length === 10, "no se crearon los hotspots, el texto y los lotes: " + hs.length);
      const [descarga] = await Promise.all([n.waitForEvent("download", { timeout: 180000 }), n.click("#foto360-boton")]);
      if (process.env.CAPTURAS) fs.copyFileSync(await descarga.path(), path.join(process.env.CAPTURAS, "hotspots-360.jpg"));
      const b64 = fs.readFileSync(await descarga.path()).toString("base64");
      // El rótulo va al centro del lote en el suelo (no en la foto): centroide en el piso y de regreso a la esfera
      const centro = (c) => {
        const G = c.puntos.map(([y, p]) => [Math.sin(y) / Math.tan(p), Math.cos(y) / Math.tan(p)]);
        let A2 = 0, cx = 0, cz = 0; G.forEach((p, i) => { const q = G[(i + 1) % G.length], k = p[0] * q[1] - q[0] * p[1]; A2 += k; cx += (p[0] + q[0]) * k; cz += (p[1] + q[1]) * k; });
        const C = [cx / (3 * A2), cz / (3 * A2)]; return [Math.atan2(C[0], C[1]), Math.atan2(1, Math.hypot(C[0], C[1]))];
      };
      const r = await n.evaluate(async ([b64, puntos]) => {
        const bl = await (await fetch("data:image/jpeg;base64," + b64)).blob(), bm = await createImageBitmap(bl), cv = document.createElement("canvas");
        cv.width = bm.width; cv.height = bm.height; const x = cv.getContext("2d"); x.drawImage(bm, 0, 0);
        const W = cv.width, H = cv.height, px = ([yaw, pitch]) => [Math.floor((((yaw / (2 * Math.PI) + 0.5) % 1) + 1) % 1 * W), Math.floor((pitch / Math.PI + 0.5) * H)];
        const cuenta = (pt, rr, f, dy = 0) => { const [X, Y] = px(pt), d = x.getImageData(Math.max(0, X - rr), Math.max(0, Y + dy - rr), 2 * rr, 2 * rr).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) k++; return k; };
        const lima = (r, g, b) => r > 170 && g > 215 && b < 120, blanco = (r, g, b) => r > 220 && g > 220 && b > 220, oscuro = (r, g, b) => r < 60 && g < 60 && b < 60;
        const colorido = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) > 60 && !(g > r && g > b && r < 140);
        return { hs: puntos.hs.map((p) => cuenta(p, 40, (r, g, b) => lima(r, g, b) || oscuro(r, g, b) || colorido(r, g, b))), nombre: puntos.hs.map((p) => cuenta(p, 60, blanco, 80)), lotes: puntos.lt.map((p) => cuenta(p, 24, blanco)), W };
      }, [b64, { hs: hs.map((c) => [c.yaw, c.pitch]), lt: lt.map(centro) }]);
      if (process.env.CAPTURAS) console.log("    hotspots:", JSON.stringify(r));
      exige(r.hs.every((k) => k > 200), "un hotspot no salió en la foto 360: " + r.hs.join(", "));
      exige(r.nombre.every((k) => k > 20), "el nombre del hotspot no salió debajo de él: " + r.nombre.join(", "));
      exige(r.lotes.filter((k) => k > 15).length >= 8, "faltan rótulos de lotes en la foto 360: " + r.lotes.join(", "));
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    });

    // Pedido de Amar (nov 2026): los lados de la manzana (de la calle de enfrente a la de atrás) aceptan puntos, para terrenos con relieve
    await paso("Los lados de la manzana aceptan puntos en medio y los lotes los siguen", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Lados con relieve");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(800);
      const o = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x, b.y]; });
      const mas = (await n.$$eval("circle.mz-mas", (l) => l.map((e) => [+e.getAttribute("cx"), +e.getAttribute("cy")]))).map(([x, y]) => [x + o[0], y + o[1]]);
      const izq = mas.sort((a, b) => Math.hypot(a[0] - 490, a[1] - 730) - Math.hypot(b[0] - 490, b[1] - 730))[0];
      exige(izq && Math.hypot(izq[0] - 490, izq[1] - 730) < 60, "no hay «+» en el lado de la manzana");
      await n.mouse.move(izq[0], izq[1]); await n.mouse.down(); for (let k = 1; k <= 8; k++) await n.mouse.move(izq[0] - k * 8, izq[1]); await n.mouse.up();
      await n.waitForTimeout(3000);
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const todo = Object.values(d.capas).flat(), m = todo.find((c) => c.manzana), l1 = todo.find((c) => c.deManzana === m.id && c.iManzana === 0);
      exige(m.manzana.lados && (m.manzana.lados.a || []).length === 1, "el punto del lado no se guardó");
      exige(l1 && l1.puntos.some((p) => Math.abs(p[0] - m.manzana.lados.a[0][0]) < 1e-4 && Math.abs(p[1] - m.manzana.lados.a[0][1]) < 1e-4), "el lote de la orilla no sigue el punto del lado");
      // Manzana doble: la línea del centro se mueve punto por punto
      await n.check('[data-k="_mzDoble"]').catch(async () => { await n.click("text=Doble: lotes por los dos lados"); }); await n.waitForTimeout(1200);
      const cen = (await n.$$eval("circle.mz-asa.centro", (l) => l.map((e) => [+e.getAttribute("cx"), +e.getAttribute("cy")]))).map(([x, y]) => [x + o[0], y + o[1]]).sort((p, q) => q[0] - p[0]);
      exige(cen.length >= 3, "la manzana doble no muestra los puntos de la línea del centro");
      await n.mouse.move(cen[1][0], cen[1][1]); await n.mouse.down(); for (let k = 1; k <= 8; k++) await n.mouse.move(cen[1][0], cen[1][1] - k * 3); await n.mouse.up();
      await n.waitForTimeout(3000);
      const d2 = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id), m2 = Object.values(d2.capas).flat().find((c) => c.manzana);
      exige(Array.isArray(m2.manzana.centro) && m2.manzana.centro.some((v) => v && Math.abs(v - 0.5) > 0.05), "el punto de la línea del centro no se movió");
      // Laboratorio · plano de referencia: se sube un PDF y se ve en la ventanita (las librerías salen de /lib)
      const hoja = await navegador.newPage(); await hoja.setContent('<svg width="600" height="400" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="400" fill="#fff"/><rect x="40" y="40" width="520" height="320" fill="#dfe" stroke="#000"/><text x="300" y="210" font-size="40" text-anchor="middle">MASTERPLAN</text></svg>');
      const pdf = await hoja.pdf({ width: "600px", height: "400px", printBackground: true }); await hoja.close();
      await n.keyboard.press("Escape"); await n.click("#ref-boton"); await n.waitForTimeout(400);
      exige(await n.isVisible("#ref-panel"), "no abre la ventanita del plano de referencia");
      await n.setInputFiles("#ref-archivo2", { name: "masterplan.pdf", mimeType: "application/pdf", buffer: pdf });
      let ancho = 0; for (let i = 0; i < 25 && !ancho; i++) { await n.waitForTimeout(600); ancho = await n.$eval("#ref-img", (e) => (e.hidden ? 0 : e.naturalWidth)); }
      exige(ancho > 500, "el PDF del plano de referencia no se pudo ver");
      await n.waitForTimeout(2500);
      const d3 = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      exige(d3.proyecto.referencia && /^privado\//.test(d3.proyecto.referencia.img), "el plano de referencia no se guardó en privado/");
      // Girar, dibujar con la pluma y mover la ventana
      await n.click("#ref-der"); await n.click("#ref-der"); await n.click("#ref-pluma"); await n.waitForTimeout(200);
      const vv = await n.$eval("#ref-vista", (e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      await n.mouse.move(vv[0] + vv[2] * 0.3, vv[1] + vv[3] * 0.4); await n.mouse.down(); for (let k = 1; k <= 12; k++) await n.mouse.move(vv[0] + vv[2] * (0.3 + k * 0.03), vv[1] + vv[3] * 0.5); await n.mouse.up();
      const hb = await n.$eval("#ref-panel header b", (e) => { const b = e.getBoundingClientRect(); return [b.x + 10, b.y + b.height / 2]; });
      await n.mouse.move(hb[0], hb[1]); await n.mouse.down(); for (let k = 1; k <= 6; k++) await n.mouse.move(hb[0] + k * 30, hb[1] + k * 20); await n.mouse.up();
      exige(parseFloat(await n.$eval("#ref-panel", (e) => e.style.left)) > 100, "la ventana del plano no se mueve");
      await n.waitForTimeout(2500);
      const d4 = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id), rf = d4.proyecto.referencia;
      exige(rf.giro === 30 && (rf.trazos || []).length === 1 && rf.trazos[0].p.length > 5, "no se guardó el giro o el dibujo del plano (" + JSON.stringify({ giro: rf.giro, trazos: (rf.trazos || []).length }) + ")");
      // Reporte de Amar: al volver a abrir el tour, la manzana debe mostrar todas sus asas desde el primer clic
      await n.reload(); await n.waitForTimeout(3500); await cerrarGuia(n);
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(600); await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(800);
      exige((await n.$$("circle.mz-asa")).length > 5 && (await n.$$("circle.mz-mas")).length > 2, "al reabrir el tour, la manzana solo muestra sus esquinas");
      // Un lote sin número ni manzana (reserva ecológica) no lleva rótulo ni abre ficha
      await n.keyboard.press("Escape"); await n.click("#add-lote"); await n.waitForTimeout(300); await pasarGuias(n);
      for (const [x, y] of [[560, 330], [700, 330], [700, 420], [560, 420]]) { await n.mouse.click(x, y); await n.waitForTimeout(120); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(800);
      for (const k of ["lote.numero", "lote.manzana"]) { await n.fill('[data-k="' + k + '"]', ""); await n.press('[data-k="' + k + '"]', "Tab"); }
      await n.waitForTimeout(800);
      exige(!/sin número/.test(await n.$eval("#ed-stage", (e) => e.innerText + " " + [...e.querySelectorAll("text")].map((t) => t.textContent).join(" "))), "el área sin número muestra «Lote sin número» en la esfera");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // Pedido de Amar (nov 2026): misma letra en toda la lotificación; un lote grande no agranda su texto (salvo a mano)
    await paso("Rótulos parejos: un lote grande no agranda su texto, solo si se le sube a mano", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Rotulos parejos");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      const [cx, cy] = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      await n.waitForTimeout(800);
      await dibujarManzana(n, [[cx - 320, cy - 170], [cx - 160, cy - 180], [cx, cy - 170]], [[cx - 320, cy + 60], [cx, cy + 60]]);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(500);
      for (let i = 0; i < 5; i++) { await n.click('[data-mz-n="-1"]'); await n.waitForTimeout(200); }
      await n.keyboard.press("Escape"); await n.click("#add-lote"); await n.waitForTimeout(300); await pasarGuias(n);
      for (const [x, y] of [[cx + 50, cy - 170], [cx + 330, cy - 170], [cx + 330, cy + 140], [cx + 50, cy + 140]]) { await n.mouse.click(x, y); await n.waitForTimeout(120); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(800);
      await n.fill('[data-k="lote.numero"]', "99"); await n.press('[data-k="lote.numero"]', "Tab");
      await n.fill('[data-k="lote.manzana"]', "1"); await n.press('[data-k="lote.manzana"]', "Tab"); await n.waitForTimeout(1200);
      const altos = () => n.evaluate(() => Object.fromEntries([...document.querySelectorAll(".lt-p.nom")].filter((e) => e.style.display !== "none" && e.style.visibility !== "hidden").map((e) => [e.firstChild.textContent, e.getBoundingClientRect().height])));
      let h = await altos();
      const chicos = Object.entries(h).filter(([k]) => !/99/.test(k)).map(([, v]) => v).sort((p, q) => p - q), med = chicos[Math.floor(chicos.length / 2)];
      exige(chicos.length >= 4 && h["Lote 99 · M1"], "no se ven los rótulos (" + JSON.stringify(h) + ")");
      exige(h["Lote 99 · M1"] < med * 1.3, "el lote grande tiene la letra más grande que los demás (" + h["Lote 99 · M1"].toFixed(1) + " vs " + med.toFixed(1) + ")");
      // Reporte de un usuario (nov 2026): girar el rótulo de un lote agrandaba la letra de todos los demás
      for (const num of ["1", "2", "3", "4"]) {
        await n.click('#lista li:has-text("Lote ' + num + ' · M1")'); await n.waitForTimeout(400);
        await n.$eval('[data-k="lote.giroRotulo"]', (e) => { e.value = "90"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });
        await n.waitForTimeout(500);
      }
      await n.waitForTimeout(1000);
      const girado = await altos(), cambian = Object.keys(h).filter((k) => !/Lote [1234] ·/.test(k) && girado[k] && Math.abs(girado[k] - h[k]) > 0.04 * h[k]);
      exige(!cambian.length, "girar el rótulo de un lote cambió la letra de otros: " + cambian.map((k) => k + " " + h[k].toFixed(1) + "→" + girado[k].toFixed(1)).join(", "));
      await n.click('#lista li:has-text("Lote 99 · M1")'); await n.waitForTimeout(500);
      await n.$eval('[data-k="lote.tamRotulo"]', (e) => { e.value = "1"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });
      await n.waitForTimeout(1200);
      const antes = h["Lote 99 · M1"]; h = await altos();
      exige(h["Lote 99 · M1"] > antes * 1.4, "subirle el tamaño a mano no agranda su texto (" + h["Lote 99 · M1"].toFixed(1) + " vs " + antes.toFixed(1) + ")");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // Pedido de Amar (13 nov 2026): «picas un lote y se desacomodan todos los textos». Elegir un lote (en la esfera o
    // en la lista) no mueve ni cambia de tamaño los rótulos de los demás lotes.
    await paso("Rótulos quietos: elegir un lote no mueve ni cambia de tamaño los rótulos de los demás", async () => {
      const n = await pagina(DUENO, { carpetas: true, limpio: true }); await nuevoTour(n, "Rotulos quietos"); // como lo ve un usuario hoy (manzanas como carpeta)
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      const [cx, cy] = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      await n.waitForTimeout(800);
      await dibujarManzana(n, [[cx - 330, cy - 170], [cx - 80, cy - 185], [cx + 170, cy - 170]], [[cx - 330, cy + 70], [cx + 170, cy + 70]]);
      await n.keyboard.press("Escape"); await n.waitForTimeout(1500);
      const rotulos = () => n.evaluate(() => Object.fromEntries([...document.querySelectorAll(".lt-p.nom")].filter((e) => e.style.display !== "none" && e.style.visibility !== "hidden" && e.getClientRects().length)
        .map((e) => { const r = e.getBoundingClientRect(); return [e.firstChild.textContent, [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10)]; })));
      const comparar = (a, b, sin) => Object.keys(a).filter((k) => k !== sin && b[k] && (Math.abs(a[k][0] - b[k][0]) > 2 || Math.abs(a[k][1] - b[k][1]) > 2 || Math.abs(a[k][3] - b[k][3]) > 0.04 * a[k][3])).map((k) => k + " " + JSON.stringify(a[k]) + "→" + JSON.stringify(b[k]));
      const antes = await rotulos();
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "rotulos-antes.png") });
      exige(Object.keys(antes).length >= 4, "no se ven los rótulos: " + JSON.stringify(antes));
      // 1. Elegir un lote en la lista
      const uno = Object.keys(antes)[1];
      if (await n.$("#lista li.carpeta:not(.abierta) .carp-flecha")) { await n.click("#lista .carp-flecha"); await n.waitForTimeout(400); }
      await n.click('#lista li:has-text("' + uno + '")'); await n.waitForTimeout(1200);
      const conLista = await rotulos(), mov1 = comparar(antes, conLista, uno);
      // 2. Picar otro lote en la esfera (en su rótulo)
      const otro = Object.keys(antes)[2], [x, y, w, hh] = antes[otro];
      await n.mouse.click(x + w / 2, y + hh / 2); await n.waitForTimeout(1200);
      const conEsfera = await rotulos(), mov2 = comparar(antes, conEsfera, otro);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "rotulos-elegido.png") });
      // 3. Soltar la selección: todo como al principio
      await n.keyboard.press("Escape"); await n.waitForTimeout(1200);
      const despues = await rotulos(), mov3 = comparar(antes, despues, null);
      if (mov1.length || mov2.length || mov3.length) console.log("    antes: " + JSON.stringify(antes) + "\n    lista: " + JSON.stringify(conLista) + "\n    esfera: " + JSON.stringify(conEsfera));
      exige(!mov1.length, "elegir «" + uno + "» en la lista movió otros rótulos: " + mov1.join(" | ").slice(0, 300));
      exige(!mov2.length, "picar «" + otro + "» en la esfera movió otros rótulos: " + mov2.join(" | ").slice(0, 300));
      exige(!mov3.length, "al soltar la selección los rótulos no regresaron: " + mov3.join(" | ").slice(0, 300));
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // Pedido de Amar y de un usuario (13 nov 2026): muchas más tipografías, subir la propia y efectos en los textos (sombra y
    // contorno). La propia se guarda en el proyecto y se ve igual en el tour publicado.
    await paso("Tipografías: más de 40, subir la tuya (Laboratorio) y sombra y contorno en los textos; igual en el tour publicado", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Tipografias");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      await n.click("#add-txt"); await n.waitForTimeout(800); await pasarGuias(n);
      const ops = await n.$$eval('#props select[data-k="fuente"] option', (l) => l.map((o) => o.value));
      exige(ops.length >= 40 && ops.includes("Bebas Neue") && ops.includes("Great Vibes") && ops.includes("__subir"), "el selector de tipografía del texto no trae las nuevas o «Subir tu tipografía»: " + ops.length);
      // Subir una tipografía propia
      const [elige] = await Promise.all([n.waitForEvent("filechooser"), n.selectOption('#props select[data-k="fuente"]', "__subir")]);
      await elige.setFiles("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"); await n.waitForTimeout(4000);
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      let d = await leer(), txt = Object.values(d.capas).flat().find((c) => c.tipo === "texto");
      exige((d.proyecto.fuentes || []).length === 1 && d.proyecto.fuentes[0].familia === "DejaVuSerif Bold" && /^archivos\/fuente-.*\.ttf$/.test(d.proyecto.fuentes[0].archivo), "la tipografía no se guardó en el proyecto: " + JSON.stringify(d.proyecto.fuentes));
      exige(txt && txt.fuente === "DejaVuSerif Bold", "el texto no quedó con la tipografía subida: " + (txt && txt.fuente));
      const enEditor = await n.evaluate(() => ({ fam: getComputedStyle([...document.querySelectorAll(".cp-texto:not(.cp)")].find((e) => e.getClientRects().length && e.textContent.trim())).fontFamily, carga: [...document.fonts].some((f) => f.family.replace(/"/g, "") === "DejaVuSerif Bold" && f.status === "loaded") }));
      exige(/DejaVuSerif Bold/.test(enEditor.fam) && enEditor.carga, "en el editor el texto no se ve con la tipografía subida: " + JSON.stringify(enEditor));
      // También sale en el selector de los rótulos de los lotes (la lista es la misma)
      // Sombra fuerte y contorno fino
      await n.click('#props .hs-estilo[data-k="sombra"][data-v="fuerte"]'); await n.waitForTimeout(500);
      await n.click('#props .hs-estilo[data-k="contorno"][data-v="1"]'); await n.waitForTimeout(700);
      exige(await n.isVisible('#props [data-k="contornoColor"]'), "no salió el color del contorno");
      const efe = await n.evaluate(() => { const s = getComputedStyle([...document.querySelectorAll(".cp-texto:not(.cp)")].find((e) => e.getClientRects().length && e.textContent.trim())); return { sombra: s.textShadow, contorno: s.webkitTextStrokeWidth }; });
      exige(/rgba\(0, 0, 0, 0\.85\)/.test(efe.sombra) && parseFloat(efe.contorno) > 0, "la sombra fuerte o el contorno no se aplicaron: " + JSON.stringify(efe));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "tipografias-texto.png") });
      // La foto 360 sale bien con un texto en la tipografía propia (la letra va metida en la captura)
      await n.keyboard.press("Escape"); await n.waitForTimeout(400);
      const [f360] = await Promise.all([n.waitForEvent("download", { timeout: 180000 }), n.click("#foto360-boton")]);
      exige(fs.statSync(await f360.path()).size > 100000, "la foto 360 con la tipografía propia no se armó");
      // Publicado: misma tipografía (desde el archivo del tour) y mismos efectos
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      // El .zip para otro hosting lleva el archivo de la tipografía y el proyecto la conoce
      const zipInfo = await n.evaluate((id) => fetch("api/tours/" + id + "/descargar").then((r) => r.json()), id);
      exige((zipInfo.archivos || []).some((x) => /^archivos\/fuente-.*\.ttf$/.test(x.ruta)) && ((zipInfo.proyecto.proyecto || {}).fuentes || []).length === 1, "el .zip no lleva la tipografía propia: " + JSON.stringify((zipInfo.archivos || []).map((x) => x.ruta)).slice(0, 200));
      const t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(6000);
      const pub = await t.evaluate(() => { const e = [...document.querySelectorAll(".cp-texto:not(.cp)")].find((x) => x.getClientRects().length && x.textContent.trim()); if (!e) return null; const s = getComputedStyle(e); return { fam: s.fontFamily, contorno: s.webkitTextStrokeWidth, carga: [...document.fonts].some((f) => f.family.replace(/"/g, "") === "DejaVuSerif Bold" && f.status === "loaded") }; });
      exige(pub && /DejaVuSerif Bold/.test(pub.fam) && pub.carga && parseFloat(pub.contorno) > 0, "en el tour publicado el texto no sale con su tipografía o su contorno: " + JSON.stringify(pub));
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 200));
      await t.context().close();
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    }, a);

    // Pedido de Amar (13 nov 2026): revisar a fondo los datos 360 de la foto para Facebook. Se arma el archivo y se lee
    // como lo leería Facebook: XMP GPano en su paquete (como ExifTool), justo después del JFIF, 2:1 y con las medidas
    // reales del JPG; y si en la compu está ExifTool, que lo dé por bueno.
    await paso("Foto 360 para Facebook: datos 360 completos y correctos (XMP GPano como ExifTool, 2:1, medidas reales)", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Datos 360");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      await n.click("#add-txt"); await n.waitForTimeout(700); await pasarGuias(n); await n.keyboard.press("Escape"); await n.waitForTimeout(500);
      const [dl] = await Promise.all([n.waitForEvent("download", { timeout: 180000 }), n.click("#foto360-boton")]);
      const archivo = await dl.path(), b = fs.readFileSync(archivo);
      exige(/-lotes-360\.jpg$/.test(dl.suggestedFilename()), "el archivo no se llama …-lotes-360.jpg: " + dl.suggestedFilename());
      // Estructura del JPG, segmento por segmento
      exige(b[0] === 0xff && b[1] === 0xd8, "no empieza como JPG");
      const segs = []; let i = 2;
      while (i + 4 <= b.length && b[i] === 0xff) { const m = b[i + 1], L = b.readUInt16BE(i + 2); segs.push({ m, data: b.slice(i + 4, i + 2 + L) }); if (m === 0xda) break; i += 2 + L; }
      const XMPNS = "http://ns.adobe.com/xap/1.0/\0", xmps = segs.filter((s) => s.m === 0xe1 && s.data.slice(0, XMPNS.length).toString("latin1") === XMPNS);
      const sof = segs.find((s) => s.m >= 0xc0 && s.m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(s.m)), H = sof && sof.data.readUInt16BE(1), W = sof && sof.data.readUInt16BE(3);
      exige(segs[0] && segs[0].m === 0xe0 && segs[0].data.slice(0, 5).toString("latin1") === "JFIF\0", "el JPG no empieza con su JFIF");
      exige(segs[1] && segs[1].m === 0xe1 && xmps.length === 1, "el XMP no va justo después del JFIF o va repetido (" + xmps.length + ")");
      exige(W && H && W === 2 * H && W >= 2048 && W <= 12000 && W * H <= 128e6, "la foto no es 2:1 o se pasa del tamaño que acepta Facebook: " + W + "×" + H);
      // El XMP leído con un lector de XML de verdad
      const xmp = xmps[0].data.slice(XMPNS.length).toString("utf8");
      exige(/^<\?xpacket begin=/.test(xmp) && /<\?xpacket end='w'\?>$/.test(xmp.trim()) && xmp.length < 65000, "el XMP no va en su paquete xpacket");
      const g = await n.evaluate((x) => {
        const d = new DOMParser().parseFromString(x.replace(/<\?xpacket[^>]*\?>/g, ""), "application/xml");
        if (d.querySelector("parsererror")) return { error: d.querySelector("parsererror").textContent.slice(0, 120) };
        const NS = "http://ns.google.com/photos/1.0/panorama/", o = {};
        ["ProjectionType", "UsePanoramaViewer", "FullPanoWidthPixels", "FullPanoHeightPixels", "CroppedAreaImageWidthPixels", "CroppedAreaImageHeightPixels", "CroppedAreaLeftPixels", "CroppedAreaTopPixels", "PoseHeadingDegrees"]
          .forEach((k) => { const e = d.getElementsByTagNameNS(NS, k)[0]; o[k] = e ? e.textContent.trim() : null; });
        return o;
      }, xmp);
      exige(!g.error, "el XMP no es XML válido: " + g.error);
      exige(g.ProjectionType === "equirectangular" && g.UsePanoramaViewer === "True", "faltan ProjectionType o UsePanoramaViewer: " + JSON.stringify(g));
      exige(+g.FullPanoWidthPixels === W && +g.FullPanoHeightPixels === H && +g.CroppedAreaImageWidthPixels === W && +g.CroppedAreaImageHeightPixels === H && +g.CroppedAreaLeftPixels === 0 && +g.CroppedAreaTopPixels === 0,
        "las medidas del XMP no son las del JPG (" + W + "×" + H + "): " + JSON.stringify(g));
      exige(g.PoseHeadingDegrees !== null, "falta PoseHeadingDegrees");
      // La imagen abre bien (no se rompió al meterle los datos)
      const abre = await n.evaluate(async (b64) => { const bm = await createImageBitmap(await (await fetch("data:image/jpeg;base64," + b64)).blob()); return [bm.width, bm.height]; }, b.toString("base64"));
      exige(abre[0] === W && abre[1] === H, "la foto no abre después de meterle los datos: " + abre);
      // ExifTool (si está en la compu): sin errores ni advertencias
      let et = null;
      try { et = require("child_process").execFileSync("exiftool", ["-validate", "-warning", "-error", "-a", "-s3", archivo]).toString().trim(); } catch (e) { et = e.code === "ENOENT" ? null : String(e.stdout || e.message); }
      if (et !== null) exige(/^OK$/m.test(et) && !/Warning|Error/i.test(et.replace(/^OK$/m, "")), "ExifTool encontró problemas en la foto: " + et.slice(0, 200));
      console.log("    " + W + "×" + H + " · XMP " + xmp.length + " bytes · ExifTool: " + (et === null ? "no instalado" : et.split("\n")[0]));
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    }, a);

    // Pedido de Amar (11 nov 2026): «los nodos rojos de curvatura y los verdes de los lotes se enciman y no sabes cuál
    // agarras». Arriba de la esfera: «Lotes» (solo puntos verdes) o «Curvas» (solo manijas rojas); y entre dos puntos
    // encimados se agarra el más cercano al cursor. Con su mini tutorial la primera vez.
    await paso("Manzana: «Lotes» o «Curvas» — los puntos verdes y las manijas rojas ya no se enciman", async () => {
      const d = await pagina(DUENO), correo = "curvas-" + Date.now() + "@prueba.mx", n = await pagina(correo);
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const cta = ((await api(d, "api/admin/cuentas")).d.cuentas || []).find((x) => x.email === correo);
      exige((await api(d, "api/admin/cuentas/" + cta.uid, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: "pro" }) })).s === 200, "no se pudo poner en Pro");
      await d.context().close();
      await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n);
      await nuevoTour(n, "Lotes o curvas"); await irCapas(n); await n.waitForTimeout(1200); await pasarGuias(n);
      await n.click("#add-manzana"); await n.waitForTimeout(500); await pasarGuias(n);
      for (const [x, y] of [[480, 640], [740, 625], [1000, 640]]) { await n.mouse.click(x, y); await n.waitForTimeout(120); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(400);
      for (const [x, y] of [[460, 820], [1020, 820]]) { await n.mouse.click(x, y); await n.waitForTimeout(120); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(1600);
      // El mini tutorial (puede venir después de otros de la primera vez)
      let tuto = false;
      for (let i = 0; i < 8 && !tuto; i++) {
        const txt = await n.textContent(".guia-tarjeta").catch(() => "");
        if (/Lotes o Curvas/i.test(txt)) { tuto = true; if (process.env.CAPTURAS) { await n.waitForTimeout(2600); await n.screenshot({ path: path.join(process.env.CAPTURAS, "mz-modo-tutorial.png") }); } }
        if (txt) { await n.click('.guia-tarjeta [data-guia="seguir"]').catch(() => {}); await n.waitForTimeout(500); } else await n.waitForTimeout(700);
      }
      exige(tuto, "la primera vez no sale el mini tutorial de «Lotes o Curvas»");
      await pasarGuias(n);
      const leer = async () => Object.values((await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), await idTour(n))).capas).flat();
      const mz = async () => (await leer()).find((c) => c.manzana);
      const cuantos = async (sel) => (await n.$$(sel)).length;
      exige(await n.isVisible("#mz-modo") && (await n.getAttribute('[data-mz-modo="lotes"]', "aria-pressed")) === "true", "no sale el selector «Lotes / Curvas» con Lotes de inicio");
      // Lotes: solo puntos verdes
      exige(!(await cuantos("circle.mz-asa.curva")) && !(await cuantos("circle.mz-asa.radio")), "en «Lotes» salen manijas rojas");
      exige((await cuantos("circle.mz-asa.corte")) > 0 && (await cuantos(".cp-vert:not(.ancla)")) >= 4, "en «Lotes» no salen los puntos verdes");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "mz-modo-lotes.png") });
      // Agarrar la esquina mueve la esquina, no un corte (el más cercano al cursor gana)
      const centro = (sel) => n.$$eval(sel, (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      const antes = await mz(), v = (await centro(".cp-vert:not(.ancla)"))[0];
      await n.mouse.move(v[0] + 2, v[1] + 1); await n.mouse.down(); await n.mouse.move(v[0] - 25, v[1] + 10, { steps: 6 }); await n.mouse.up(); await n.waitForTimeout(2500);
      const despues = await mz();
      exige(JSON.stringify(despues.puntos[0]) !== JSON.stringify(antes.puntos[0]) && JSON.stringify(despues.puntos.slice(1)) === JSON.stringify(antes.puntos.slice(1)), "agarrar la esquina no movió solo la esquina");
      // Curvas: solo manijas rojas; las esquinas quedan como puntitos de referencia
      await n.click('[data-mz-modo="curvas"]'); await n.waitForTimeout(1500); await pasarGuias(n); // la primera vez sale el tutorial de las curvas
      exige((await cuantos("circle.mz-asa.curva")) > 0 && !(await cuantos("circle.mz-asa.corte")) && !(await cuantos("circle.mz-mas")) && !(await cuantos("circle.mz-asa.nodo")), "en «Curvas» siguen los puntos verdes o faltan las manijas rojas");
      exige((await cuantos(".cp-vert.ancla")) >= 4 && !(await cuantos(".cp-vert:not(.ancla)")), "en «Curvas» las esquinas se pueden agarrar y tapan las manijas");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "mz-modo-curvas.png") });
      const lotesAntes = (await leer()).filter((c) => c.lote).length, man = await centro("circle.mz-asa.curva");
      const m0 = man.sort((p, q) => q[1] - p[1])[0];
      await n.mouse.move(m0[0], m0[1]); await n.mouse.down(); await n.mouse.move(m0[0] + 10, m0[1] + 45, { steps: 8 }); await n.mouse.up(); await n.waitForTimeout(2500);
      exige((await mz()).puntos.some((p) => p.length > 3 && (p[2] || p[3])), "la manija roja no curvó la orilla");
      exige((await leer()).filter((c) => c.lote).length === lotesAntes, "al curvar cambió la cantidad de lotes");
      // De regreso a Lotes: ya no salen las rojas
      await n.click('[data-mz-modo="lotes"]'); await n.waitForTimeout(500);
      exige(!(await cuantos("circle.mz-asa.curva")) && (await cuantos("circle.mz-asa.corte")) > 0, "al volver a «Lotes» siguen las manijas rojas");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    });

    // Pedido de Amar (11 nov 2026, con captura): en la manzana doble con fila de atrás propia, la punta de cada lote del
    // frente en la línea del centro quedaba tapada por el punto blanco de esa línea y no se podía acomodar el lote.
    await paso("Manzana doble con fila de atrás propia: la punta de cada lote del frente se mueve por la línea del centro", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Doble desfasada");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.click('#lista li:has-text("Manzana 1")', { timeout: 10000 }); await n.waitForTimeout(800);
      await n.check('[data-k="_mzDoble"]').catch(async () => { await n.click("text=Doble: lotes por los dos lados"); }); await n.waitForTimeout(1000);
      await n.fill('[data-mz="nB"]', "7"); await n.press('[data-mz="nB"]', "Enter"); await n.waitForTimeout(1200);
      const centro = (sel) => n.$$eval(sel, (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      exige((await centro("circle.mz-asa.centro")).length === 2, "con fila de atrás propia, la línea del centro debe moverse solo desde sus dos puntas");
      const ms = await centro('circle.mz-asa[data-tipo="corte"][data-lado="m"]');
      exige(ms.length >= 3, "las puntas de los lotes del frente en la línea del centro no tienen punto (" + ms.length + ")");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "doble-desfasada.png") });
      const leerMz = async () => Object.values((await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), await idTour(n))).capas).flat().find((c) => c.manzana);
      const antes = await leerMz(), p = ms.sort((a, b) => a[0] - b[0])[Math.floor(ms.length / 2)];
      await n.mouse.move(p[0], p[1]); await n.mouse.down(); await n.mouse.move(p[0] + 35, p[1] + 2, { steps: 8 }); await n.mouse.up(); await n.waitForTimeout(2500);
      const despues = await leerMz(), cambio = despues.manzana.cortes.map((x, i) => Math.abs(x.b - antes.manzana.cortes[i].b));
      exige(cambio.filter((v) => v > 0.004).length === 1 && JSON.stringify(despues.manzana.cortes.map((x) => x.f)) === JSON.stringify(antes.manzana.cortes.map((x) => x.f)), "mover la punta en la línea del centro no acomodó solo ese lote: " + cambio.map((v) => v.toFixed(3)).join(","));
      exige(JSON.stringify(despues.manzana.cortesAtras) === JSON.stringify(antes.manzana.cortesAtras), "se movieron los lotes de la fila de atrás");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    });

    // Pedido de Amar (11 nov 2026): copiar capas de una esfera a otra con Ctrl/⌘+C y Ctrl/⌘+V. Salen enfrente de la
    // cámara, sin ubicarse en el terreno; la manzana va con sus lotes y sus datos. Laboratorio «copiar-capas».
    await paso("Copiar y pegar capas entre esferas: Ctrl+C / Ctrl+V, la manzana con sus lotes y sus datos", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Copiar capas"); await otraEsfera(n, "segunda", "#9bd", "#7a6");
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      await irCapas(n); await n.waitForTimeout(800); await pasarGuias(n);
      await n.keyboard.press("Escape"); await n.click("#add-manzana"); await n.waitForTimeout(500); await pasarGuias(n);
      for (const [x, y] of [[500, 640], [740, 625], [980, 640]]) { await n.mouse.click(x, y); await n.waitForTimeout(120); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(400);
      for (const [x, y] of [[480, 820], [1000, 820]]) { await n.mouse.click(x, y); await n.waitForTimeout(120); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(1600); await pasarGuias(n);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "copiar-manzana.png") });
      await n.keyboard.press("Escape"); await n.click("#add-hs"); await n.waitForTimeout(800); await pasarGuias(n); await n.keyboard.press("Escape");
      await n.waitForTimeout(2500);
      // Un lote vendido, para ver que sus datos viajan con la manzana
      let d = await leer(); const e1 = d.escenas.map((e) => e.id).find((k) => (d.capas[k] || []).some((c) => c.manzana)), e2 = d.escenas.map((e) => e.id).find((k) => k !== e1);
      exige(e1 && e2, "no se dibujó la manzana");
      const l0 = d.capas[e1].find((c) => c.deManzana && c.iManzana === 0); l0.lote.estado = "vendido";
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudo marcar el lote");
      await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await irCapas(n); await cerrarGuia(n);
      if ((await n.$eval("#sel-pano", (s) => s.value)) !== e1) { await n.selectOption("#sel-pano", e1); await n.waitForTimeout(1500); }
      const antes = (await leer()).capas[e1].length;
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(600);
      await n.keyboard.press("Control+c"); await n.waitForTimeout(400);
      exige(/copiada/i.test(await n.textContent("#toast").catch(() => "")), "Ctrl+C no avisó que se copió");
      await n.selectOption("#sel-pano", e2); await n.waitForTimeout(1800);
      await n.keyboard.press("Control+v"); await n.waitForTimeout(2800);
      exige(/pegada/i.test(await n.textContent("#toast").catch(() => "")), "Ctrl+V no avisó que se pegó");
      d = await leer();
      const mzO = d.capas[e1].find((c) => c.manzana), mz2 = (d.capas[e2] || []).find((c) => c.manzana), lotes2 = (d.capas[e2] || []).filter((c) => c.deManzana);
      exige(mz2 && mz2.id !== mzO.id && mz2.manzana.mz === mzO.manzana.mz, "la manzana no se pegó en la otra esfera");
      exige(lotes2.length === d.capas[e1].filter((c) => c.deManzana).length && lotes2.every((c) => c.deManzana === mz2.id), "la manzana se pegó sin sus lotes");
      exige(lotes2.some((c) => c.lote && c.lote.estado === "vendido"), "los lotes pegados perdieron sus datos (el vendido)");
      exige(d.capas[e1].length === antes, "la esfera de donde se copió cambió");
      // El hotspot, con el botón «Copiar» de Propiedades
      await n.selectOption("#sel-pano", e1); await n.waitForTimeout(1500);
      await n.click('#lista li:has-text("Hotspot")'); await n.waitForTimeout(500);
      await n.click('#props [data-acc="copiar"]'); await n.waitForTimeout(300);
      await n.selectOption("#sel-pano", e2); await n.waitForTimeout(1500);
      await n.keyboard.press("Control+v"); await n.waitForTimeout(2800);
      d = await leer();
      exige((d.capas[e2] || []).filter((c) => c.tipo === "hotspot").length === 1, "el hotspot no se pegó");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "copiar-pegado.png") });
      // Mini tutorial la primera vez (con una cuenta de probador)
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const correo = "copia-" + Date.now() + "@prueba.mx";
      exige((await api(n, "api/admin/laboratorio/copiar-capas", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ modo: "probadores", probadores: [correo] }) })).s === 200, "no se pudo dar a un probador");
      const q = await pagina(correo); await nuevoTour(q, "Tutorial copiar"); await otraEsfera(q, "otra", "#9bd", "#7a6"); await irCapas(q); await pasarGuias(q);
      await q.click("#add-hs"); await q.waitForTimeout(800);
      let tuto = false;
      for (let i = 0; i < 8 && !tuto; i++) {
        const txt = await q.textContent(".guia-tarjeta").catch(() => "");
        if (/copia y pega/i.test(txt)) { tuto = true; if (process.env.CAPTURAS) { await q.waitForTimeout(3000); await q.screenshot({ path: path.join(process.env.CAPTURAS, "copiar-tutorial.png") }); } }
        if (txt) { await q.click('.guia-tarjeta [data-guia="seguir"]').catch(() => {}); await q.waitForTimeout(500); } else await q.waitForTimeout(700);
      }
      exige(tuto, "la primera vez no sale el mini tutorial de copiar y pegar");
      await api(n, "api/admin/laboratorio/copiar-capas", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ modo: "yo", probadores: [] }) });
      exige(!n.errs.length && !q.errs.length, "errores: " + n.errs.concat(q.errs).join(" | ").slice(0, 160));
      await q.context().close(); await n.context().close();
    });

    // Pedido de Amar (nov 2026): la ruta se curva con manijas, como la pluma de Illustrator
    // Reporte de un usuario (nov 2026, pantalla 1536×695): la vista de inicio ocupaba casi toda la columna y solo cabía un punto
    await paso("Piloto en pantalla baja: la lista de puntos se recorre entera y «Agregar punto» siempre se ve", async () => {
      const n = await pagina("piloto-bajo-" + Date.now() + "@prueba.mx", { viewport: { width: 1536, height: 695 } });
      await n.waitForTimeout(2500); await cerrarAnuncio(n);
      await nuevoTour(n, "Piloto en laptop");
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(300); await n.click('#subtabs button:has-text("Piloto automático")'); await n.waitForTimeout(1500); await pasarGuias(n);
      for (let i = 0; i < 6; i++) { await n.click("#pt-agregar"); await n.waitForTimeout(350); await pasarGuias(n); }
      const medir = () => n.evaluate(() => {
        const pan = document.getElementById("izq-piloto"), b = pan.getBoundingClientRect(), bt = document.getElementById("pt-agregar").getBoundingClientRect();
        const pie = pan.querySelector(".pie").getBoundingClientRect();
        const enteros = [...pan.querySelectorAll(".punto:not(.compacto)")].filter((li) => { const r = li.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= pie.top + 1; }).length;
        const centro = document.elementFromPoint(bt.left + bt.width / 2, bt.top + bt.height / 2);
        return { puntos: pan.querySelectorAll(".punto:not(.compacto)").length, enteros, desplaza: pan.scrollHeight > pan.clientHeight + 4, boton: bt.bottom <= innerHeight && !!centro && !!centro.closest("#pt-agregar"), alto: Math.round(b.height) };
      });
      const arriba = await medir();
      await n.evaluate(() => { const pan = document.getElementById("izq-piloto"); pan.scrollTop = pan.scrollHeight; }); await n.waitForTimeout(300);
      const abajo = await medir();
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "piloto-pantalla-baja.png") });
      console.log("    arriba: " + JSON.stringify(arriba) + " · abajo: " + JSON.stringify(abajo));
      exige(arriba.puntos === 6, "no se agregaron los 6 puntos: " + arriba.puntos);
      exige(arriba.desplaza, "la columna del piloto no se desplaza");
      exige(arriba.boton && abajo.boton, "«Agregar punto» quedó tapado o fuera de pantalla");
      exige(abajo.enteros >= 3, "al bajar solo caben " + abajo.enteros + " puntos completos");
      exige(!n.errs.length, n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Pedido de Amar (12 nov 2026, video para Facebook): la foto 360 en la cuenta de prueba hasta que acaba el Buen Fin
    // (17 de noviembre), con una marca chiquita «Hecho con Mozari». Después, la cuenta de prueba va a comprar.
    await paso("Foto 360 en cuenta de prueba: hasta el Buen Fin, con marca chiquita; después pide licencia y con licencia sale sin marca", async () => {
      const correo = "foto360-prueba-" + Date.now() + "@prueba.mx";
      const J = (m, b) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      const lab = (modo) => a.evaluate(([r, o]) => fetch(r, o).then((x) => x.status), ["api/admin/laboratorio/foto360", J("PUT", { modo, probadores: [] })]);
      exige((await lab("todos")) === 200, "no se pudo dar la foto 360 a todos"); // así está en mozari.app
      // La fecha del navegador se recorre (el tiempo sigue corriendo): durante el Buen Fin y después. También al recargar
      // la página (desde el 18 de noviembre el día real ya es «después», y sin esto la primera parte dependía del día).
      const recorrer = (t) => { const real = window.__ahoraReal || (window.__ahoraReal = Date.now.bind(Date)); const dif = t - real(); Date.now = () => real() + dif; };
      const fecha = async (p, iso) => { await p.addInitScript(recorrer, Date.parse(iso)); await p.evaluate(recorrer, Date.parse(iso)); };
      const n = await pagina(correo);
      try {
        await fecha(n, "2026-11-14T18:00:00Z");
        await nuevoTour(n, "Foto para Facebook"); await irCapas(n); await n.waitForTimeout(800);
        let dice = false; const vistos = [];
        for (let i = 0; i < 8; i++) {
          const t = await n.textContent(".guia-tarjeta").catch(() => "");
          if (t) vistos.push(t.slice(0, 50));
          if (/17 de noviembre/.test(t || "") && /Hecho con Mozari/.test(t)) dice = true;
          if (t) { await n.click('.guia-tarjeta [data-guia="seguir"]').catch(() => {}); await n.waitForTimeout(450); } else await n.waitForTimeout(600);
        }
        exige(await n.isVisible("#foto360-boton"), "la cuenta de prueba no tiene el botón «Foto 360 con lotes»");
        exige(dice, "la guía de Capas no le dice a la cuenta de prueba que la tiene hasta el 17 de noviembre con la marca: " + vistos.join(" | "));
        const medir = async (descarga) => {
          const b64 = fs.readFileSync(await descarga.path()).toString("base64");
          return n.evaluate(async (b64) => {
            const bm = await createImageBitmap(await (await fetch("data:image/jpeg;base64," + b64)).blob()), cv = document.createElement("canvas");
            cv.width = bm.width; cv.height = bm.height; const x = cv.getContext("2d"); x.drawImage(bm, 0, 0);
            const W = cv.width, H = cv.height, cx = W / 2, cy = H * (0.5 + 18 / 180), rw = W * 9 / 360, rh = H * 5 / 180;
            const d = x.getImageData(Math.round(cx - rw), Math.round(cy - rh), Math.round(2 * rw), Math.round(2 * rh)).data;
            let oscuro = 0, blanco = 0;
            for (let o = 0; o < d.length; o += 4) { const L = 0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2]; if (L < 75) oscuro++; else if (L > 235) blanco++; }
            return { W, H, oscuro, blanco, total: d.length / 4 };
          }, b64);
        };
        const [d1] = await Promise.all([n.waitForEvent("download", { timeout: 180000 }), n.click("#foto360-boton")]);
        const con = await medir(d1);
        // Reporte de un usuario (Facebook la mostraba plana): XMP de 360 como lo escribe ExifTool, después del JFIF
        const jb = fs.readFileSync(await d1.path()), seg1 = jb.readUInt16BE(2), largo0 = jb.readUInt16BE(4), seg2 = jb.readUInt16BE(4 + largo0), txt = jb.slice(0, 8000).toString("latin1");
        exige(seg1 === 0xffe0 && seg2 === 0xffe1 && /<\?xpacket begin=/.test(txt) && /<GPano:ProjectionType>equirectangular<\/GPano:ProjectionType>/.test(txt) && /<GPano:UsePanoramaViewer>True</.test(txt) && /<\?xpacket end='w'\?>/.test(txt),
          "la foto 360 no lleva los datos de 360 como los lee Facebook: " + [seg1.toString(16), seg2.toString(16)].join(",") + " " + (txt.match(/<x:xmpmeta[\s\S]{0,120}/) || [""])[0]);
        if (process.env.CAPTURAS) fs.copyFileSync(await d1.path(), path.join(process.env.CAPTURAS, "foto360-marca-prueba.jpg"));
        exige(con.oscuro > 800 && con.blanco > 80, "la foto de la cuenta de prueba no lleva la marca «Hecho con Mozari»: " + JSON.stringify(con));
        exige(con.oscuro < con.total * 0.4, "la marca salió demasiado grande: " + JSON.stringify(con));
        // Ya pasó el Buen Fin: el botón lleva a comprar y no descarga nada
        await fecha(n, "2026-11-19T12:00:00Z");
        let bajo = false; const vigila = () => { bajo = true; }; n.on("download", vigila);
        await n.click("#foto360-boton"); await n.waitForTimeout(2500);
        n.off("download", vigila);
        exige(!bajo && (await n.evaluate(() => document.getElementById("dlg-pago").open)), "después del Buen Fin la cuenta de prueba sigue descargando la foto 360 o no le ofrece la licencia");
        await n.keyboard.press("Escape"); await n.waitForTimeout(400);
        // Con licencia: sin marca
        const cta = (await a.evaluate(() => fetch("api/admin/cuentas").then((r) => r.json()))).cuentas.find((x) => x.email === correo);
        exige((await a.evaluate(([r, o]) => fetch(r, o).then((x) => x.status), ["api/admin/cuentas/" + cta.uid, J("PUT", { plan: "pro" })])) === 200, "no se pudo poner en Pro");
        await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await fecha(n, "2026-11-19T12:00:00Z");
        await irCapas(n); await n.waitForTimeout(800); await pasarGuias(n);
        const [d2] = await Promise.all([n.waitForEvent("download", { timeout: 180000 }), n.click("#foto360-boton")]);
        const sin = await medir(d2);
        console.log("    cuenta de prueba: " + JSON.stringify(con) + " · con licencia: " + JSON.stringify(sin));
        exige(sin.oscuro < 50, "con licencia la foto 360 todavía lleva la marca: " + JSON.stringify(sin));
        exige(!n.errs.length, n.errs.join(" | ").slice(0, 200));
      } finally { await lab("pago"); await n.context().close(); }
    }, a);
    await paso("Ruta curva: manijas rojas en cada punto, como en Illustrator", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Ruta curva");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      await n.keyboard.press("Escape"); await n.click("#add-camino"); await n.waitForTimeout(300); await pasarGuias(n);
      for (const [x, y] of [[520, 820], [640, 720], [780, 700], [920, 640]]) { await n.mouse.click(x, y); await n.waitForTimeout(150); }
      await n.keyboard.press("Enter"); await n.waitForTimeout(1200);
      const man = await n.$$eval("circle.mz-asa.curva", (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      exige(man.length === 6, "la ruta no muestra sus manijas de curva (" + man.length + ")");
      const tramos = () => n.$eval("path.cp-camino", (e) => (e.getAttribute("d").match(/[LC]/g) || []).length);
      const antes = await tramos();
      await n.mouse.move(man[2][0], man[2][1]); await n.mouse.down(); await n.mouse.move(man[2][0] + 10, man[2][1] + 40, { steps: 8 }); await n.mouse.up(); await n.waitForTimeout(2500);
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const ruta = Object.values(d.capas).flat().find((c) => c.camino);
      exige(ruta && ruta.puntos.some((p) => p.length > 3 && (p[2] || p[3])), "la manija no curvó la ruta");
      exige((await tramos()) > antes + 10, "la ruta no se dibuja curva");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // Pedido de Amar (nov 2026): del PDF del masterplan se arman los lotes de una manzana y se colocan con 4 esquinas.
    // Plano de prueba: manzana con dos filas y línea del centro en escalones (como la MZ-3 de El Mirador).
    await paso("Laboratorio · lotes desde el PDF: recuadro sobre la manzana y 4 esquinas en la esfera", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Lotes del PDF");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      const st = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      const [cx, cy] = [st[0] + st[2] / 2, st[1] + st[3] / 2];
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      const L = (pts) => '<polyline fill="none" stroke="#000" stroke-width="1.5" points="' + pts.map((p) => p.join(",")).join(" ") + '"/>';
      const svg = '<svg width="800" height="500" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="500" fill="#fff"/>' +
        L([[100, 100], [700, 100], [700, 400], [100, 400], [100, 100]]) +
        L([[100, 250], [220, 250], [220, 300], [340, 300], [340, 250], [460, 250], [460, 300], [580, 300], [580, 250], [700, 250]]) + // centro en escalones
        [220, 340, 460, 580].map((x) => L([[x, 400], [x, 300]])).join("") + L([[250, 100], [250, 300]]) + L([[400, 100], [400, 250]]) + L([[550, 100], [550, 300]]) +
        Array.from({ length: 12 }, (_, i) => L([[110 + i * 9, 120], [125 + i * 9, 150]])).join("") + // achurado suelto
        '<text x="140" y="340" font-size="14">L-1</text><text x="160" y="180" font-size="14">L-9</text></svg>';
      const hoja = await navegador.newPage(); await hoja.setContent('<!doctype html><html><body style="margin:0">' + svg + '</body></html>');
      const pdf = await hoja.pdf({ width: "800px", height: "500px", printBackground: true }); await hoja.close();
      await n.click("#ref-boton"); await n.waitForTimeout(400);
      await n.setInputFiles("#ref-archivo2", { name: "manzana.pdf", mimeType: "application/pdf", buffer: pdf });
      let ancho = 0; for (let i = 0; i < 25 && !ancho; i++) { await n.waitForTimeout(600); ancho = await n.$eval("#ref-img", (e) => (e.hidden ? 0 : e.naturalWidth)); }
      exige(ancho > 500, "el PDF no se pudo ver");
      await n.waitForTimeout(2500);
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      exige(/^privado\/.*\.pdf$/.test((await leer()).proyecto.referencia.pdf || ""), "el PDF original no se guardó en privado/");
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "560px"; p.style.height = "480px"; });
      await pasarGuias(n); await n.click("#ref-ajustar"); await n.click("#ref-lotes"); await n.waitForTimeout(500);
      exige(await n.isVisible(".guia-tarjeta .guia-anim") && (await n.$$(".guia-tarjeta .puntos i")).length === 5, "no salió el tutorial de 5 pasos de Lotes desde el PDF");
      await pasarGuias(n); await n.waitForTimeout(300);
      await n.click("#ref-lotes-ayuda"); await n.waitForTimeout(300);
      exige(await n.isVisible(".guia-tarjeta"), "el botón ? no vuelve a mostrar el tutorial");
      await pasarGuias(n); await n.waitForTimeout(300);
      const aPant = (x, y) => n.evaluate(([x, y]) => { const v = document.getElementById("ref-vista").getBoundingClientRect(), m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.getElementById("ref-lienzo").style.transform); return [v.left + +m[1] + x * +m[3], v.top + +m[2] + y * +m[3]]; }, [x, y]);
      const [ax, ay] = await aPant(ancho * 0.08, ancho * 0.08), [bx, by] = await aPant(ancho * 0.93, ancho * 0.56);
      await n.mouse.move(ax, ay); await n.mouse.down(); await n.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 6 }); await n.mouse.move(bx, by, { steps: 6 }); await n.mouse.up();
      let info = ""; for (let i = 0; i < 20 && !/elegid|No /.test(info); i++) { await n.waitForTimeout(400); info = await n.textContent("#ref-lotes-info"); }
      exige(/^9 lotes elegidos/.test(info), "no encontró los 9 lotes de la manzana en escalones (" + info + ")");
      // Un toque sobre un lote lo quita; otro toque lo regresa
      const [tx, ty] = await aPant(ancho * (160 / 800), ancho * (350 / 800));
      await n.mouse.click(tx, ty); await n.waitForTimeout(200);
      exige(/^8 lotes/.test(await n.textContent("#ref-lotes-info")), "tocar un lote no lo quitó");
      // Ctrl+Z en el plano deshace el toque (y no toca el tour); Ctrl+Shift+Z lo rehace
      await n.keyboard.press("Control+z"); await n.waitForTimeout(200);
      exige(/^9 lotes/.test(await n.textContent("#ref-lotes-info")), "Ctrl+Z no deshizo el toque en el plano");
      await n.keyboard.press("Control+Shift+z"); await n.waitForTimeout(200);
      exige(/^8 lotes/.test(await n.textContent("#ref-lotes-info")), "Ctrl+Shift+Z no rehízo el toque en el plano");
      await n.keyboard.press("Control+z"); await n.waitForTimeout(200);
      await n.fill("#ref-mz", "7");
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "300px"; p.style.height = "230px"; });
      const esquinas = [[st[0] + st[2] * 0.55, st[1] + st[3] * 0.5], [st[0] + st[2] * 0.9, st[1] + st[3] * 0.5], [st[0] + st[2] * 0.9, st[1] + st[3] * 0.9], [st[0] + st[2] * 0.55, st[1] + st[3] * 0.9]];
      // Al revés (espejo) no se acepta
      await n.click("#ref-colocar"); await n.waitForTimeout(300);
      for (const [x, y] of esquinas.slice().reverse()) { await n.mouse.click(x, y); await n.waitForTimeout(250); }
      await n.waitForTimeout(800);
      exige(!(await leer()).capas || !Object.values((await leer()).capas).flat().some((c) => c.lote && c.lote.manzana === "7"), "aceptó las esquinas en espejo");
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      await n.click("#ref-colocar"); await n.waitForTimeout(300);
      // Un toque de más al poner las esquinas se quita con Ctrl+Z
      for (const [x, y] of esquinas.slice(0, 2)) { await n.mouse.click(x, y); await n.waitForTimeout(250); }
      await n.mouse.click(st[0] + st[2] * 0.7, st[1] + st[3] * 0.7); await n.waitForTimeout(250);
      await n.keyboard.press("Control+z"); await n.waitForTimeout(250);
      exige(/esquina 3 de 4/.test(await n.textContent("#banda")), "Ctrl+Z no quitó la esquina equivocada");
      for (const [x, y] of esquinas.slice(2)) { await n.mouse.click(x, y); await n.waitForTimeout(250); }
      await n.waitForTimeout(3000);
      const lotes7 = async () => Object.values((await leer()).capas).flat().filter((c) => c.lote && c.lote.manzana === "7");
      let lotes = await lotes7();
      exige(lotes.length === 9, "no se crearon los 9 lotes en la esfera (" + lotes.length + ")");
      // Ctrl+Z justo después de colocarlos los quita; Ctrl+Shift+Z los regresa
      await n.keyboard.press("Control+z"); await n.waitForTimeout(2500);
      exige((await lotes7()).length === 0, "Ctrl+Z no quitó los lotes recién colocados");
      await n.keyboard.press("Control+Shift+z"); await n.waitForTimeout(2500);
      lotes = await lotes7();
      exige(lotes.length === 9, "Ctrl+Shift+Z no regresó los lotes");
      // Laboratorio · foto 360 con lotes: un JPG 2:1 con los datos 360 (XMP GPano) para Facebook y Google Fotos
      exige(await n.isVisible("#foto360-boton"), "no está el botón «Foto 360 con lotes»");
      const [descarga] = await Promise.all([n.waitForEvent("download", { timeout: 120000 }), n.click("#foto360-boton")]);
      const bytes = fs.readFileSync(await descarga.path()), cab = bytes.slice(0, 3000).toString("latin1");
      exige(bytes[0] === 0xff && bytes[1] === 0xd8 && /<GPano:ProjectionType>equirectangular<\/GPano:ProjectionType>/.test(cab) && /<\?xpacket begin=/.test(cab), "la foto 360 no trae los datos 360 (XMP)");
      const anchoF = +(cab.match(/FullPanoWidthPixels>(\d+)</) || [])[1], altoF = +(cab.match(/FullPanoHeightPixels>(\d+)</) || [])[1];
      exige(anchoF >= 2048 && anchoF === 2 * altoF && /-lotes-360\.jpg$/.test(descarga.suggestedFilename()), "la foto 360 no es 2:1 (" + anchoF + "×" + altoF + ")");
      // Manzana completa (lo de inicio): los 9 lotes amarrados; jalar una esquina mueve a todos; un «+» agrega un punto que la dobla
      let capas = Object.values((await leer()).capas).flat(), mzc = capas.find((c) => c.mzPlano);
      exige(mzc && lotes.every((c) => c.deManzana === mzc.id), "no se creó la manzana completa con sus lotes amarrados");
      await n.click('#lista li:has-text("Manzana 7")'); await n.waitForTimeout(600);
      const centros = (sel) => n.$$eval(sel, (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      const esq = await centros("circle.mz-asa.esq"); exige(esq.length === 4, "la manzana del plano no muestra sus 4 esquinas (" + esq.length + ")");
      const antes = JSON.stringify(lotes.map((c) => c.puntos));
      await n.mouse.move(esq[2][0], esq[2][1]); await n.mouse.down(); await n.mouse.move(esq[2][0] + 30, esq[2][1] + 20, { steps: 8 }); await n.mouse.up(); await n.waitForTimeout(2500);
      lotes = await lotes7();
      exige(lotes.filter((c, i) => JSON.stringify(c.puntos) !== JSON.stringify(JSON.parse(antes)[i])).length >= 5, "jalar una esquina no estiró los lotes de la manzana");
      // Los puntos verdes de las divisiones se deslizan por la calle y cambian el ancho de los lotes (como la manzana normal)
      const divs = (await centros("circle.mz-asa.corte:not(.esq)")).filter((p) => p[0] > st[0] + 20 && p[0] < st[0] + st[2] - 20 && p[1] > st[1] + 20 && p[1] < st[1] + st[3] - 20);
      exige(divs.length >= 4 && (await n.$$("circle.mz-asa.centro")).length >= 4, "la manzana del plano no muestra los puntos de sus divisiones (" + divs.length + ")");
      const planoAntes = JSON.stringify(Object.values((await leer()).capas).flat().find((c) => c.mzPlano).mzPlano.lotes);
      await n.mouse.move(divs[0][0], divs[0][1]); await n.mouse.down(); await n.mouse.move(divs[0][0] + 12, divs[0][1] + 22, { steps: 8 }); await n.mouse.up(); await n.waitForTimeout(2500);
      // Reporte de Amar (video): el punto verde se mueve libre, también fuera de la orilla, para cuadrar con la foto
      const pa = JSON.parse(planoAntes), pd = Object.values((await leer()).capas).flat().find((c) => c.mzPlano).mzPlano.lotes;
      const movidos = pa.flatMap((L, i) => L.map((p, j) => [p, pd[i][j]])).filter(([p, q]) => q && Math.hypot(p[0] - q[0], p[1] - q[1]) > 3);
      exige(movidos.length && movidos.every(([p, q]) => Math.abs(p[1] - q[1]) > 3), "el punto verde de una división no se mueve libre (solo se desliza por la orilla)");
      // Reporte de Amar: al mover puntos salía una línea en diagonal (la orilla de la manzana se cortaba). El contorno debe cubrir a sus lotes.
      const suelo = (P) => P.map(([y, p]) => [Math.sin(y) / Math.tan(p), Math.cos(y) / Math.tan(p)]), area = (P) => Math.abs(P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
      const cps = Object.values((await leer()).capas).flat(), mzx = cps.find((c) => c.mzPlano), sumaLotes = cps.filter((c) => c.deManzana === mzx.id).reduce((s, c) => s + area(suelo(c.puntos)), 0), aMz = area(suelo(mzx.puntos));
      exige(Math.abs(aMz - sumaLotes) < sumaLotes * 0.08, "el contorno de la manzana no coincide con sus lotes (" + aMz.toFixed(3) + " vs " + sumaLotes.toFixed(3) + ")");
      exige((await n.$$("circle.mz-asa.corte:not(.esq)")).length + (await n.$$("circle.mz-asa.centro")).length >= 12, "faltan puntos para mover las esquinas de los lotes");
      const mas = await centros("circle.mz-mas"); exige(mas.length >= 4, "la manzana del plano no tiene «+» en la orilla");
      await n.mouse.move(mas[0][0], mas[0][1]); await n.mouse.down(); await n.mouse.move(mas[0][0], mas[0][1] - 15, { steps: 6 }); await n.mouse.up(); await n.waitForTimeout(2500);
      capas = Object.values((await leer()).capas).flat(); mzc = capas.find((c) => c.mzPlano);
      exige(mzc.mzPlano.ctrl.length === 5, "el «+» no agregó un punto para doblar la manzana");
      // Igual que la manzana normal: redondear esquinas y curvar con las manijas rojas (en «Curvas»; en «Lotes» no salen)
      exige(!(await n.$$("circle.mz-asa.curva")).length, "en «Lotes» salen las manijas rojas encima de los puntos verdes");
      await n.click('[data-mz-modo="curvas"]'); await n.waitForTimeout(500);
      exige(!(await n.$$("circle.mz-asa.corte")).length && !(await n.$$("circle.mz-mas")).length, "en «Curvas» siguen los puntos verdes y los «+»");
      exige((await n.$$("circle.mz-asa.curva")).length >= 8 && (await n.$$("circle.mz-asa.radio")).length === 4, "la manzana del plano no tiene manijas de curva y aros de esquina");
      let previo = JSON.stringify((await lotes7()).map((c) => c.puntos));
      await n.click("[data-mzp-esquinas]"); await n.waitForTimeout(2500);
      capas = Object.values((await leer()).capas).flat(); mzc = capas.find((c) => c.mzPlano);
      exige(mzc.mzPlano.ctrl.slice(0, 4).every((k) => k.r > 0) && JSON.stringify((await lotes7()).map((c) => c.puntos)) !== previo, "«Redondear las 4 esquinas» no redondeó la manzana");
      const cur = (await centros("circle.mz-asa.curva")).filter((p) => p[0] > st[0] + 20 && p[0] < st[0] + st[2] - 20 && p[1] > st[1] + 20 && p[1] < st[1] + st[3] - 20);
      exige(cur.length, "no hay manijas de curva a la vista");
      await n.mouse.move(cur[0][0], cur[0][1]); await n.mouse.down(); await n.mouse.move(cur[0][0] - 20, cur[0][1] + 20, { steps: 8 }); await n.mouse.up(); await n.waitForTimeout(2500);
      capas = Object.values((await leer()).capas).flat(); mzc = capas.find((c) => c.mzPlano);
      exige(mzc.mzPlano.ctrl.some((k) => k.h && (k.h[0] || k.h[1])), "la manija roja no curvó la orilla");
      // «Soltar los lotes»: la manzana se quita y los 9 quedan sueltos
      await n.click("[data-mzp-soltar]"); await n.waitForTimeout(2500);
      capas = Object.values((await leer()).capas).flat();
      exige(!capas.some((c) => c.mzPlano) && capas.filter((c) => c.lote && c.lote.manzana === "7" && !c.deManzana).length === 9, "«Soltar los lotes» no dejó los 9 lotes sueltos");
      exige(lotes.map((c) => +c.lote.numero).sort((a, b) => a - b).join() === "1,2,3,4,5,6,7,8,9", "los lotes no quedaron numerados del 1 al 9");
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await n.context().close();
    }, a);

    // 5. Los errores de JavaScript de todas las páginas
    // Reporte de Amar (Las Alamedas, nov 2026): AutoCAD exporta letras como «MZA XXX» y las cotas dibujadas con
    // líneas. Pasaban encima de los lotes y la herramienta los armaba «mordidos» con la forma de las letras.
    // Además cada plano trae su calificación, para que el usuario sepa si su PDF sirve antes de culpar a Mozari.
    await paso("Plano de referencia: las letras dibujadas con líneas no cortan los lotes y el PDF trae su calificación", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Letras en el plano");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      const L = (pts, c, w) => '<polyline fill="none" stroke="' + (c || "#000") + '" stroke-width="' + (w || 1.5) + '" points="' + pts.map((p) => p.join(",")).join(" ") + '"/>';
      const P = (pts, c) => L(pts.concat([pts[0]]), c, 1);
      // Manzana de 2 filas × 4 lotes (lotes de 150 × 150)
      let svg = '<svg width="800" height="500" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="500" fill="#fff"/>' +
        L([[100, 100], [700, 100], [700, 400], [100, 400], [100, 100]]) + L([[100, 250], [700, 250]]) + [250, 400, 550].map((x) => L([[x, 100], [x, 400]])).join("");
      // «MZA» en letras de contorno (como el SHX de AutoCAD), en café, encima de la división entre el lote 2 y el 3 y de la del 3 y el 4
      const letra = (x, y, f) => f.map((poly) => P(poly.map(([a, b]) => [x + a * 0.4, y + b * 0.4]), "#CD6928")).join(""); // letras de 24 px en lotes de 150
      const M = [[[0, 60], [0, 0], [12, 0], [27, 30], [42, 0], [54, 0], [54, 60], [44, 60], [44, 20], [27, 50], [10, 20], [10, 60]]];
      const Z = [[[0, 0], [50, 0], [50, 10], [14, 50], [50, 50], [50, 60], [0, 60], [0, 50], [36, 10], [0, 10]]];
      const A = [[[0, 60], [22, 0], [34, 0], [56, 60], [44, 60], [39, 46], [17, 46], [12, 60]], [[20, 36], [36, 36], [28, 12]]];
      svg += letra(390, 165, M) + letra(430, 165, Z) + letra(540, 165, A);
      // Cotas en rojo: numeritos dibujados con rayitas junto a cada lote
      for (let k = 0; k < 8; k++) { const x = 120 + (k % 4) * 150, y = k < 4 ? 112 : 388; svg += L([[x, y], [x + 6, y], [x + 6, y + 8], [x, y + 8], [x, y]], "#f00", 0.6) + L([[x + 10, y], [x + 16, y + 8]], "#f00", 0.6); }
      svg += "</svg>";
      const hoja = await navegador.newPage(); await hoja.setContent('<!doctype html><html><body style="margin:0">' + svg + "</body></html>");
      const pdf = await hoja.pdf({ width: "800px", height: "500px", printBackground: true }); await hoja.close();
      await n.click("#ref-boton"); await n.waitForTimeout(400);
      await n.setInputFiles("#ref-archivo2", { name: "manzana-con-letras.pdf", mimeType: "application/pdf", buffer: pdf });
      let ancho = 0; for (let i = 0; i < 25 && !ancho; i++) { await n.waitForTimeout(600); ancho = await n.$eval("#ref-img", (e) => (e.hidden ? 0 : e.naturalWidth)); }
      exige(ancho > 500, "el PDF no se pudo ver");
      await n.waitForTimeout(3000);
      exige(/Plano bueno/.test(await n.textContent("#ref-calidad")) && (await n.isVisible("#ref-calidad")), "el plano vectorial no salió calificado como bueno");
      // Con la apariencia clara, los botones de la ventanita (que siempre es oscura) se siguen leyendo
      const luz = () => n.evaluate(() => { const m = getComputedStyle(document.getElementById("ref-ajustar")).color.match(/\d+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; });
      await n.evaluate(() => { const r = document.getElementById("tema-rango"); r.value = 100; r.dispatchEvent(new Event("input")); }); await n.waitForTimeout(200);
      const luzClaro = await luz();
      await n.evaluate(() => { const r = document.getElementById("tema-rango"); r.value = 0; r.dispatchEvent(new Event("input")); }); await n.waitForTimeout(200);
      exige(luzClaro > 0.6, "con la apariencia clara, los botones del plano casi no se leen (luz " + luzClaro.toFixed(2) + ")");
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "560px"; p.style.height = "420px"; });
      await pasarGuias(n); await n.click("#ref-ajustar"); await n.click("#ref-lotes"); await n.waitForTimeout(500); await pasarGuias(n); await n.waitForTimeout(300);
      const aPant = (x, y) => n.evaluate(([x, y]) => { const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.getElementById("ref-lienzo").style.transform), v = document.getElementById("ref-vista").getBoundingClientRect(); return [v.x + +m[1] + x * +m[3], v.y + +m[2] + y * +m[3]]; }, [x, y]);
      const k = ancho / 800, [ax, ay] = await aPant(80 * k, 80 * k), [bx, by] = await aPant(720 * k, 420 * k);
      await n.mouse.move(ax, ay); await n.mouse.down(); await n.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 6 }); await n.mouse.move(bx, by, { steps: 6 }); await n.mouse.up();
      let info = ""; for (let i = 0; i < 20 && !/elegid|No /.test(info); i++) { await n.waitForTimeout(400); info = await n.textContent("#ref-lotes-info"); }
      exige(/^8 lotes elegidos/.test(info), "las letras encima cambiaron los lotes: se esperaban 8 (" + info + ")");
      exige(/Ignoré los textos/.test(info), "no avisó que ignoró los textos dibujados con líneas (" + info + ")");
      // Cada lote salió cuadrado (4 esquinas), no «mordido» con la forma de las letras
      const esquinas = await n.$$eval("#ref-sel path.lf.si", (l) => l.map((e) => (e.getAttribute("d").match(/L/g) || []).length + 1));
      exige(esquinas.length === 8 && esquinas.every((q) => q === 4), "algún lote salió mordido por las letras: " + JSON.stringify(esquinas));
      const capt = (nom) => (process.env.CAPTURAS ? n.screenshot({ path: path.join(process.env.CAPTURAS, nom + ".png") }) : null);
      await capt("plano-bueno");
      // Un plano que es imagen (escaneado) se califica «Solo guía» y lo explica
      // (la «foto» se hace pintando el mismo dibujo en un canvas: sin captura de pantalla, que falla en la revisión completa)
      const png = await n.evaluate((svg) => new Promise((ok) => { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = 800; c.height = 500; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 800, 500); g.drawImage(im, 0, 0); ok(c.toDataURL("image/png")); }; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); }), svg);
      const foto = await navegador.newPage(); await foto.setContent('<!doctype html><html><body style="margin:0"><img src="' + png + '" style="width:800px;height:500px;display:block"></body></html>');
      const escaneado = await foto.pdf({ width: "800px", height: "500px", printBackground: true }); await foto.close();
      await n.setInputFiles("#ref-archivo", { name: "escaneado.pdf", mimeType: "application/pdf", buffer: escaneado });
      let cal = ""; for (let i = 0; i < 25 && !/guía/.test(cal); i++) { await n.waitForTimeout(600); cal = await n.textContent("#ref-calidad").catch(() => ""); }
      exige(/Solo guía/.test(cal), "un PDF escaneado no salió como «Solo guía» (" + cal + ")");
      // Al cambiar de plano no se queda la selección del anterior (ni números ni esquinas ni el texto)
      exige(/^Arrastra un recuadro/.test(await n.textContent("#ref-lotes-info")) && !(await n.$$("#ref-sel text, #ref-sel path, #ref-sel g")).length, "al cambiar de plano se quedó la selección del plano anterior");
      await n.waitForTimeout(800); await capt("plano-guia");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Lección de El Mirador (nov 2026): los lotes que salen del PDF se colocan DESPUÉS de los puntos que ya había
    // (hotspot, punto de interés, texto en 3D). Así fue como el iPhone se quedó sin memoria. Esta prueba hace el
    // camino completo del usuario con la herramienta del PDF y revisa el tour publicado en un iPhone.
    await paso("Lotes del PDF colocados después de un punto en 3D: en el tour de iPhone van abajo y sin capas pesadas", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "PDF después de un punto");
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      // 1) Primero un texto en 3D en la vista inicial (como el hotspot de El Mirador)
      const d = await leer(), esc = d.proyecto.escenaInicial || d.escenas[0].id;
      d.capas = d.capas || {}; d.capas[esc] = [{ id: "punto-antes", tipo: "texto", nombre: "Texto", visible: true, en3d: true, yaw: 0, pitch: 0, texto: "Ventas", tamano: 18, peso: 600, color: "#FFFFFF", fondo: { activo: false, color: "#0B0B0B" } }];
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudo poner el texto en 3D");
      await n.reload(); await n.waitForTimeout(3000); await cerrarGuia(n);
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(600);
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      // 2) Mirar hacia el suelo, subir el PDF con letras y cotas encima, y elegir la manzana
      const st = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      const [cx, cy] = [st[0] + st[2] / 2, st[1] + st[3] / 2];
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      const L = (pts, c, w) => '<polyline fill="none" stroke="' + (c || "#000") + '" stroke-width="' + (w || 1.5) + '" points="' + pts.map((p) => p.join(",")).join(" ") + '"/>';
      const letra = (x, y, f) => f.map((poly) => L(poly.concat([poly[0]]).map(([a, b]) => [x + a * 0.4, y + b * 0.4]), "#CD6928", 1)).join("");
      const svg = '<svg width="800" height="500" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="500" fill="#fff"/>' +
        L([[100, 100], [700, 100], [700, 400], [100, 400], [100, 100]]) + L([[100, 250], [700, 250]]) + [250, 400, 550].map((x) => L([[x, 100], [x, 400]])).join("") +
        letra(390, 165, [[[0, 60], [0, 0], [12, 0], [27, 30], [42, 0], [54, 0], [54, 60], [44, 60], [44, 20], [27, 50], [10, 20], [10, 60]]]) +
        letra(540, 165, [[[0, 60], [22, 0], [34, 0], [56, 60], [44, 60], [39, 46], [17, 46], [12, 60]], [[20, 36], [36, 36], [28, 12]]]) + "</svg>";
      const hoja = await navegador.newPage(); await hoja.setContent('<!doctype html><html><body style="margin:0">' + svg + "</body></html>");
      const pdf = await hoja.pdf({ width: "800px", height: "500px", printBackground: true }); await hoja.close();
      await n.click("#ref-boton"); await n.waitForTimeout(400);
      await n.setInputFiles("#ref-archivo2", { name: "manzana.pdf", mimeType: "application/pdf", buffer: pdf });
      let ancho = 0; for (let i = 0; i < 25 && !ancho; i++) { await n.waitForTimeout(600); ancho = await n.$eval("#ref-img", (e) => (e.hidden ? 0 : e.naturalWidth)); }
      exige(ancho > 500, "el PDF no se pudo ver");
      await n.waitForTimeout(3000);
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "560px"; p.style.height = "420px"; });
      await pasarGuias(n); await n.click("#ref-ajustar"); await n.click("#ref-lotes"); await n.waitForTimeout(500); await pasarGuias(n); await n.waitForTimeout(300);
      const aPant = (x, y) => n.evaluate(([x, y]) => { const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.getElementById("ref-lienzo").style.transform), v = document.getElementById("ref-vista").getBoundingClientRect(); return [v.x + +m[1] + x * +m[3], v.y + +m[2] + y * +m[3]]; }, [x, y]);
      const k = ancho / 800, [ax, ay] = await aPant(80 * k, 80 * k), [bx, by] = await aPant(720 * k, 420 * k);
      await n.mouse.move(ax, ay); await n.mouse.down(); await n.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 6 }); await n.mouse.move(bx, by, { steps: 6 }); await n.mouse.up();
      let info = ""; for (let i = 0; i < 20 && !/elegid|No /.test(info); i++) { await n.waitForTimeout(400); info = await n.textContent("#ref-lotes-info"); }
      exige(/^8 lotes elegidos/.test(info), "no salieron los 8 lotes del PDF (" + info + ")");
      // 3) Colocar en la esfera: las 4 esquinas en el suelo
      await n.fill("#ref-mz", "1");
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "300px"; p.style.height = "230px"; });
      await n.click("#ref-colocar"); await n.waitForTimeout(300);
      for (const [x, y] of [[0.4, 0.5], [0.9, 0.5], [0.9, 0.9], [0.4, 0.9]]) { await n.mouse.click(st[0] + st[2] * x, st[1] + st[3] * y); await n.waitForTimeout(250); }
      await n.waitForTimeout(3000);
      const lista = (await leer()).capas[esc] || [], iLotes = lista.map((c, i) => (c.tipo === "poligono" && c.lote ? i : -1)).filter((i) => i >= 0);
      console.log("    en la esfera: " + lista.map((c) => c.tipo + (c.lote ? "·lote" : "")).join(", "));
      exige(iLotes.length === 8, "no se colocaron los 8 lotes en la esfera (" + iLotes.length + ")");
      exige(lista.findIndex((c) => c.id === "punto-antes") < Math.min(...iLotes), "los lotes no quedaron creados después del texto (no es el caso de El Mirador)");
      // 4) Publicar y abrirlo en un iPhone
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      await n.context().close();
      const m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      await m.goto(TOURS + "/" + id + "/"); await m.waitForTimeout(5000);
      const r = await m.evaluate(() => {
        const hijos = [...document.querySelectorAll(".capas > *")];
        const pols = hijos.map((e, i) => (e.classList.contains("cp-poligono") ? i : -1)).filter((i) => i >= 0);
        const puntos = hijos.map((e, i) => (e.classList.contains("cp") && !e.classList.contains("cp-poligono") ? i : -1)).filter((i) => i >= 0);
        return { pols: pols.length, puntos: puntos.length, ultimoPol: Math.max(...pols), primerPunto: Math.min(...puntos) };
      });
      exige(r.pols >= 8 && r.puntos === 1, "en el tour no se ven los 8 lotes y el texto (" + JSON.stringify(r) + ")");
      exige(r.ultimoPol < r.primerPunto, "un lote del PDF quedó encima del texto en 3D: " + JSON.stringify(r));
      const cp = await capasPesadas(m);
      console.log("    capas grandes en el iPhone: " + JSON.stringify(cp));
      exige(cp.n <= MAX_CAPAS_GRANDES, "demasiadas capas de pantalla completa para un iPhone: " + JSON.stringify(cp));
      exige(!m.errs.length, "errores en el iPhone: " + m.errs.join(" | ").slice(0, 160));
      await m.context().close();
    });
    // Pasó con Amar en El Mirador (nov 2026): se fue a otra app y la música del tour siguió sonando de fondo
    await paso("La música del tour se pausa al irse a otra app y sigue al regresar (no se queda sonando)", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Tour con música");
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500);
      await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(500);
      const sr = 8000, k = sr * 20, wav = Buffer.alloc(44 + k * 2); // 20 s de un tono suave
      wav.write("RIFF", 0); wav.writeUInt32LE(36 + k * 2, 4); wav.write("WAVE", 8); wav.write("fmt ", 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
      wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(k * 2, 40);
      for (let i = 0; i < k; i++) wav.writeInt16LE(Math.round(Math.sin(i / 8) * 1500), 44 + i * 2);
      await n.setInputFiles("#m-archivo", { name: "fondo.wav", mimeType: "audio/wav", buffer: wav }); await n.waitForTimeout(3500);
      const id = await idTour(n);
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      await n.context().close();
      const t = await pagina(null);
      await t.addInitScript(() => { window.__medios = []; const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); return p.apply(this, arguments); }; });
      await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(4000);
      await t.mouse.click(700, 450); await t.waitForTimeout(1500); // la música empieza con el primer toque
      const sonando = () => t.evaluate(() => (window.__medios || []).some((m) => !m.paused));
      exige(await sonando(), "la música no empezó al tocar el tour");
      const ver = (e) => t.evaluate((e) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => e }); document.dispatchEvent(new Event("visibilitychange")); }, e);
      await ver("hidden"); await t.waitForTimeout(300);
      exige(!(await sonando()), "al irse a otra app la música se quedó sonando de fondo");
      await ver("visible"); await t.waitForTimeout(800);
      exige(await sonando(), "al regresar al tour la música no siguió");
      // Si el cliente la silenció con el botón, al irse y regresar se queda callada
      await t.click('[data-sk="musica"]'); await t.waitForTimeout(400);
      exige(!(await sonando()), "el botón de música no la silenció");
      await ver("hidden"); await t.waitForTimeout(200); await ver("visible"); await t.waitForTimeout(800);
      exige(!(await sonando()), "la música silenciada volvió a sonar al regresar al tour");
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 200));
      await t.context().close();
    });
    // Pedido de Amar (nov 2026): los audios no arrancaban al pasar el tour. Los navegadores no dejan sonar sin un toque;
    // al abrir se pregunta «Activar sonido / Sin sonido». En iPhone soltar un arrastre no cuenta: se sigue esperando.
    await paso("Sonido al abrir: pregunta «Activar sonido / Sin sonido», «Sin sonido» se respeta y un arrastre no la deja muda", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Tour con sonido");
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500);
      await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(500);
      exige(await n.isChecked("#m-preguntar"), "«Preguntar al abrir» no viene prendido");
      await n.setInputFiles("#m-archivo", { name: "fondo.wav", mimeType: "audio/wav", buffer: wavPrueba(20) }); await n.waitForTimeout(3500);
      const id = await idTour(n);
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      // Un navegador que no deja sonar sin un toque de verdad (como Safari): play() falla hasta que el visitante toca
      const visitante = async () => {
        const t = await pagina(null);
        await t.addInitScript(() => {
          window.__medios = []; window.__toque = false; const p = HTMLMediaElement.prototype.play; // la prueba dice cuándo un toque «cuenta»
          HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); if (!window.__toque) return Promise.reject(new DOMException("sin toque", "NotAllowedError")); return p.apply(this, arguments); };
        });
        await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(5000);
        return t;
      };
      const sonando = (t) => t.evaluate(() => (window.__medios || []).some((m) => !m.paused));
      // 1. Sale el aviso y «Sin sonido» se respeta aunque después toque la esfera
      let t = await visitante();
      exige(await t.isVisible(".son-pide"), "al abrir el tour no salió el aviso «Activar sonido / Sin sonido»");
      if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "sonido-aviso.png") });
      await t.evaluate(() => { window.__toque = true; }); await t.click('.son-pide [data-son="no"]'); await t.waitForTimeout(800);
      exige(!(await t.isVisible(".son-pide")) && !(await sonando(t)), "«Sin sonido» no cerró el aviso o sonó la música");
      await t.mouse.click(700, 450); await t.waitForTimeout(1200);
      exige(!(await sonando(t)), "después de «Sin sonido», tocar la esfera prendió la música");
      await t.click('[data-sk="musica"]'); await t.waitForTimeout(800);
      exige(await sonando(t), "el botón de música no la prendió después de «Sin sonido»");
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 200));
      await t.context().close();
      // 2. «Activar sonido» suena
      t = await visitante();
      await t.evaluate(() => { window.__toque = true; }); await t.click('.son-pide [data-son="si"]'); await t.waitForTimeout(1000);
      exige(await sonando(t) && !(await t.isVisible(".son-pide")), "«Activar sonido» no prendió la música");
      await t.context().close();
      // 3. Sin contestar: un arrastre (que no cuenta como toque) no la deja muda para siempre; el siguiente toque sí suena
      t = await visitante();
      await t.mouse.move(500, 500); await t.mouse.down(); await t.mouse.move(650, 520, { steps: 6 }); await t.mouse.up(); await t.waitForTimeout(600);
      exige(!(await sonando(t)), "la prueba esperaba que el arrastre no contara como toque");
      await t.evaluate(() => { window.__toque = true; }); await t.mouse.click(700, 450); await t.waitForTimeout(1200);
      exige(await sonando(t), "después de arrastrar la esfera, el siguiente toque ya no prendió la música (se rendía al primero)");
      exige(!(await t.isVisible(".son-pide")), "el aviso se quedó aunque ya suena la música");
      await t.context().close();
      // 4. Apagado en Proyecto → Música: no pregunta
      await n.click("#m-preguntar"); await n.waitForTimeout(1200);
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar otra vez");
      t = await visitante();
      exige(!(await t.isVisible(".son-pide")), "con «Preguntar al abrir» apagado salió el aviso");
      await t.context().close();
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Reporte de un usuario (nov 2026): con el piloto automático el celular se bloqueaba a media visita (con un video no pasa)
    // y pidió un botón para empezar el recorrido otra vez, sobre todo cuando lleva audio
    await paso("Piloto automático: la pantalla no se apaga mientras corre y su aviso repite el recorrido con el audio", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Repetir piloto");
      await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500);
      await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(500);
      await n.setInputFiles("#m-archivo", { name: "voz.wav", mimeType: "audio/wav", buffer: wavPrueba(40) }); await n.waitForTimeout(4000);
      const id = await idTour(n);
      const d = await n.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), id);
      const e = d.escenas.find((x) => x.id === (d.proyecto.escenaInicial || d.escenas[0].id)), y0 = (e.vista || {}).yaw || 0;
      e.piloto = { activo: true, puntos: [{ yaw: y0 + 1.2, pitch: 0.1, fov: 1.3, viaje: 1.5, pausa: 0.5 }], alTerminar: "detener", siguiente: "", reanudar: 8 };
      d.proyecto.presentacion = { activa: false };
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se guardó el piloto");
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      const t = await pagina(null, { viewport: { width: 1100, height: 700 } });
      await t.addInitScript(() => { // pantalla despierta (Wake Lock) de mentiras para contar cuándo se pide y se suelta
        window.__wl = { pedidos: 0, activos: 0 }; window.__medios = [];
        const p = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); return p.apply(this, arguments); };
        const wl = { request: () => { window.__wl.pedidos++; window.__wl.activos++; let suelto = false; const ls = [];
          return Promise.resolve({ type: "screen", get released() { return suelto; }, release() { if (!suelto) { suelto = true; window.__wl.activos--; ls.forEach((f) => f()); } return Promise.resolve(); }, addEventListener(k, f) { if (k === "release") ls.push(f); }, removeEventListener() {} }); } };
        try { Object.defineProperty(Navigator.prototype, "wakeLock", { configurable: true, get: () => wl }); } catch (e) { /* nada */ }
      });
      await t.goto(TOURS + "/" + id + "/");
      await t.waitForFunction(() => { const c = document.getElementById("pv-carga"); return c && c.hidden; }, null, { timeout: 30000 });
      if (await t.isVisible('.son-pide [data-son="si"]')) { await t.click('.son-pide [data-son="si"]'); await t.waitForTimeout(500); }
      const estado = () => t.evaluate(() => {
        const pil = [...document.querySelectorAll(".sk-pil[data-piloto]")].find((x) => !x.hidden), m = (window.__medios || []).find((x) => /voz|musica|\.wav/i.test(x.currentSrc || x.src || "")) || (window.__medios || [])[0];
        return { visible: !!pil, fin: !!(pil && pil.classList.contains("fin")), texto: pil ? pil.textContent.trim() : "", rol: pil ? pil.getAttribute("role") : "", pedidos: window.__wl.pedidos, activos: window.__wl.activos, musica: m ? { t: m.currentTime, pausa: m.paused } : null };
      });
      exige((await estado()).pedidos >= 1, "con el piloto corriendo no se pidió dejar la pantalla encendida");
      await t.waitForFunction(() => document.querySelector(".sk-pil.fin:not([hidden])"), null, { timeout: 15000 }).catch(() => {});
      let s = await estado();
      if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "piloto-repetir.png") });
      console.log("    al terminar: " + JSON.stringify(s));
      exige(s.visible && s.fin && /Repetir recorrido/.test(s.texto) && s.rol === "button", "al terminar, el aviso no cambió a «Repetir recorrido»: " + JSON.stringify(s));
      exige(s.activos === 0, "al terminar el piloto, la pantalla se quedó encendida a la fuerza: " + JSON.stringify(s));
      exige(s.musica && !s.musica.pausa, "la música no estaba sonando para probar que vuelve a empezar: " + JSON.stringify(s));
      await t.evaluate(() => { const m = (window.__medios || []).find((x) => !x.paused); if (m) m.currentTime = 15; });
      await t.click(".sk-pil[data-piloto]:not([hidden])"); await t.waitForTimeout(500);
      s = await estado();
      console.log("    al tocar «Repetir recorrido»: " + JSON.stringify(s));
      exige(!s.fin && s.activos === 1, "al tocar «Repetir recorrido» no volvió a empezar el piloto con la pantalla encendida: " + JSON.stringify(s));
      exige(s.musica && s.musica.t < 3 && !s.musica.pausa, "al repetir el recorrido, la música no volvió a empezar: " + JSON.stringify(s));
      await t.waitForFunction(() => document.querySelector(".sk-pil.fin:not([hidden])"), null, { timeout: 15000 }).catch(() => {});
      s = await estado();
      exige(s.fin && s.activos === 0, "el recorrido repetido no terminó bien: " + JSON.stringify(s));
      // Con teclado también (Enter sobre el aviso)
      await t.focus(".sk-pil[data-piloto]:not([hidden])"); await t.keyboard.press("Enter"); await t.waitForTimeout(400);
      exige(!(await estado()).fin, "con Enter el aviso no repitió el recorrido");
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 200));
      await t.context().close();
      if (process.env.CAPTURAS) { // así se ve en el celular al terminar
        const c = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
        await c.goto(TOURS + "/" + id + "/"); await c.waitForFunction(() => document.querySelector(".sk-pil.fin:not([hidden])"), null, { timeout: 25000 }).catch(() => {});
        if (await c.isVisible('.son-pide [data-son="no"]')) await c.click('.son-pide [data-son="no"]');
        await c.waitForTimeout(600); await c.screenshot({ path: path.join(process.env.CAPTURAS, "piloto-repetir-cel.png") }); await c.context().close();
      }
    });
    // Reporte (nov 2026, mismo usuario): su tour encadena el piloto de esfera en esfera, con el modo presentación prendido
    await paso("Piloto encadenado entre esferas con presentación: la pantalla sigue encendida al pasar de una a otra", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Piloto encadenado"); await otraEsfera(n, "rotonda", "#9bd", "#7a6");
      const id = await idTour(n);
      const d = await n.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), id);
      exige(d.escenas.length >= 2, "el tour de prueba no tiene dos esferas");
      const [e1, e2] = d.escenas, y1 = (e1.vista || {}).yaw || 0, y2 = (e2.vista || {}).yaw || 0;
      e1.piloto = { activo: true, puntos: [{ yaw: y1 + 1, pitch: 0.1, fov: 1.3, viaje: 1.2, pausa: 0.3 }], alTerminar: "siguiente", siguiente: e2.id, reanudar: 8 };
      e2.piloto = { activo: true, puntos: [{ yaw: y2 + 1, pitch: 0.1, fov: 1.3, viaje: 1.2, pausa: 0.3 }], alTerminar: "detener", siguiente: "", reanudar: 8 };
      d.proyecto.escenaInicial = e1.id; d.proyecto.presentacion = { activa: true, segundos: 60, alTerminar: "repetir" };
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se guardó el piloto");
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      const t = await pagina(null, Object.assign({}, devices["Pixel 5"], { acceptDownloads: false }));
      await t.addInitScript(() => {
        window.__wl = { pedidos: 0, activos: 0, soltadas: 0 };
        const wl = { request: () => { window.__wl.pedidos++; window.__wl.activos++; let suelto = false; const ls = [];
          return Promise.resolve({ type: "screen", get released() { return suelto; }, release() { if (!suelto) { suelto = true; window.__wl.activos--; window.__wl.soltadas++; ls.forEach((f) => f()); } return Promise.resolve(); }, addEventListener(k, f) { if (k === "release") ls.push(f); }, removeEventListener() {} }); } };
        try { Object.defineProperty(Navigator.prototype, "wakeLock", { configurable: true, get: () => wl }); } catch (e) { /* nada */ }
      });
      await t.goto(TOURS + "/" + id + "/");
      await t.waitForFunction(() => { const c = document.getElementById("pv-carga"); return c && c.hidden; }, null, { timeout: 30000 });
      if (await t.isVisible('.son-pide [data-son="no"]')) await t.click('.son-pide [data-son="no"]');
      const nombre = () => t.evaluate(() => { const x = [...document.querySelectorAll('[data-txt="nombre"]')].find((el) => el.textContent.trim()); return x ? x.textContent.trim() : ""; });
      for (let i = 0; i < 40 && (await nombre()) !== e2.nombre; i++) await t.waitForTimeout(500);
      await t.waitForFunction(() => document.querySelector(".sk-pil.fin:not([hidden])"), null, { timeout: 15000 }).catch(() => {});
      const s = Object.assign(await t.evaluate(() => window.__wl), { nombre: await nombre(), fin: await t.isVisible(".sk-pil.fin") });
      console.log("    encadenado: " + JSON.stringify(s));
      exige(s.nombre === e2.nombre, "el piloto no pasó a la siguiente esfera: " + JSON.stringify(s));
      exige(s.pedidos >= 1 && s.soltadas === 0 && s.activos === 1, "al pasar de esfera o al terminar, la pantalla se pudo apagar (con presentación prendida debe seguir encendida): " + JSON.stringify(s));
      exige(s.fin, "el piloto de la segunda esfera no terminó en «Repetir recorrido»: " + JSON.stringify(s));
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 200));
      await t.context().close();
    });
    // Revisión de los tours publicados (14 nov 2026): 53 de 74 tenían «Agendar visita» sin enlace (al visitante le salía el
    // aviso para el dueño) y 2 tenían «wa.me/…» sin https (abría una página rota)
    await paso("Botón de contacto: sin enlace no sale en el tour publicado y «wa.me/…» se abre con https", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Contacto");
      const id = await idTour(n);
      const leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), id);
      const guardarPub = async (d) => { exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se guardó"); exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se publicó"); };
      const visitar = async () => { const t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForFunction(() => { const c = document.getElementById("pv-carga"); return c && c.hidden; }, null, { timeout: 30000 }); await t.waitForTimeout(800);
        const r = await t.evaluate(() => [...document.querySelectorAll(".sk-cta")].map((x) => ({ tag: x.tagName, href: x.getAttribute("href") || "", vis: !!x.getClientRects().length })));
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160)); await t.context().close(); return r; };
      let d = await leer(); d.skin = d.skin || {}; d.skin.cta = { mostrar: true, texto: "Agendar visita", enlace: "" }; await guardarPub(d);
      let r = await visitar();
      exige(!r.some((x) => x.vis), "sin enlace, el botón «Agendar visita» sigue en el tour publicado: " + JSON.stringify(r));
      d = await leer(); d.skin.cta.enlace = "wa.me/5214771234567"; await guardarPub(d);
      r = await visitar();
      exige(r.some((x) => x.vis && x.tag === "A" && x.href === "https://wa.me/5214771234567"), "el enlace «wa.me/…» no se abre con https: " + JSON.stringify(r));
      d = await leer(); d.skin.cta.enlace = "tel:+524771234567"; await guardarPub(d);
      r = await visitar();
      exige(r.some((x) => x.vis && x.href === "tel:+524771234567"), "un enlace de teléfono (tel:) no quedó igual: " + JSON.stringify(r));
      // En el estudio (vista previa) sin enlace sí sale, para que el dueño sepa que le falta
      d = await leer(); d.skin.cta.enlace = ""; await guardarPub(d); await n.reload(); await n.waitForTimeout(2500);
      await n.click('#nav button:has-text("Interfaz")').catch(() => {}); await n.waitForTimeout(1500);
      exige(await n.$(".sk-cta"), "en el estudio ya no sale el botón sin enlace (el dueño no sabría que le falta)");
      exige(/no sale en el tour publicado/.test(await n.textContent("body")), "el estudio no avisa que sin enlace el botón no sale publicado");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Revisión de registros (14 nov 2026): de 93 cuentas creadas en el cel solo 24 hicieron un tour. «Mándame el link a mi
    // correo» desde el cel, el recordatorio a las 24 h (se prende en el panel) y el embudo de la semana en el Panel.
    await paso("Entrada desde el celular: link a su correo, recordatorio a las 24 h a quien no hace tour y el embudo en el Panel", async () => {
      const LOG = path.join(DATOS, "worker-estudio.log"), correosA = (para) => fs.readFileSync(LOG, "utf8").split("send_email binding called").slice(1).filter((b) => b.includes("To: " + para));
      const cel = "aaa-cel-" + Date.now() + "@prueba.mx";
      const u = await pagina(cel, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      exige(await u.isVisible("#mv-mail"), "en el celular no sale «Mándame el link a mi correo»");
      if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "celular-link-correo.png"), fullPage: true });
      await u.click("#mv-mail"); await u.waitForTimeout(1500);
      const a = correosA(cel).filter((b) => /Subject: Tu link para abrir Mozari en la compu/.test(b));
      exige(a.length === 1 && /Listo/.test(await u.textContent("#mv-mail")), "el link para la compu no llegó a su correo: " + correosA(cel).length);
      await u.evaluate(() => fetch("api/yo/link-compu", { method: "POST" })); await u.waitForTimeout(500);
      exige(correosA(cel).filter((b) => /Subject: Tu link para abrir/.test(b)).length === 1, "se mandó dos veces seguidas el mismo link");
      exige(!u.errs.length, "errores en el celular: " + u.errs.join(" | ").slice(0, 160));
      await u.context().close();
      // Otra cuenta que sí hace su tour: a ella no le llega el recordatorio
      const conTour = "aab-tour-" + Date.now() + "@prueba.mx", v = await pagina(conTour);
      exige((await v.evaluate(() => fetch("api/tours", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nombre: "Mi primer tour" }) }).then((r) => r.status))) === 201, "no se pudo crear el tour");
      await v.context().close();
      // El dueño lo prende en su panel y lo corre ya (en local no se esperan 22 h)
      const n = await pagina(DUENO);
      const api = (url, op) => n.evaluate(([x, o]) => fetch(x, o).then(async (r) => ({ s: r.status, d: await r.json().catch(() => ({})) })), [url, op || {}]);
      await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(800); await pasarGuias(n);
      await n.click("#ver-cuentas"); await n.waitForTimeout(1500);
      const emb = await n.textContent(".embudo").catch(() => "");
      exige(/desde el cel/.test(emb) && /desde la compu/.test(emb) && /hicieron tour/.test(emb), "el Panel no muestra el embudo de la semana (cel vs compu): " + emb);
      await n.click('[data-dueno="novedades"]'); await n.waitForTimeout(1200);
      exige(await n.isVisible("[data-cor-recordatorio]"), "no se ve el interruptor del recordatorio");
      if (process.env.CAPTURAS) { await n.$eval("[data-cor-recordatorio]", (e) => e.closest(".cor-caja").scrollIntoView({ block: "center" })); await n.screenshot({ path: path.join(process.env.CAPTURAS, "correos-recordatorio.png") }); }
      await n.click("[data-cor-recordatorio]"); await n.waitForTimeout(1200);
      exige((await api("api/admin/correos")).d.conf.recordatorio === true, "el interruptor no prendió el recordatorio");
      for (let i = 0; i < 12 && !correosA(cel).some((b) => /Subject: .*primer tour te espera/.test(b)); i++) await api("api/admin/correos/recordatorios", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ horas: 0 }) });
      const rec = correosA(cel).filter((b) => /Subject: .*primer tour te espera/.test(b));
      exige(rec.length === 1, "a la cuenta sin tour no le llegó el recordatorio: " + rec.length);
      const h = (rec[0].match(/HTML: (\S+\.html)/) || [])[1], html = h ? fs.readFileSync(h, "utf8") : "";
      exige(/Abrir Mozari en mi compu/.test(html) && /\/baja\?t=/.test(html) && !/gratis/i.test(html), "el recordatorio no trae el botón, el link de baja o dice «gratis»");
      exige(!correosA(conTour).some((b) => /primer tour te espera/.test(b)), "le llegó el recordatorio a quien ya hizo su tour");
      await api("api/admin/correos/recordatorios", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ horas: 0 }) });
      exige(correosA(cel).filter((b) => /primer tour te espera/.test(b)).length === 1, "el recordatorio se mandó dos veces a la misma cuenta");
      await api("api/admin/correos", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ recordatorio: false }) });
      exige(!n.errs.length, "errores en el panel: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Pedido de Amar (20 nov 2026): anuncios que mandan a mozari.app; cada cuenta anota de qué anuncio llegó y el Panel
    // suma por campaña: correos, cuentas, tours y pagos. Revisión del 21 nov: en el celular «Entrar con Google» vuelve al
    // frente (con el correo al frente casi nadie entraba) y el correo queda como opción debajo.
    await paso("Anuncios → web: en el celular «Entrar con Google» al frente y el link por correo como opción; desde Instagram el anuncio viaja a Safari; la cuenta anota de qué anuncio llegó y el Panel suma por campaña", async () => {
      const LOG = path.join(DATOS, "worker-estudio.log"), correosA = (para) => fs.readFileSync(LOG, "utf8").split("send_email binding called").slice(1).filter((b) => b.includes("To: " + para));
      const sello = Date.now(), e1 = "anuncio-cel-" + sello + "@prueba.mx", e2 = "anuncio-otro-" + sello + "@prueba.mx", e2b = "anuncio-otro-google-" + sello + "@prueba.mx", e3 = "anuncio-compu-" + sello + "@prueba.mx", e4 = "anuncio-directo-" + sello + "@prueba.mx", robot = "robot-" + sello + "@prueba.mx";
      const CAMP = "?utm_source=meta&utm_medium=anuncio&utm_campaign=Video+jales+nov&utm_content=Video+1&fbclid=IwAR0abcDEF_123-xyz";
      const pide = (pg, c) => pg.evaluate(([o]) => fetch("prospecto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }).then(async (r) => ({ s: r.status, d: await r.json().catch(() => ({})) })), [c]);
      const linkDe = (b) => { const h = (b.match(/HTML: (\S+\.html)/) || [])[1], html = h ? fs.readFileSync(h, "utf8") : ""; return { html, link: (html.match(/href="(http:\/\/localhost:8787\/\?p=[a-f0-9]{20})"/) || [])[1] }; };
      // 1) En el celular, llegando del anuncio: «Entrar con Google» al frente y sin deslizar (revisión del 21 nov:
      //    con el correo al frente casi nadie entraba); debajo, «Mándame el link a mi correo» abre el campo
      const c = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
      await c.goto(ESTUDIO + "/" + CAMP); await c.waitForTimeout(1800);
      const gBtn = await c.$("#cta-compu a.btn"), gCaja = gBtn && await gBtn.boundingBox();
      exige(await c.isVisible("#cta-compu") && /Entrar con Google/.test(await c.textContent("#cta-compu")) && !(await c.isVisible("#cta-cel")) && await c.isVisible("#cel-pedir"), "en el celular la portada no tiene «Entrar con Google» al frente con «Mándame el link a mi correo» abajo");
      exige(gCaja && gCaja.y + gCaja.height <= 844, "en el celular «Entrar con Google» no se ve sin deslizar: " + JSON.stringify(gCaja));
      exige((await c.getAttribute("#final-entrar", "href")) === "entrar" && /Google/.test(await c.textContent("#final-entrar")), "el botón de abajo del celular ya no lleva a «Entrar con Google»");
      exige(!/\bgratis\b/i.test(await c.textContent(".tarjeta-hero")), "la portada del celular dice «gratis»");
      if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "portada-celular-google.png") });
      await c.click("#cel-pedir"); await c.waitForTimeout(300);
      exige(await c.isVisible("#cta-cel") && await c.isVisible("#cel-correo") && !(await c.isVisible("#cta-compu")), "«Mándame el link a mi correo» no abre el campo del correo");
      if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "portada-celular-correo.png") });
      await c.fill("#cel-correo", "sin-arroba"); await c.click("#cel-enviar"); await c.waitForTimeout(300);
      exige(await c.isVisible("#cel-error") && !(await c.isVisible("#cel-listo")), "un correo mal escrito no avisa");
      await c.fill("#cel-correo", e1); await c.click("#cel-enviar"); await c.waitForSelector("#cel-listo:not([hidden])", { timeout: 8000 });
      const listo = await c.textContent("#cel-listo");
      exige(/Revisa tu correo/.test(listo) && listo.includes(e1) && !(await c.isVisible("#cta-cel")), "después de dejar el correo no dice que ya se mandó: " + listo);
      if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "portada-celular-listo.png") });
      const m1 = correosA(e1).filter((b) => /Subject: Tu link para abrir Mozari en la compu/.test(b));
      exige(m1.length === 1, "el link para la compu no llegó al correo que dejó: " + correosA(e1).length);
      const c1 = linkDe(m1[0]);
      exige(c1.link && /\/baja\?t=/.test(c1.html) && !/gratis/i.test(c1.html) && /cuenta de prueba/i.test(c1.html) && !/misma cuenta/.test(c1.html), "el correo no trae su link, el de baja, o habla de una cuenta que aún no tiene");
      // El mismo correo otra vez: ya tiene su link. Un robot (campo escondido lleno) o una página ajena: no se manda nada.
      const rep = await pide(c, { correo: e1, tiempo: 5000 });
      exige(rep.s === 200 && correosA(e1).length === 1, "se mandó dos veces el link al mismo correo");
      const tr = await pide(c, { correo: robot, sitio: "http://spam.example", tiempo: 5000 });
      exige(tr.s === 200 && !correosA(robot).length, "la trampa de robots dejó pasar un correo");
      const aj = await fetch(ESTUDIO + "/prospecto", { method: "POST", headers: { "content-type": "application/json", origin: "https://otro.sitio" }, body: JSON.stringify({ correo: robot }) });
      exige(aj.status === 403 && !correosA(robot).length, "aceptó un pedido desde otra página: " + aj.status);
      exige((await pide(c, { correo: e2, tiempo: 5000 })).s === 200, "no aceptó un segundo correo");
      // el registro del servidor de pruebas a veces se escribe medio segundo después (en la revisión completa fallaba por eso)
      let c2 = { link: null }; for (let i = 0; i < 16 && !c2.link; i++) { c2 = linkDe(correosA(e2)[0] || ""); if (!c2.link) await c.waitForTimeout(500); }
      exige(c2.link && c2.link !== c1.link, "el segundo correo no trae su propio link");
      exige(!c.errs.length, "errores en la portada del celular: " + c.errs.join(" | ").slice(0, 160));
      await c.context().close();
      // 1b) Desde Instagram: «Entrar con Google» pide abrir en Safari y ese link se lleva el anuncio; en Safari, /entrar
      //     lo anota antes de ir a Google (allá no estaba la cookie de Instagram)
      const IG = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 345.0.0.32.97 (iPhone14,5; iOS 17_5; es_MX)";
      const SF = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
      const ig = await pagina(null, Object.assign({}, devices["iPhone 13"], { userAgent: IG, acceptDownloads: false }));
      await ig.goto(ESTUDIO + "/" + CAMP); await ig.waitForTimeout(1200);
      await ig.click("#cta-compu a.btn"); await ig.waitForSelector("#abrir", { timeout: 8000 });
      const haciaSafari = (await ig.getAttribute("#abrir", "href")) || "";
      exige(/^x-safari-http:\/\/localhost:8787\/entrar\?/.test(haciaSafari) && /utm_campaign=Video\+jales\+nov/.test(haciaSafari) && /utm_content=Video\+1/.test(haciaSafari) && /fbclid=IwAR0abcDEF_123-xyz/.test(haciaSafari), "el link para abrir en Safari no se lleva el anuncio: " + haciaSafari.slice(0, 160));
      await ig.context().close();
      const sf = await fetch(haciaSafari.replace(/^x-safari-/, ""), { headers: { "user-agent": SF }, redirect: "manual" });
      const galletas = sf.headers.getSetCookie().join("\n");
      exige(sf.status === 302 && /accounts\.google\.com/.test(sf.headers.get("location") || "") && /mz_origen=[^;]*Video%20jales%20nov/.test(galletas), "en Safari /entrar no anotó el anuncio antes de ir a Google: " + sf.status + " " + galletas.slice(0, 120));
      // 2) En la compu, con el mismo correo que dejó (sin cookie del celular): su cuenta hereda la campaña
      const a = await pagina(e1);
      exige((await a.evaluate(() => fetch("api/tours", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nombre: "Tour del anuncio" }) }).then((r) => r.status))) === 201, "no se pudo crear el tour");
      await a.context().close();
      // 3) Otro abre su link en la compu y entra con un correo de Google distinto: hereda la campaña por el link
      const b = await pagina(null);
      await b.goto(c2.link); await b.waitForTimeout(700);
      exige(await b.isVisible("#cta-compu") && !(await b.isVisible("#cta-cel")), "en la compu la portada debe seguir con «Entrar con Google»");
      await b.goto(ESTUDIO + "/entrar?dev=" + encodeURIComponent(e2b)); await b.waitForTimeout(2000);
      await b.context().close();
      // 4) En la compu desde un link de campaña; luego vuelve desde otra página sin campaña: se queda la campaña
      const g = await pagina(null);
      await g.goto(ESTUDIO + "/?utm_source=google&utm_campaign=Busqueda+tours"); await g.waitForTimeout(400);
      await g.goto(ESTUDIO + "/", { referer: "https://www.youtube.com/watch?v=1" }); await g.waitForTimeout(400);
      await g.goto(ESTUDIO + "/entrar?dev=" + encodeURIComponent(e3)); await g.waitForTimeout(2000);
      await g.context().close();
      // 5) Uno que entra directo, sin link de nadie
      await (await pagina(e4)).context().close();
      // Los links cortos (/planes) no pierden la campaña
      const corto = await fetch(ESTUDIO + "/planes?utm_source=meta&utm_campaign=x", { redirect: "manual" });
      exige(corto.status === 302 && /\/\?utm_source=meta&utm_campaign=x#planes$/.test(corto.headers.get("location") || ""), "el link corto /planes perdió la campaña: " + corto.headers.get("location"));
      // 6) El Panel de dueño: cada cuenta con su origen y la tabla por campaña
      const n = await pagina(DUENO);
      const cuentas = (await n.evaluate(() => fetch("api/admin/cuentas").then((r) => r.json()))).cuentas, de = (e) => (cuentas.find((x) => x.email === e) || {}).origen;
      exige(de(e1) && de(e1).campana === "Video jales nov" && de(e1).fuente === "meta" && de(e1).anuncio === "Video 1" && de(e1).correo === true && de(e1).clic === undefined, "la cuenta del celular no heredó su anuncio: " + JSON.stringify(de(e1)));
      exige(de(e2b) && de(e2b).campana === "Video jales nov" && de(e2b).correo === true, "quien abrió su link con otro correo no heredó el anuncio: " + JSON.stringify(de(e2b)));
      exige(de(e3) && de(e3).fuente === "google" && de(e3).campana === "Busqueda tours" && !de(e3).correo, "la cuenta de la compu no guardó su campaña (o la pisó una visita sin campaña): " + JSON.stringify(de(e3)));
      exige(!de(e4), "una cuenta que entró directo quedó con origen: " + JSON.stringify(de(e4)));
      await n.click("#ver-cuentas"); await n.waitForSelector("#camp-lista", { timeout: 30000 });
      const fv = await n.$$eval("#camp-lista .camp-fila:not(.cab)", (l) => l.map((f) => [...f.children].map((x) => x.textContent.trim())));
      // La tabla de campañas no se mezcla con la de cuentas (sus filtros y su vista de celular cuentan renglones de cuentas)
      exige(!(await n.$("#campanas table")) && (await n.$$("#cuentas table")).length === 1, "la tabla de campañas se mezcla con la tabla de cuentas");
      const video = fv.find((f) => /Video jales nov/.test(f[0])), bus = fv.find((f) => /Busqueda tours/.test(f[0])), dir = fv.find((f) => /Entraron directo/.test(f[0]));
      exige(video && video[1] === "2" && video[2] === "2" && /^1/.test(video[3]) && /^0/.test(video[4]) && /Meta/.test(video[0]) && /Video 1/.test(video[0]), "la tabla no suma bien la campaña del video (2 correos, 2 cuentas, 1 con tour): " + JSON.stringify(video));
      exige(bus && bus[1] === "—" && bus[2] === "1" && /Google/.test(bus[0]), "la tabla no trae la campaña de Google: " + JSON.stringify(bus));
      exige(dir && +dir[2] >= 1, "la tabla no cuenta a quienes entraron directo: " + JSON.stringify(dir));
      // «Ver los correos»: quién dejó su correo, de qué anuncio y si ya creó su cuenta (el del robot no está)
      exige(/Ver los correos \(2\)/.test(await n.textContent("#camp-ver-correos")), "el botón no dice cuántos correos hay: " + (await n.textContent("#camp-ver-correos").catch(() => "")));
      await n.click("#camp-ver-correos"); await n.waitForSelector("#camp-correos:not([hidden]) .camp-correo", { timeout: 8000 });
      const lc = await n.$$eval("#camp-correos .camp-correo", (l) => l.map((f) => [...f.children].map((x) => x.textContent.trim())));
      const f1 = lc.find((f) => f[0] === e1), f2 = lc.find((f) => f[0] === e2);
      exige(lc.length === 2 && f1 && f2 && /Video 1/.test(f1[2]) && /Ya creó su cuenta/.test(f1[3]) && /Ya creó su cuenta/.test(f2[3]) && !lc.some((f) => f[0] === robot), "la lista de correos no trae a quienes dejaron su correo con su anuncio: " + JSON.stringify(lc));
      exige(await n.isVisible("#camp-copiar") && (await n.getAttribute("#camp-correos", "data-correos")).split(", ").sort().join() === [e1, e2].sort().join(), "«Copiar correos» no lleva las direcciones");
      if (process.env.CAPTURAS) { await n.$eval("#campanas", (e) => e.scrollIntoView({ block: "center" })); await n.screenshot({ path: path.join(process.env.CAPTURAS, "panel-campanas.png") }); }
      await n.click("#camp-ver-correos"); await n.waitForTimeout(200);
      exige(!(await n.isVisible("#camp-correos")) && /Ver los correos \(2\)/.test(await n.textContent("#camp-ver-correos")), "la lista de correos no se oculta");
      // Solo el dueño puede pedir esa lista
      const otro = await pagina(e4);
      const sinPermiso = await otro.evaluate(() => fetch("api/admin/origenes?correos=1").then((r) => r.status));
      exige(sinPermiso === 403 || sinPermiso === 404, "una cuenta normal pudo leer los correos: " + sinPermiso);
      await otro.context().close();
      exige(!n.errs.length, "errores en el panel: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // 7) Tope por conexión: después de 4 pedidos en el día ya no manda más (es una puerta pública)
      const q = await pagina(null);
      await q.goto(ESTUDIO + "/"); await q.waitForTimeout(300);
      const s4 = await pide(q, { correo: "anuncio-4-" + sello + "@prueba.mx", tiempo: 5000 }), s5 = await pide(q, { correo: "anuncio-5-" + sello + "@prueba.mx", tiempo: 5000 });
      exige(s4.s === 200 && s5.s === 429 && !correosA("anuncio-5-" + sello + "@prueba.mx").length, "no respetó el tope de pedidos por conexión: " + s4.s + " " + s5.s);
      await q.context().close();
    });
    // Pedido de un usuario de Perú (nov 2026): allá se dice «Reservado», no «Apartado». Los nombres de los estados se editan.
    await paso("Estados de los lotes con el nombre de cada país: «Apartado» se cambia a «Reservado» y sale en el tour", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Estados por país");
      await n.click('#subtabs button:has-text("Fichas técnicas")'); await n.waitForTimeout(1200); await pasarGuias(n);
      const campo = '#lt-estados [data-nombre-estado="apartado"]';
      exige(await n.isVisible(campo) && (await n.inputValue(campo)) === "Apartado", "no está el campo para cambiar el nombre de «Apartado»");
      await n.fill(campo, "Reservado"); await n.waitForTimeout(1500);
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const est = (d) => Object.fromEntries((d.lotesEstados || []).map((e) => [e.id, e.nombre]));
      exige(est(await leer()).apartado === "Reservado", "el nombre nuevo no se guardó: " + JSON.stringify(est(await leer())));
      exige(/Reservado/.test(await n.textContent("#lotes-resumen")) && !/Apartado/.test(await n.textContent("#lotes-resumen")), "el resumen de lotes sigue diciendo «Apartado»");
      // Un nombre vacío regresa al de siempre (no se queda un estado sin nombre)
      await n.fill('#lt-estados [data-nombre-estado="vendido"]', ""); await n.waitForTimeout(1200);
      exige(est(await leer()).vendido === "Vendido", "un nombre vacío dejó el estado sin nombre");
      if (process.env.CAPTURAS) { await n.$eval("#lt-estados-fila", (e) => e.scrollIntoView({ block: "center" })); await n.screenshot({ path: path.join(process.env.CAPTURAS, "estados-nombres.png") }); }
      // Publicado: el tour del cliente trae «Reservado»
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const pub = await n.evaluate((u) => fetch(u).then((r) => r.json()), TOURS + "/" + id + "/proyecto.json").catch(() => null);
      exige(pub && est(pub).apartado === "Reservado", "el tour publicado no trae «Reservado»: " + JSON.stringify(pub && pub.lotesEstados));
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Pasó con Alexis en Firefox (nov 2026): subió su esfera y no la veía. Si el navegador entrega en negro la imagen que
    // dibuja la tarjeta de video, Mozari la lee pixel por pixel. Aquí se imita ese navegador y la esfera debe verse igual.
    await paso("Esfera subida en un navegador que entrega el WebGL en negro (Firefox): se ve igual que en Chrome", async () => {
      const color = (pg, id) => pg.evaluate(async (id) => {
        const d = await fetch("api/tours/" + id).then((r) => r.json()), esc = d.escenas[0].id, base = "t/" + id + "/escenas/" + esc + "/";
        const e = await fetch(base + "escena.json").then((r) => r.json()), L = e.niveles.length - 1;
        const out = {};
        for (const [k, ruta] of [["pieza", L + "/f/0/0.jpg"], ["vista", "preview.jpg"]]) {
          const b = await createImageBitmap(await fetch(base + ruta).then((r) => r.blob())), c = new OffscreenCanvas(32, 32), x = c.getContext("2d");
          x.drawImage(b, 0, 0, 32, 32); const px = x.getImageData(0, 0, 32, 32).data; let n = 0; for (let i = 0; i < px.length; i += 4) n += (px[i] + px[i + 1] + px[i + 2]) / 3;
          out[k] = Math.round(n / (32 * 32));
        }
        return out;
      }, id);
      const normal = await color(a, tour);
      const u = await pagina("firefox-" + Date.now() + "@prueba.mx");
      await u.addInitScript(() => {
        // Como el Firefox de Alexis: lo que sale del WebGL llega vacío
        const ctx = OffscreenCanvas.prototype.getContext, pasa = OffscreenCanvas.prototype.transferToImageBitmap, gl = new WeakSet();
        OffscreenCanvas.prototype.getContext = function (t, o) { const c = ctx.call(this, t, o); if (/webgl/.test(t)) gl.add(this); return c; };
        OffscreenCanvas.prototype.transferToImageBitmap = function () { const b = pasa.call(this); if (!gl.has(this)) return b; const w = b.width, h = b.height; b.close(); const v = new OffscreenCanvas(w, h); v.getContext("2d"); return v.transferToImageBitmap(); };
      });
      await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await cerrarGuia(u);
      try { await nuevoTour(u, "Firefox"); }
      catch (e) { throw new Error(e.message + " · " + (await u.textContent("#subir-zona").catch(() => "")).replace(/\s+/g, " ").slice(0, 160) + " · " + u.errs.join(" | ").slice(0, 300)); }
      const raro = await color(u, await idTour(u));
      console.log("    brillo de la esfera · normal: " + JSON.stringify(normal) + " · navegador con WebGL en negro: " + JSON.stringify(raro));
      exige(normal.pieza > 60 && normal.vista > 60, "la esfera normal salió oscura: " + JSON.stringify(normal));
      exige(raro.pieza > 60 && raro.vista > 60, "con el WebGL en negro la esfera se subió negra: " + JSON.stringify(raro));
      exige(Math.abs(raro.pieza - normal.pieza) <= 6 && Math.abs(raro.vista - normal.vista) <= 6, "la esfera leída pixel por pixel no salió igual (¿al revés?): " + JSON.stringify({ normal, raro }));
      exige(!u.errs.length, "errores en el estudio: " + u.errs.join(" | ").slice(0, 200));
      await u.context().close();
    });
    // Pasó con Diego (nov 2026): compró Pro para quitarle la marca a un tour con 36 lotes, pero los lotes son de
    // Desarrollos. Al pagar, si su tour tiene lotes, se le dice claro y se le sugiere Desarrollos.
    await paso("Al comprar con un tour con lotes: sugiere Desarrollos y avisa que con Pro sigue la marca", async () => {
      const u = await pagina("pago-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Con lotes");
      const id = await idTour(u), d = await u.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const esc = d.proyecto.escenaInicial || d.escenas[0].id, v = d.escenas.find((e) => e.id === esc).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.25;
      d.capas[esc] = (d.capas[esc] || []).concat([{ id: "lote-1", tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1, p], [y, p], [y, p + 0.08], [y - 0.1, p + 0.08]],
        relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 }, lote: { numero: "1", manzana: "A", area: "100", precio: "", lados: [], frente: 0, estado: "disponible" } }]);
      exige((await u.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudo poner el lote de prueba");
      await u.goto(ESTUDIO + "/#t=" + id); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await cerrarGuia(u);
      // Desde «Ver licencias» (pide Pro): como el tour tiene lotes, abre con Desarrollos elegido
      await u.evaluate(() => { const b = document.querySelector('[data-comprar="pro"]'); if (b) b.click(); });
      await u.waitForTimeout(800);
      exige(await u.isVisible("#dlg-pago"), "no se abrió la ventana de pago");
      exige(await u.$('[data-dp-plan="desarrollos"][aria-pressed="true"]'), "con un tour con lotes no sugirió Desarrollos");
      exige(/tours sin lotes/.test(await u.textContent('[data-dp-plan="pro"]')), "la tarjeta de Pro no dice que es para tours sin lotes");
      exige(!(await u.isVisible("#dp-aviso-lotes")), "el aviso de lotes salió con Desarrollos elegido");
      await u.click('[data-dp-plan="pro"]'); await u.waitForTimeout(400);
      exige(await u.isVisible("#dp-aviso-lotes") && /sigue publicando con marca/.test(await u.textContent("#dp-aviso-lotes")), "al elegir Pro con un tour con lotes no avisó que sigue la marca");
      if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "pago-lotes.png") });
      await u.click("[data-dp-cerrar]"); await u.waitForTimeout(300);
      exige(!u.errs.length, "errores en el estudio: " + u.errs.join(" | ").slice(0, 200));
      await u.context().close();
    });
    // Pedido de Amar (11 nov 2026): pagar también con tarjeta por Stripe (en pesos desde México, en dólares desde fuera).
    await paso("Pagar con tarjeta (Stripe): sale la opción, cobra en pesos o dólares según el país y activa la licencia", async () => {
      const u = await pagina("stripe-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Pago con tarjeta");
      await u.evaluate(() => { const b = document.querySelector('[data-comprar="pro"]'); if (b) b.click(); });
      await u.waitForTimeout(1500);
      exige(await u.isVisible('[data-dp-metodo="stripe"]'), "no sale la opción de pagar con tarjeta (Stripe)");
      // En México «Tarjeta» va primero y ya elegida (Mercado Pago rechazaba muchas tarjetas de débito)
      const inicio = await u.evaluate(async () => { const pr = await fetch("api/pagos/precios").then((r) => r.json()), b = document.querySelector("[data-dp-metodo]"); return { pais: pr.pais, sugerido: pr.sugerido, primero: b && b.dataset.dpMetodo, elegido: b && b.getAttribute("aria-pressed") }; });
      exige(inicio.primero === "stripe", "«Tarjeta» no va primero: " + JSON.stringify(inicio));
      exige(inicio.pais && inicio.pais !== "MX" ? inicio.sugerido === "paypal" : inicio.sugerido === "stripe" && inicio.elegido === "true", "en México no sale «Tarjeta» elegida de inicio (fuera, PayPal): " + JSON.stringify(inicio));
      await u.click('[data-dp-metodo="stripe"]'); await u.waitForTimeout(300);
      const txt = await u.textContent("[data-dp-pagar]");
      // Sin promoción (la de la beta se quitó el 1 dic 2026): cobra el precio de lista
      exige(/Pagar \$(990|59 USD) con tarjeta/.test(txt), "el botón no cobra la licencia con tarjeta ($990 en México o $59 USD fuera): " + txt);
      exige(/Stripe/.test(await u.textContent(".dp-nota")), "la nota no dice que es con Stripe");
      if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "pago-stripe.png") });
      await u.click("[data-dp-pagar]"); await u.waitForTimeout(6000);
      exige(/Ya tienes Pro/.test(await u.textContent("#dlg-pago").catch(() => "")), "después de pagar con tarjeta no se activó Pro");
      const yo = await u.evaluate(() => fetch("api/yo").then((r) => r.json()));
      exige(JSON.stringify(yo).includes('"pro"'), "la cuenta no quedó con Pro: " + JSON.stringify(yo).slice(0, 160));
      // Reporte de un usuario (nov 2026): Mercado Pago rechazó sus tarjetas de débito. Al regresar con error se sugiere «Tarjeta»
      await u.goto(ESTUDIO + "/?pago=error"); await u.waitForTimeout(3500);
      const aviso = await u.textContent("#dlg-pago").catch(() => "");
      exige(/No se completó el pago/.test(aviso) && /«Tarjeta»/.test(aviso), "al fallar Mercado Pago no se sugiere pagar con «Tarjeta»: " + aviso.slice(0, 160));
      // PayPal no aceptó la tarjeta (INSTRUMENT_DECLINED): el aviso lleva de regreso a PayPal a elegir otra, sin empezar de nuevo
      await u.route("**/api/pagos/verificar", (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ref: "mz-prueba1", plan: "pro", estado: "creado", reintentar: "https://www.paypal.com/checkoutnow?token=PRUEBA123" }) }));
      await u.goto(ESTUDIO + "/?pago=ok&metodo=paypal&external_reference=mz-prueba1"); await u.waitForTimeout(3500);
      const pp = await u.evaluate(() => ({ txt: document.getElementById("dlg-pago").textContent, boton: (document.querySelector("#dp-cuerpo .dp-pagar") || {}).textContent || "", cerrar: !!document.querySelector("#dp-cuerpo [data-dp-cerrar]") }));
      await u.unroute("**/api/pagos/verificar");
      exige(/PayPal no aceptó/.test(pp.txt) && /otra forma de pago en PayPal/.test(pp.boton) && pp.cerrar, "cuando PayPal rechaza la tarjeta no se ofrece regresar a PayPal: " + JSON.stringify(pp).slice(0, 200));
      exige(!u.errs.length, "errores en el estudio: " + u.errs.join(" | ").slice(0, 200));
      await u.context().close();
    });
    // Pedido de Amar (1 dic 2026): «que ya los precios regresen a la normalidad, que ya no tenga el 30% de descuento y que
    // salgamos de beta, que le quites el logotipo de beta… un anuncio de que ya salimos de beta para los nuevos usuarios o para
    // cuando alguien abra Mozari». (La promoción del 27 nov cobraba 30% menos hasta el 1 de diciembre.)
    await paso("Mozari salió de beta: precios de lista (sin el 30 %), sin el sello BETA en el estudio ni en el escaparate, y el aviso arriba del escaparate", async () => {
      const u = await pagina("sin-promo-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Sin promo");
      const pr = await u.evaluate(() => fetch("api/pagos/precios", { cache: "no-store" }).then((r) => r.json()));
      exige(pr.mxn.pro === 990 && pr.mxn.desarrollos === 4990 && pr.usd.pro === 59 && pr.usd.desarrollos === 299 && pr.mxn.espacio === 390 && !pr.promo, "el servidor no cobra los precios de lista (o sigue avisando de una promoción): " + JSON.stringify(pr));
      // El estudio ya no lleva el sello BETA junto al logo
      const sello = await u.evaluate(() => ({ n: document.querySelectorAll(".beta").length, marca: document.querySelector(".marca-app").textContent.replace(/\s+/g, " ").trim().slice(0, 40), novedades: !!document.querySelector(".marca-app #nov-btn") }));
      exige(sello.n === 0 && /^MOZARI/.test(sello.marca) && !/BETA/.test(sello.marca) && sello.novedades, "el estudio sigue con el sello BETA (o se fue el botón de Actualizaciones): " + JSON.stringify(sello));
      await u.evaluate(() => { const b = document.querySelector('[data-comprar="pro"]'); if (b) b.click(); }); await u.waitForTimeout(1500);
      await u.click('[data-dp-metodo="mercadopago"]').catch(() => {}); await u.waitForTimeout(300);
      const dlg = await u.evaluate(() => ({ promo: !!document.getElementById("dp-promo"), precios: [...document.querySelectorAll("#dp-cuerpo .dp-precio")].map((e) => e.innerHTML), boton: (document.querySelector("[data-dp-pagar]") || {}).textContent || "", texto: document.querySelector("#dp-cuerpo").innerText }));
      if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "pago-sin-promo.png") });
      exige(!dlg.promo && dlg.precios.some((h) => /^\$990/.test(h.trim())) && dlg.precios.some((h) => /^\$4,990/.test(h.trim())) && !dlg.precios.some((h) => /<s>/.test(h)) && !/beta|descuento de/i.test(dlg.texto), "el pago sigue mostrando la promoción o precios tachados: " + JSON.stringify(dlg));
      exige(/Pagar \$990 con Mercado Pago/.test(dlg.boton), "el botón no cobra el precio de lista: " + dlg.boton);
      exige(!u.errs.length, "errores en el estudio: " + u.errs.join(" | ").slice(0, 200));
      await u.context().close();
      // El escaparate: el aviso de que ya salió de beta, sin sello BETA, sin promoción y con los precios de lista
      const e = await pagina(null); await e.goto(ESTUDIO + "/"); await e.waitForTimeout(1500);
      const esc = await e.evaluate(() => { const a = document.getElementById("aviso-version"); return { aviso: a && getComputedStyle(a).display !== "none" ? a.textContent.replace(/\s+/g, " ").trim() : "", destino: a ? a.getAttribute("href") : "", arriba: a ? a.getBoundingClientRect().top : -1, sello: document.querySelectorAll(".beta").length, marca: document.querySelector("header .marca").textContent.trim(), precios: [...document.querySelectorAll("#planes .precio")].filter((x) => getComputedStyle(x).display !== "none").map((x) => x.textContent.replace(/\s+/g, " ").trim()), texto: document.body.innerText }; });
      if (process.env.CAPTURAS) await e.screenshot({ path: path.join(process.env.CAPTURAS, "escaparate-sin-beta.png") });
      exige(/Mozari ya salió de beta/.test(esc.aviso) && esc.destino === "entrar" && esc.arriba >= 0 && esc.arriba < 5, "el escaparate no abre con el aviso de que Mozari ya salió de beta: " + JSON.stringify([esc.aviso, esc.destino, esc.arriba]));
      exige(esc.sello === 0 && esc.marca === "MOZARI" && !/\bBETA\b/.test(esc.texto), "el escaparate sigue con el sello BETA: " + JSON.stringify([esc.sello, esc.marca]));
      exige(esc.precios.some((t) => /^\$59\s*USD/.test(t)) && esc.precios.some((t) => /^\$299\s*USD/.test(t)) && !esc.precios.some((t) => /\$41|\$209/.test(t)) && !/30\s?% de descuento|\$693|\$3,493/.test(esc.texto) && /Pro \$990, Desarrollos \$4,990/.test(esc.texto), "el escaparate no está con los precios de lista: " + JSON.stringify(esc.precios));
      exige(!/precio|\$|descuento|gratis/i.test(esc.aviso), "el aviso de arriba habla de precios: " + esc.aviso);
      // En celular el aviso cabe y no se sale de la pantalla
      const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"])), cel = await ctx.newPage(); await cel.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
      await cel.goto(ESTUDIO + "/"); await cel.waitForTimeout(1500);
      const ec = await cel.evaluate(() => { const b = document.getElementById("aviso-version").getBoundingClientRect(); return { ancho: innerWidth, izq: b.left, der: b.right, alto: b.height, pagina: document.documentElement.scrollWidth }; });
      if (process.env.CAPTURAS) await cel.screenshot({ path: path.join(process.env.CAPTURAS, "escaparate-sin-beta-celular.png") });
      exige(ec.izq >= 0 && ec.der <= ec.ancho + 1 && ec.pagina <= ec.ancho + 1 && ec.alto < 90, "en celular el aviso se sale de la pantalla o queda muy alto: " + JSON.stringify(ec));
      await ctx.close();
      // Los términos ya no dicen que está en beta
      await e.goto(ESTUDIO + "/terminos"); await e.waitForTimeout(800);
      const term = await e.evaluate(() => document.body.innerText);
      exige(term.length > 400 && !/beta/i.test(term) && /Los precios y condiciones de cada plan/.test(term), "los términos siguen hablando de la beta: " + (term.match(/.{0,60}beta.{0,60}/i) || [term.slice(0, 80)])[0]);
      exige(!e.errs.length, "errores en el escaparate: " + e.errs.join(" | ").slice(0, 200));
      await e.context().close();
    });
    // Pedido de un usuario (nov 2026): además de cambiarles el nombre, agregar más estados. Nace en el Laboratorio.
    await paso("Más estados de lote: «+ Estado» agrega uno propio, se usa en un lote, sale en el tour y se quita sin perder lotes", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Más estados");
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      // Dos lotes de prueba (manzana A) a la vista de la esfera
      const d = await leer(), esc = d.proyecto.escenaInicial || d.escenas[0].id, v = d.escenas.find((e) => e.id === esc).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.25;
      const lote = (num, dy) => ({ id: "lote-" + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, p], [y + dy, p], [y + dy, p + 0.08], [y - 0.1 + dy, p + 0.08]],
        relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 }, lote: { numero: num, manzana: "A", area: "100", precio: "250000", lados: [], frente: 0, estado: "disponible" } });
      d.capas[esc] = (d.capas[esc] || []).concat([lote("1", 0), lote("2", 0.12)]);
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudieron poner los lotes de prueba");
      await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(500);
      await n.click('#subtabs button:has-text("Fichas técnicas")'); await n.waitForTimeout(1200); await pasarGuias(n);
      exige(!(await n.$("#lt-estados .lt-quitar")), "los 3 estados de siempre se pueden quitar (no deben)");
      await n.click("#lt-estados [data-mas-estado]"); await n.waitForTimeout(1500);
      const propios = async () => ((await leer()).lotesEstados || []).filter((e) => /^e-/.test(e.id));
      let nuevos = await propios();
      exige(nuevos.length === 1 && nuevos[0].nombre === "En negociación" && /^#/.test(nuevos[0].color), "«+ Estado» no agregó «En negociación»: " + JSON.stringify(nuevos));
      const eid = nuevos[0].id, campo = '#lt-estados [data-nombre-estado="' + eid + '"]';
      exige(await n.evaluate((c) => document.activeElement === document.querySelector(c), campo), "el estado nuevo no quedó listo para escribirle el nombre");
      await n.fill(campo, "Negociando"); await n.waitForTimeout(1500);
      exige((await propios())[0].nombre === "Negociando", "el nombre del estado nuevo no se guardó");
      // Se usa en un lote desde la tabla
      const boton = '#lotes-tabla tr[data-k]:has(td:nth-child(2) b:text-is("1")) [data-estado="' + eid + '"]';
      exige(await n.isVisible(boton), "el estado nuevo no sale para elegirlo en los lotes");
      await n.click(boton); await n.waitForTimeout(1500);
      const estDe = (dd, num) => (Object.values(dd.capas).flat().find((c) => c.lote && c.lote.numero === num) || {}).lote.estado;
      exige(estDe(await leer(), "1") === eid, "el lote 1 no quedó «Negociando»");
      exige(/1\s*Negociando/.test(await n.textContent("#lotes-resumen")), "el resumen no cuenta el lote «Negociando»: " + (await n.textContent("#lotes-resumen")));
      if (process.env.CAPTURAS) { await n.$eval("#lt-estados-fila", (e) => e.scrollIntoView({ block: "center" })); await n.screenshot({ path: path.join(process.env.CAPTURAS, "estados-mas.png") }); }
      // Publicado: el tour trae el estado con su color y la leyenda lo cuenta
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const pub = await n.evaluate((u) => fetch(u).then((r) => r.json()), TOURS + "/" + id + "/proyecto.json").catch(() => null);
      exige(pub && (pub.lotesEstados || []).some((e) => e.id === eid && e.nombre === "Negociando") && estDe(pub, "1") === eid, "el tour publicado no trae el estado nuevo");
      // Hasta 8: luego ya no sale el botón
      for (let i = 0; i < 6 && (await n.$("#lt-estados [data-mas-estado]")); i++) { await n.click("#lt-estados [data-mas-estado]"); await n.waitForTimeout(500); }
      await n.waitForTimeout(1200);
      exige(((await leer()).lotesEstados || []).length === 8 && !(await n.$("#lt-estados [data-mas-estado]")), "el límite de 8 estados no funciona");
      // Quitarlo: el lote regresa a Disponible, nada se pierde
      await n.click('#lt-estados [data-quitar-estado="' + eid + '"]'); await n.waitForTimeout(1500);
      const fin = await leer();
      exige(!(fin.lotesEstados || []).some((e) => e.id === eid) && fin.lotesEstados.length === 7, "el estado no se quitó");
      exige(estDe(fin, "1") === "disponible" && estDe(fin, "2") === "disponible", "al quitar el estado, el lote no regresó a Disponible: " + estDe(fin, "1"));
      exige(/regres/.test(await n.textContent("#toast")), "no avisó que el lote regresó a Disponible");
      exige(await n.isVisible("#lt-estados [data-mas-estado]"), "con 7 estados no regresó el botón «+ Estado»");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // Es del Laboratorio («Solo yo» al nacer): una cuenta normal todavía no lo ve
      const u = await pagina("estados-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Sin lab");
      await u.click('#subtabs button:has-text("Fichas técnicas")'); await u.waitForTimeout(1000); await pasarGuias(u);
      exige(await u.isVisible('#lt-estados [data-nombre-estado="apartado"]') && !(await u.$("#lt-estados [data-mas-estado]")), "una cuenta normal ya ve «+ Estado» (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    // Pasó con Las Alamedas (nov 2026): la manzana del tour quedó como «1» (la de siempre) y en el inventario era la 30,
    // con un lote 15-A. El plano sí traía escrito, como texto, el número y la superficie de cada lote. Ahora Mozari los lee,
    // y al importar el Excel avisa antes de cambiar nada si las superficies no van con los lotes dibujados.
    // Nov 2026: íconos que se mueven (espacios, amenidades, dron…) para los hotspots, con sus 3 colores. Nace en el Laboratorio.
    await paso("Íconos animados: un hotspot con la cocina, sus colores y así se ve en el tour", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Iconos animados");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      await n.click("#add-hs"); await n.waitForTimeout(600); await pasarGuias(n);
      exige(await n.isVisible('.anim-op[data-v="cocina"]'), "en el hotspot no sale para elegir un ícono animado");
      exige((await n.$$(".anim-op[data-v]:not([data-v=''])")).length === 56, "no salen los 56 íconos animados");
      await n.click('.anim-op[data-v="cocina"]'); await n.waitForTimeout(600);
      exige(await n.$(".capas .hs-boton.con-animado svg.ma-cocina"), "el hotspot no muestra la cocina animada en la esfera");
      // Se mueve de verdad (tiene animaciones corriendo) y toma sus colores
      const anima = await n.evaluate(() => { const s = document.querySelector(".capas .hs-anim"); return { corre: s.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length, a: s.style.getPropertyValue("--a").trim(), linea: s.style.color }; });
      exige(anima.corre > 0, "la cocina no se mueve");
      exige(/^#[0-9A-F]{6}$/i.test(anima.a) && anima.a.toUpperCase() !== "#FFFFFF", "el acento no salió de color (debe tomar la Interfaz o dorado): " + JSON.stringify(anima));
      // Cambiar el acento a azul
      await n.$eval('input[type=color][data-k="animColores.acento"]', (e) => { e.value = "#3366ff"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });
      await n.waitForTimeout(1200);
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const hs = Object.values((await leer()).capas).flat().find((c) => c.tipo === "hotspot");
      exige(hs && hs.animado === "cocina" && hs.animColores && hs.animColores.acento.toLowerCase() === "#3366ff", "no se guardó el ícono o su color: " + JSON.stringify(hs && { animado: hs.animado, col: hs.animColores }));
      exige((await n.$eval(".capas .hs-anim", (e) => e.style.getPropertyValue("--a").trim().toLowerCase())) === "#3366ff", "la esfera no cambió al acento azul");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "iconos-hotspot.png") });
      // En la vista previa (como en el tour) también se mueve
      await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(3500);
      exige(await n.$("#previa .hs-boton.con-animado svg.ma-cocina"), "en la vista previa el hotspot no trae la cocina animada");
      await n.keyboard.press("Escape"); await n.waitForTimeout(500);
      // «Sin»: regresa al hotspot de siempre
      await n.click('.anim-op[data-v=""]'); await n.waitForTimeout(600);
      exige(!(await n.$(".capas .hs-boton.con-animado")) && (await n.$(".capas .hs-boton .hs-nucleo")), "«Sin» no regresó el hotspot normal");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // Es del Laboratorio («Solo yo» al nacer): una cuenta normal no lo ve
      const u = await pagina("iconos-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Sin iconos");
      await u.click('#subtabs button:has-text("Capas")'); await u.waitForTimeout(1500); await pasarGuias(u);
      await u.click("#add-hs"); await u.waitForTimeout(600); await pasarGuias(u);
      exige(!(await u.$(".anim-op")), "una cuenta normal ya ve los íconos animados (deben nacer en el Laboratorio)");
      await u.context().close();
    });
    // Pedido de Amar (nov 2026): «que no se sienta invasivo como Photoshop». Cada grupo de Propiedades tiene su flechita.
    // Segundo pedido (10 nov): «todo cerrado no invita a usar la app»: todo sale abierto y tú cierras lo que no usas.
    await paso("Edición limpia: todo sale abierto, cada grupo se cierra con su flechita y se recuerda; «Agregar» esconde los botones", async () => {
      const n = await pagina(DUENO, { limpio: true }); await nuevoTour(n, "Edicion limpia");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      exige(await n.isVisible("#agregar-abrir") && await n.isVisible("#add-hs"), "«Agregar» y sus botones no se ven de inicio");
      await n.click("#add-hs"); await n.waitForTimeout(700); await pasarGuias(n);
      exige(await n.isVisible("#add-hs") && await n.isVisible("#add-lote"), "al elegir el hotspot los botones de agregar se escondieron");
      const abiertos = () => n.$$eval("#props > .grupo.acor.abierto", (gs) => gs.map((g) => g.dataset.acor));
      const titulos = await n.$$eval("#props > .grupo.acor", (gs) => gs.map((g) => g.dataset.acor));
      for (const t of ["Hotspot", "Estilo", "Ícono animado", "Fijo en 3D", "Al hacer clic", "Orden"]) exige(titulos.includes(t), "falta el renglón «" + t + "» en Propiedades: " + titulos.join(", "));
      exige(JSON.stringify(await abiertos()) === JSON.stringify(titulos), "no salen todos los grupos abiertos: " + (await abiertos()).join(", "));
      exige(await n.isVisible('.anim-op[data-v="cocina"]') && await n.isVisible('[data-acc="eliminar"]'), "los íconos animados o Duplicar/Eliminar no se ven");
      exige((await n.textContent("#props-todo")).trim() === "Cerrar todo", "el botón de arriba no ofrece «Cerrar todo»");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "limpio-hotspot.png") });
      // La flechita cierra solo ese grupo; sigue cerrado aunque el panel se vuelva a pintar
      await n.click('#props .acor-btn:has-text("Ícono animado")'); await n.waitForTimeout(300);
      exige(!(await abiertos()).includes("Ícono animado") && (await abiertos()).length === titulos.length - 1, "la flechita no cerró solo «Ícono animado»: " + (await abiertos()).join(", "));
      exige(!(await n.isVisible('.anim-op[data-v="cocina"]')), "el grupo cerrado se sigue viendo");
      await n.click('#props .hs-estilo >> nth=1'); await n.waitForTimeout(700);
      exige(!(await abiertos()).includes("Ícono animado") && (await abiertos()).includes("Estilo"), "al cambiar el estilo se volvió a abrir el grupo cerrado");
      // Otro hotspot: lo que cerraste sigue cerrado
      await n.click("#add-hs"); await n.waitForTimeout(900); await pasarGuias(n);
      exige((await n.$$("#lista li[data-id]")).length === 2 && !(await abiertos()).includes("Ícono animado") && (await abiertos()).includes("Al hacer clic"), "el segundo hotspot no recordó lo cerrado: " + (await abiertos()).join(", "));
      // «Cerrar todo» / «Abrir todo»
      await n.click("#props-todo"); await n.waitForTimeout(300);
      exige((await abiertos()).length === 0 && (await n.textContent("#props-todo")).trim() === "Abrir todo", "«Cerrar todo» no cerró todo");
      exige(await n.isVisible('#props input[data-k="nombre"]') && await n.isVisible('[data-acc="eliminar"]'), "con todo cerrado el nombre o Duplicar/Eliminar no quedaron a la vista");
      await n.click("#props-todo"); await n.waitForTimeout(300);
      exige((await abiertos()).length === titulos.length, "«Abrir todo» no abrió todo");
      // «Agregar» esconde los botones y se recuerda al volver a entrar
      await n.click('#props .acor-btn:has-text("Orden")'); await n.waitForTimeout(200);
      await n.click("#agregar-abrir"); await n.waitForTimeout(300);
      exige(!(await n.isVisible("#add-hs")), "«Agregar» no escondió los botones");
      await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n);
      await n.click('#nav button:has-text("Panoramas")').catch(() => {}); await n.waitForTimeout(500);
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      exige(await n.isVisible("#agregar-abrir") && !(await n.isVisible("#add-hs")), "los botones escondidos no se recordaron");
      await n.click("#lista li[data-id]"); await n.waitForTimeout(500);
      exige(!(await abiertos()).includes("Orden") && (await abiertos()).includes("Estilo"), "lo cerrado no se recordó al volver a entrar: " + (await abiertos()).join(", "));
      await n.click("#agregar-abrir"); await n.waitForTimeout(300);
      exige(await n.isVisible("#add-hs"), "«Agregar» no volvió a mostrar los botones");
      // Una manzana: todo abierto, con la ayuda «?» en su renglón
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(600);
      const tm = await n.$$eval("#props > .grupo.acor", (gs) => gs.map((g) => g.dataset.acor));
      exige(tm.includes("Lotes de la manzana") && JSON.stringify(await abiertos()) === JSON.stringify(tm) && await n.isVisible('#props .acor-fila [data-guia-ayuda="manzana"]'), "la manzana no sale toda abierta con su ayuda: " + (await abiertos()).join(", "));
      exige(await n.isVisible("#add-manzana"), "después de dibujar la manzana se escondieron los botones");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "limpio-manzana.png") });
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // Es del Laboratorio («Solo yo» al nacer): una cuenta normal sigue con la vista de siempre
      const u = await pagina("limpio-" + Date.now() + "@prueba.mx", { limpio: true }); await nuevoTour(u, "Sin limpia");
      await u.click('#subtabs button:has-text("Capas")'); await u.waitForTimeout(1500); await pasarGuias(u);
      await u.click("#add-hs"); await u.waitForTimeout(600); await pasarGuias(u);
      exige(!(await u.isVisible("#agregar-abrir")) && !(await u.isVisible("#props-todo")) && !(await u.$("#props > .grupo.acor")) && await u.isVisible("#add-lote"), "una cuenta normal ya ve la edición limpia (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    // Pedido de Amar (10 nov 2026): «está cero intuitiva la herramienta de terreno… solo quiero amarrar dos esferas
    // y tengo 20». Terreno en 3 pasos: dos menús (solo esas dos se amarran), la esfera que toca tocar se ilumina y un
    // botón verde pasa las manzanas. Animación la primera vez. Solo para el dueño (Laboratorio «terreno-facil»).
    await paso("Terreno en 3 pasos: eliges 2 de varias esferas, te dice dónde tocar y un botón pasa las manzanas", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Terreno facil");
      for (const nombre of ["campo-2.jpg", "campo-3.jpg"]) {
        const antes = (await n.$$("#pano-lista [data-abrir]")).length;
        await n.evaluate(async (nombre) => {
          const cv = document.createElement("canvas"); cv.width = 4096; cv.height = 2048; const x = cv.getContext("2d");
          x.fillStyle = "#7ab"; x.fillRect(0, 0, 4096, 1024); x.fillStyle = "#6a5"; x.fillRect(0, 1024, 4096, 1024);
          const bl = await new Promise((o) => cv.toBlob(o, "image/jpeg", 0.85));
          const inp = document.querySelector("#subir-zona input[type=file]"); const dt = new DataTransfer(); dt.items.add(new File([bl], nombre, { type: "image/jpeg" }));
          inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
        }, nombre);
        for (let i = 0; i < 45; i++) { await n.waitForTimeout(1000); if ((await n.$$("#pano-lista [data-abrir]")).length > antes) break; }
      }
      exige((await n.$$("#pano-lista [data-abrir]")).length === 3, "no se subieron las 3 esferas");
      await n.waitForTimeout(1500);
      await n.click('#subtabs button:has-text("Terreno")'); await n.waitForTimeout(1600);
      exige(await n.isVisible(".guia-tarjeta svg.guia-anim"), "la primera vez no sale la animación de cómo se usa");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "terreno-guia.png") });
      await pasarGuias(n);
      exige((await n.$$eval("#terreno .tr-cab .etiq", (l) => l.map((x) => x.textContent))).join() === "Esfera 1,Esfera 2", "los menús no dicen Esfera 1 y Esfera 2");
      exige((await n.$$("#tr-a option")).length === 3 && (await n.$$("#tr-b option")).length === 2, "los menús no traen todas las esferas del tour");
      exige(await n.$eval("#tr-stage-a", (x) => x.parentNode.classList.contains("toca")) && /Punto 1 de 4/.test(await n.textContent("#tr-banda")), "no dice que toques el punto 1 en la esfera 1");
      // Esfera 2 = campo-3: campo-2 se queda fuera del terreno
      await n.selectOption("#tr-b", { label: "campo-3" }); await n.waitForTimeout(1200);
      exige(!/También amarradas/.test(await n.textContent("#tr-panel")) && /campo-3/.test(await n.textContent("#tr-panel")), "al cambiar la esfera 2 la otra se quedó amarrada");
      const A = await n.locator("#tr-stage-a").boundingBox(), B = await n.locator("#tr-stage-b").boundingBox();
      let k = 0;
      for (const [fx, fy] of [[0.2, 0.72], [0.8, 0.72], [0.7, 0.84], [0.3, 0.84]]) {
        await n.mouse.click(A.x + A.width * fx, A.y + A.height * fy); await n.waitForTimeout(400);
        if (!k++) exige(await n.$eval("#tr-stage-b", (x) => x.parentNode.classList.contains("toca")) && /el mismo lugar/.test(await n.textContent("#tr-banda")), "después del primer toque no dice que toques la esfera 2");
        await n.mouse.click(B.x + B.width * fx, B.y + B.height * fy); await n.waitForTimeout(600);
      }
      exige(/Listo/.test(await n.textContent("#tr-banda")) && !(await n.$(".tr-lado.toca")), "con 4 puntos no dice que ya quedó: " + (await n.textContent("#tr-banda")));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "terreno-listo.png") });
      // Paso 3: una manzana en la esfera 1 y el botón verde la pasa solo a campo-3
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      await n.click("#panos-tira li:nth-child(1)"); await n.waitForTimeout(1200);
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(600);
      exige(/Pasar a las esferas amarradas/.test(await n.textContent("#props")), "en Capas el interruptor no se llama «Pasar a las esferas amarradas»");
      const nLotes = (await lotes(n)).length;
      await n.click('#subtabs button:has-text("Terreno")'); await n.waitForTimeout(1500);
      exige(/Pasar 1 manzana de campo a campo-3/.test(await n.textContent('[data-tr="pasar"]')), "no sale el botón verde para pasar la manzana: " + (await n.textContent("#tr-panel")).slice(0, 200));
      await n.click('[data-tr="pasar"]'); await n.waitForTimeout(900);
      exige(/en las dos esferas/.test(await n.textContent("#tr-panel")), "después de pasarla no dice que ya está en las dos");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500);
      await n.click("#panos-tira li:nth-child(3)"); await n.waitForTimeout(1500);
      exige((await capas(n)).some((t) => /^Manzana 1/.test(t)) && (await lotes(n)).length === nLotes, "la manzana no llegó a campo-3: " + (await capas(n)).join(", "));
      await n.click("#panos-tira li:nth-child(2)"); await n.waitForTimeout(1500);
      exige(!(await capas(n)).some((t) => /^Manzana/.test(t)), "la manzana también se pasó a campo-2, que no estaba amarrada");
      // «¿Cómo se usa?» vuelve a enseñar la animación
      await n.click('#subtabs button:has-text("Terreno")'); await n.waitForTimeout(1500);
      await n.click('[data-tr="ayuda"]'); await n.waitForTimeout(500);
      exige(await n.isVisible(".guia-tarjeta svg.guia-anim"), "«¿Cómo se usa?» no abre la animación");
      await pasarGuias(n);
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // Cuenta normal: el Terreno de siempre
      const u = await pagina("trfacil-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Terreno normal");
      await u.click('#subtabs button:has-text("Terreno")'); await u.waitForTimeout(1500); await pasarGuias(u);
      exige((await u.textContent("#terreno .tr-cab .etiq")).trim() === "Base" && !(await u.$(".tr-pasos")), "una cuenta normal ya ve el Terreno en 3 pasos (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    // Pedido de Amar (10 nov 2026): «ya puse un chingo de puntos en dos esferas y no sé dónde duplicar las manzanas».
    // Una manzana pasa completa, con sus lotes, a las demás esferas del terreno; en Terreno un botón pasa todas las de la
    // Base; «Duplicar» en una manzana hace otra igual a un lado. Nace en el Laboratorio («manzanas-esferas»).
    await paso("Manzanas en todas las esferas: pasa con sus lotes, el botón de Terreno pasa todas y Duplicar hace otra", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Manzanas terreno");
      // Segunda esfera del mismo terreno: la misma foto, así cada punto cae en el mismo lugar de las dos
      await n.evaluate(async () => {
        const cv = document.createElement("canvas"); cv.width = 4096; cv.height = 2048; const x = cv.getContext("2d");
        x.fillStyle = "#7ab"; x.fillRect(0, 0, 4096, 1024); x.fillStyle = "#6a5"; x.fillRect(0, 1024, 4096, 1024);
        const bl = await new Promise((o) => cv.toBlob(o, "image/jpeg", 0.85));
        const inp = document.querySelector("#subir-zona input[type=file]"); const dt = new DataTransfer(); dt.items.add(new File([bl], "campo-2.jpg", { type: "image/jpeg" }));
        inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
      });
      for (let i = 0; i < 45; i++) { await n.waitForTimeout(1000); if ((await n.$$("#pano-lista [data-abrir]")).length >= 2) break; }
      exige((await n.$$("#pano-lista [data-abrir]")).length >= 2, "la segunda esfera no terminó de subir");
      await n.waitForTimeout(1500);
      // Terreno: las dos esferas y 4 puntos en el suelo
      await n.click('#subtabs button:has-text("Terreno")'); await n.waitForTimeout(1500); await pasarGuias(n);
      // Con «Terreno en 3 pasos» las dos esferas ya vienen elegidas; sin él se agregan con el menú
      if (await n.$("#tr-agregar")) for (let i = 0; i < 2; i++) { const v = await n.$eval("#tr-agregar", (x) => x.options[1].value); await n.selectOption("#tr-agregar", v); await n.waitForTimeout(1500); }
      const A = await n.locator("#tr-stage-a").boundingBox(), B = await n.locator("#tr-stage-b").boundingBox();
      for (const [fx, fy] of [[0.2, 0.72], [0.8, 0.72], [0.7, 0.84], [0.3, 0.84]]) { // arriba del aviso de abajo (tapa los clics)
        await n.mouse.click(A.x + A.width * fx, A.y + A.height * fy); await n.waitForTimeout(400);
        await n.mouse.click(B.x + B.width * fx, B.y + B.height * fy); await n.waitForTimeout(600);
      }
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "manzana-terreno.png") });
      exige(/4 puntos/.test(await n.textContent("#tr-prec")), "el terreno no quedó con 4 puntos: " + (await n.textContent("#tr-prec")) + " · " + (await n.textContent("#tr-panel")).replace(/\s+/g, " ").slice(0, 200));
      // Capas, esfera 1: una manzana y «Aplicar a todas las esferas»
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      await n.click("#panos-tira li:nth-child(1)"); await n.waitForTimeout(1200);
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(600);
      const nLotes = (await lotes(n)).length;
      exige(nLotes >= 5, "la manzana no hizo sus lotes: " + nLotes);
      exige(await n.isVisible('#props input[data-k="_vinculo"]'), "la manzana no ofrece «Aplicar a todas las esferas»");
      await n.click('#props .interruptor:has(input[data-k="_vinculo"])'); await n.waitForTimeout(900);
      exige(await n.$eval('#props input[data-k="_vinculo"]', (x) => x.checked), "no se prendió «Aplicar a todas las esferas»");
      // Esfera 2: la manzana con todos sus lotes, con los mismos números
      await n.click("#panos-tira li:nth-child(2)"); await n.waitForTimeout(1500);
      exige((await capas(n)).some((t) => /^Manzana 1/.test(t)) && (await lotes(n)).length === nLotes, "la manzana no llegó con sus lotes a la otra esfera: " + (await capas(n)).join(", "));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "manzana-otra-esfera.png") });
      // Un lote de la copia: dice que viaja con su manzana
      await n.click('#lista li:has-text("Lote 1")'); await n.waitForTimeout(500);
      exige(/con su manzana/.test(await n.textContent("#props")), "el lote de la copia no explica que viaja con su manzana");
      // Duplicar en la esfera 1: Manzana 2 con sus lotes nuevos
      await n.click("#panos-tira li:nth-child(1)"); await n.waitForTimeout(1500);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(500);
      await n.click('#props [data-acc="duplicar"]'); await n.waitForTimeout(900);
      exige((await capas(n)).some((t) => /^Manzana 2/.test(t)) && (await lotes(n)).length === 2 * nLotes, "Duplicar no hizo la Manzana 2 con sus lotes: " + (await capas(n)).join(", "));
      // Terreno: el botón pasa la Manzana 2 a la otra esfera
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "manzana-duplicada.png") });
      await n.click('#subtabs button:has-text("Terreno")'); await n.waitForTimeout(1500);
      exige(/1 manzana/.test(await n.textContent('[data-tr="pasar"]')), "el botón de Terreno no ofrece pasar la Manzana 2");
      await n.click('[data-tr="pasar"]'); await n.waitForTimeout(900);
      exige(!(await n.$('[data-tr="pasar"]')) && /2 manzanas/.test(await n.textContent("#tr-panel")), "el botón no pasó la manzana: " + (await n.textContent("#tr-panel")).slice(0, 300));
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500);
      await n.click("#panos-tira li:nth-child(2)"); await n.waitForTimeout(1500);
      exige((await capas(n)).some((t) => /^Manzana 2/.test(t)) && (await lotes(n)).length === 2 * nLotes, "la Manzana 2 no llegó a la otra esfera: " + (await capas(n)).join(", "));
      // Quitarla de las demás esferas: se van la manzana y sus lotes
      await n.click("#panos-tira li:nth-child(1)"); await n.waitForTimeout(1500);
      await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(500);
      await n.click('#props .interruptor:has(input[data-k="_vinculo"])'); await n.waitForTimeout(900);
      await n.click("#panos-tira li:nth-child(2)"); await n.waitForTimeout(1500);
      exige(!(await capas(n)).some((t) => /^Manzana 1/.test(t)) && (await lotes(n)).length === nLotes, "al apagarlo no se quitaron la manzana y sus lotes de la otra esfera: " + (await capas(n)).join(", "));
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // Cuenta normal: la manzana no ofrece pasarse (sus lotes no viajaban) y Duplicar sigue diciendo que no
      const u = await pagina("mzesf-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Sin manzanas esferas");
      await u.click('#subtabs button:has-text("Capas")'); await u.waitForTimeout(1500); await pasarGuias(u);
      await dibujarManzana(u, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await u.click('#lista li:has-text("Manzana 1")'); await u.waitForTimeout(600);
      exige(!(await u.$('#props input[data-k="_vinculo"]')), "una cuenta normal ya ve «Aplicar a todas las esferas» en una manzana (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    // Pedido de Amar (10 nov 2026): (1) «se generan muchos lotes, quiero más orden»: cada manzana es una carpeta en
    // Capas, como un grupo de Photoshop (Laboratorio «carpetas», solo el dueño). (2) «al hacer zoom out los textos
    // de los lotes se borran»: el nombre nunca se borra al alejarse (para todos; regresa lo que ya se había resuelto).
    await paso("Manzana como carpeta en Capas y los nombres de los lotes no se borran al alejarse", async () => {
      const n = await pagina(DUENO, { carpetas: true }); await nuevoTour(n, "Carpetas");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      const filas = () => n.$$eval("#lista li[data-id]", (l) => l.map((x) => x.innerText.trim().split("\n")[0]));
      exige((await lotes(n)).length === 0 && /10 lotes/.test(await n.textContent("#lista li.carpeta")), "la manzana no sale como carpeta cerrada con «10 lotes»: " + (await filas()).join(", "));
      await n.click("#lista .carp-flecha"); await n.waitForTimeout(300);
      exige((await n.$$("#lista li.hijo")).length === 10 && (await lotes(n)).length === 10, "al abrir la carpeta no salen sus 10 lotes adentro");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "carpeta-abierta.png") });
      await n.click("#lista .carp-flecha"); await n.waitForTimeout(300);
      exige((await lotes(n)).length === 0, "la flechita no cerró la carpeta");
      // El ojito de la manzana oculta todos sus lotes
      await n.click("#lista li.carpeta [data-ojo]"); await n.waitForTimeout(400);
      await n.click("#lista .carp-flecha"); await n.waitForTimeout(300);
      exige((await n.$$("#lista li.hijo.oculta")).length === 10, "el ojito de la carpeta no ocultó sus lotes");
      await n.click("#lista li.carpeta [data-ojo]"); await n.waitForTimeout(400);
      exige((await n.$$("#lista li.hijo.oculta")).length === 0, "el ojito de la carpeta no volvió a mostrar sus lotes");
      // Cerrada, al tocar un lote en la esfera se abre sola
      await n.click("#lista .carp-flecha"); await n.waitForTimeout(300);
      await n.mouse.click(740, 730); await n.waitForTimeout(600);
      exige((await n.$$("#lista li.hijo")).length === 10 && await n.$('#lista li.hijo[aria-selected="true"]'), "al tocar un lote en la esfera su carpeta no se abrió");
      // Zoom out al máximo: cada lote conserva su nombre
      await n.keyboard.press("Escape");
      for (let i = 0; i < 12; i++) { await n.click("#ed-menos"); await n.waitForTimeout(120); }
      await n.waitForTimeout(800);
      const vis = await n.$$eval(".capa-etq .lt-planos", (l) => l.filter((c) => { const e = c.querySelector(".lt-p.nom"); if (!e) return false; const s = getComputedStyle(e); return s.display !== "none" && s.visibility !== "hidden"; }).length);
      exige(vis === 10, "al alejarse se borraron nombres de lotes: se ven " + vis + " de 10");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "zoom-out-nombres.png") });
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Reporte de vlady hdz (4 dic 2026, tour «RANCHO DOLORES 2»: «me aparece una manzana sobrepuesta y no la puedo quitar»):
    // en una esfera quedaron lotes de una manzana que está en OTRA esfera, encimados y sin poder borrarse («quita lotes desde
    // la manzana», y la manzana no estaba). Al abrir el tour esos lotes se quitan; si su manzana ya no existe en ninguna
    // esfera, quedan como lotes sueltos que sí se borran. Y una manzana ya no recalcula sus lotes fuera de su esfera.
    await paso("Lotes sueltos de una manzana de otra esfera: al abrir el tour se quitan, y los que no tienen manzana quedan como lotes que se borran", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Lotes sueltos");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      await dibujarManzana(n, [[500, 640], [740, 625], [980, 640]], [[480, 820], [1000, 820]]);
      await n.keyboard.press("Escape"); await n.waitForTimeout(2500);
      const id = await idTour(n);
      const leer = () => n.evaluate((t) => fetch("api/tours/" + t, { cache: "no-store" }).then((r) => r.json()), id);
      const guardar = (d) => n.evaluate(([t, d]) => fetch("api/tours/" + t, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d]);
      const d = await leer(), esc = d.escenas[0].id, l = d.capas[esc] || [];
      const mz = l.find((c) => c.manzana), suyos = l.filter((c) => c.deManzana === mz.id);
      exige(mz && suyos.length === 10, "no quedó la manzana de prueba con sus 10 lotes");
      // La manzana se «va» a otra esfera y sus lotes se quedan aquí (como en el tour del reporte); más un lote de una manzana que ya no existe
      d.capas["esfera-de-prueba-otra"] = [mz];
      const sinMadre = Object.assign(JSON.parse(JSON.stringify(suyos[0])), { id: "lote-sin-madre", deManzana: "manzana-que-no-existe", iManzana: 0 });
      sinMadre.lote = Object.assign({}, sinMadre.lote, { numero: "77" });
      d.capas[esc] = l.filter((c) => c !== mz).concat([sinMadre]);
      exige((await guardar(d)) === 200, "no se pudo preparar el tour");
      await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n); await pasarGuias(n);
      await irCapas(n); await pasarGuias(n);
      const ls = await lotes(n);
      exige(ls.length === 1, "al abrir el tour siguen los lotes sueltos de la manzana de la otra esfera: " + ls.join(", "));
      await n.click('#lista li[data-id="lote-sin-madre"]'); await n.waitForTimeout(500);
      await n.click("#props-titulo"); await n.keyboard.press("Delete"); await n.waitForTimeout(800);
      exige((await lotes(n)).length === 0, "el lote cuya manzana ya no existe no se pudo borrar");
      let fin = null; for (let i = 0; i < 12; i++) { await n.waitForTimeout(500); fin = await leer(); if (!(fin.capas[esc] || []).some((c) => c.deManzana || c.id === "lote-sin-madre")) break; }
      exige(!(fin.capas[esc] || []).some((c) => c.deManzana || c.id === "lote-sin-madre"), "en el tour guardado siguen lotes sueltos: " + (fin.capas[esc] || []).filter((c) => c.deManzana || c.lote).map((c) => c.id).join(", "));
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Pedido de Amar (nov 2026): correo de bienvenida a cada cuenta nueva y las actualizaciones también por correo,
    // solo a quien quiera recibirlas (link para darse de baja). Cloudflare Email Service; aquí el envío es simulado
    // y wrangler deja cada correo en su registro (De, Para, Asunto y el archivo con el HTML).
    await paso("Correos: bienvenida (se prende en el panel), novedad por correo una vez y link para darse de baja", async () => {
      const LOG = path.join(DATOS, "worker-estudio.log"), registro = () => fs.readFileSync(LOG, "utf8");
      const correosA = (para) => registro().split("send_email binding called").slice(1).filter((b) => b.includes("To: " + para));
      const htmlDe = (bloque) => { const m = bloque.match(/HTML: (\S+\.html)/); return m ? fs.readFileSync(m[1], "utf8") : ""; };
      const n = await pagina(DUENO);
      const api = (url, op) => n.evaluate(([u, o]) => fetch(u, o).then(async (r) => ({ s: r.status, d: await r.json().catch(() => ({})) })), [url, op || {}]);
      const ini = await api("api/admin/correos");
      exige(ini.s === 200 && ini.d.activo && ini.d.conf.bienvenida === false, "los correos no están listos o la bienvenida no nace apagada: " + JSON.stringify(ini.d));
      // Apagada: una cuenta nueva no recibe nada
      const c1 = "sin-bienvenida-" + Date.now() + "@prueba.mx";
      await (await pagina(c1)).context().close();
      exige(correosA(c1).length === 0, "con la bienvenida apagada igual se mandó");
      // Se prende desde el panel de dueño → Actualizaciones
      await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(800); await pasarGuias(n);
      await n.click("#ver-cuentas"); await n.waitForTimeout(1200);
      await n.click('[data-dueno="novedades"]'); await n.waitForTimeout(1200);
      exige(await n.isVisible(".cor-caja") && /de 3,000 incluidos/.test(await n.textContent(".cor-caja")), "no se ve la caja de correos con lo que va del mes");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "correos-panel.png") });
      await n.click("[data-cor-bienvenida]"); await n.waitForTimeout(800);
      exige((await api("api/admin/correos")).d.conf.bienvenida === true, "el interruptor no prendió la bienvenida");
      const c2 = "bienvenida-" + Date.now() + "@prueba.mx";
      const u2 = await pagina(c2); await u2.context().close();
      const b2 = correosA(c2);
      exige(b2.length === 1 && /From: "Mozari" <hola@mozari\.app>/.test(b2[0]) && /Subject: .*bienvenido a Mozari/.test(b2[0]), "a la cuenta nueva no le llegó la bienvenida de hola@mozari.app: " + (b2[0] || "").slice(0, 200));
      const h2 = htmlDe(b2[0]);
      exige(/Tu primer tour, en 3 pasos/.test(h2) && /cuenta de prueba/.test(h2) && !/gratis/i.test(h2), "el correo de bienvenida no trae su contenido (o dice «gratis»)");
      await (await pagina(c2)).context().close();
      exige(correosA(c2).length === 1, "al volver a entrar le llegó otra bienvenida");
      // Prueba al dueño
      await n.click("[data-cor-prueba]"); await n.waitForTimeout(1500);
      exige(correosA(DUENO).some((b) => /Subject: \[Prueba\]/.test(b)), "«Mandarme la bienvenida» no le llegó al dueño");
      // Una actualización publicada, por correo: a quien la recibe, una sola vez y con su link de baja
      const nv = (await api("api/admin/novedades", { method: "POST" })).d.novedad;
      await api("api/admin/novedades/" + nv.id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ titulo: "Lotes desde un KMZ", texto: "Sube el KMZ de Google Earth\nMozari lee número, manzana y superficie", activa: true }) });
      const cuantos = (await api("api/admin/novedades/" + nv.id + "/correo")).d.cuantos;
      exige(cuantos >= 3, "no cuenta a quién le llega la novedad: " + cuantos);
      await n.click('[data-dueno="novedades"]'); await n.waitForTimeout(900);
      await n.click('[data-nf-editar="' + nv.id + '"]'); await n.waitForTimeout(900);
      await n.click("[data-nf-correo]"); await n.waitForTimeout(4000); // confirma solo (las pruebas aceptan los avisos)
      const env = (await api("api/admin/novedades/" + nv.id + "/correo")).d.correo;
      exige(env && env.total === cuantos && env.enviados === Math.min(cuantos, 40) && env.faltan === cuantos - env.enviados, "la novedad no se mandó por correo (o no por tandas): " + JSON.stringify(env));
      exige((await api("api/admin/novedades/" + nv.id + "/correo", { method: "POST" })).s === 409, "se pudo mandar dos veces la misma novedad");
      const nc = correosA(c2).find((b) => /Subject: Mozari · Lotes desde un KMZ/.test(b));
      if (cuantos <= 40) exige(nc, "la novedad no le llegó a la cuenta nueva");
      if (nc) {
        const hn = htmlDe(nc), baja = (hn.match(/href="([^"]*\/baja\?t=[^"]+)"/) || [])[1];
        exige(/Sube el KMZ de Google Earth/.test(hn) && baja, "el correo de la novedad no trae su texto o el link para darse de baja");
        // Darse de baja (sin sesión, desde el link del correo)
        const x = await pagina(null); await x.goto(baja.replace(/&amp;/g, "&")); await x.waitForTimeout(600);
        exige(/¿Ya no quieres recibir novedades\?/.test(await x.textContent("body")), "el link de baja no pregunta");
        await x.click("button"); await x.waitForTimeout(800);
        exige(/ya no te llegarán novedades/.test(await x.textContent("body")), "no se dio de baja");
        exige((await api("api/admin/novedades/" + nv.id + "/correo")).d.cuantos === cuantos - 1, "después de darse de baja sigue en la lista");
        await x.click("button"); await x.waitForTimeout(800);
        exige(/te volverán a llegar/.test(await x.textContent("body")) && (await api("api/admin/novedades/" + nv.id + "/correo")).d.cuantos === cuantos, "no pudo volver a recibirlas");
        await x.goto(ESTUDIO + "/baja?t=falso.123"); exige(/ya no sirve/.test(await x.textContent("body")), "un link falso no se rechaza");
        await x.context().close();
      }
      exige((await api("api/admin/correos")).d.mes >= 3, "no se cuentan los correos del mes");
      // Se queda apagada para lo demás de la revisión
      await api("api/admin/correos", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ bienvenida: false }) });
      await api("api/admin/novedades/" + nv.id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ activa: false }) });
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Pedido de Amar (nov 2026): «Ya salió Mozari» con el 30 % de la beta a sus exalumnos (lista de correos) y a quien
    // tiene cuenta de prueba. Cada quien su cupón de un solo uso; a quien ya pagó no le llega; link de baja sin cuenta.
    await paso("Correo con descuento: lista + cuentas de prueba, cupón personal, no a quien pagó, y baja sin cuenta", async () => {
      const LOG = path.join(DATOS, "worker-estudio.log"), registro = () => fs.readFileSync(LOG, "utf8");
      const correosA = (para) => registro().split("send_email binding called").slice(1).filter((b) => b.includes("To: " + para));
      const htmlDe = (bloque) => { const m = bloque.match(/HTML: (\S+\.html)/); return m ? fs.readFileSync(m[1], "utf8") : ""; };
      const n = await pagina(DUENO);
      const api = (url, op) => n.evaluate(([u, o]) => fetch(u, o).then(async (r) => ({ s: r.status, d: await r.json().catch(() => ({})) })), [url, op || {}]);
      const pon = (o) => ({ method: o.m || "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o.b || {}) });
      // Una cuenta de prueba y una que ya pagó (Pro)
      const prueba = "camp-prueba-" + Date.now() + "@prueba.mx", pago = "camp-pro-" + Date.now() + "@prueba.mx";
      await (await pagina(prueba)).context().close(); await (await pagina(pago)).context().close();
      const cs = (await api("api/admin/cuentas")).d.cuentas, cPro = cs.find((c) => c.email === pago);
      exige((await api("api/admin/cuentas/" + cPro.uid, pon({ m: "PUT", b: { plan: "pro" } }))).s === 200, "no se pudo poner en Pro");
      const ext1 = "exalumno-" + Date.now() + "@ejemplo.com", ext2 = "colega-" + Date.now() + "@ejemplo.com";
      // Desde el panel: Preparar con la lista pegada como venga (con nombres, comas, renglones)
      await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(800); await pasarGuias(n);
      await n.click("#ver-cuentas"); await n.waitForTimeout(1200);
      await n.click('[data-dueno="novedades"]'); await n.waitForTimeout(1200);
      await n.click("[data-camp-nueva]"); await n.waitForTimeout(500);
      await n.fill('[data-cf="correos"]', "Ana López <" + ext1 + ">\n" + ext2.toUpperCase() + ", " + pago + "\n" + ext1);
      await n.click("[data-camp-preparar]"); await n.waitForTimeout(2500);
      const lista = (await api("api/admin/campanas")).d.campanas, k = lista[0];
      exige(k && k.estado === "borrador" && k.pct === 30 && k.cuenta.lista === 2 && k.cuenta.yaPagaron >= 1 && k.cuenta.usuarios >= 2, "la campaña no cuenta bien a quién le llega: " + JSON.stringify(k && k.cuenta));
      exige(await n.isVisible('[data-camp-id="' + k.id + '"] [data-camp-enviar]'), "no sale el botón para mandarla");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "campana-panel.png") });
      // Prueba al dueño: link de ejemplo, sin crear cupones
      const cupAntes = (await api("api/admin/cupones")).d.cupones.length;
      await n.click('[data-camp-id="' + k.id + '"] [data-camp-prueba]'); await n.waitForTimeout(1500);
      const pr = correosA(DUENO).filter((b) => /Subject: \[Prueba\] .*salió Mozari/.test(b));
      exige(pr.length && /AL-EJEMPLO/.test(htmlDe(pr[pr.length - 1])) && (await api("api/admin/cupones")).d.cupones.length === cupAntes, "la prueba no llegó al dueño o creó cupones");
      // Mandar: cada quien su cupón; al que pagó no
      await n.click('[data-camp-id="' + k.id + '"] [data-camp-enviar]'); await n.waitForTimeout(5000);
      const k2 = (await api("api/admin/campanas")).d.campanas.find((x) => x.id === k.id);
      exige(k2.estado !== "borrador" && k2.envio && k2.envio.enviados >= 3, "la campaña no se mandó: " + JSON.stringify(k2));
      const m1 = correosA(ext1), m2 = correosA(ext2), mp = correosA(prueba);
      exige(m1.length === 1 && m2.length === 1 && mp.length >= 1 && correosA(pago).filter((b) => /salió Mozari/.test(b)).length === 0, "no le llegó a la lista y a la cuenta de prueba, o le llegó al que pagó");
      const h1 = htmlDe(m1[0]), c1 = (h1.match(/entrar\?cupon=(AL-[A-Z0-9]+)/) || [])[1], c2 = (htmlDe(m2[0]).match(/entrar\?cupon=(AL-[A-Z0-9]+)/) || [])[1];
      exige(c1 && c2 && c1 !== c2 && /30 % de descuento/.test(h1) && !/gratis/i.test(h1), "cada correo no trae su propio cupón del 30 %");
      const cup = (await api("api/admin/cupones")).d.cupones.find((x) => x.codigo === c1);
      exige(cup && cup.pct === 30 && cup.max === 1 && cup.nota === ext1 && cup.planes.join() === "pro,desarrollos" && /2026-12-1[56]/.test(cup.vence || ""), "el cupón no es de un solo uso, 30 % y con su correo: " + JSON.stringify(cup));
      exige((await api("api/admin/campanas/" + k.id + "/enviar", { method: "POST" })).s === 409, "se pudo mandar dos veces");
      // Baja sin cuenta: ya no recibe la siguiente campaña
      const baja = (h1.match(/href="([^"]*\/baja\?t=[^"]+)"/) || [])[1];
      const x = await pagina(null); await x.goto(baja.replace(/&amp;/g, "&")); await x.waitForTimeout(600);
      exige(/¿Ya no quieres recibir correos de Mozari\?/.test(await x.textContent("body")), "el link de baja de la lista no pregunta");
      await x.click("button"); await x.waitForTimeout(800); await x.context().close();
      const k3 = (await api("api/admin/campanas", pon({ b: { correos: ext1 + " " + ext2, usuarios: false, vence: "2026-12-20" } }))).d.campana;
      await api("api/admin/campanas/" + k3.id + "/enviar", { method: "POST" }); await n.waitForTimeout(1500);
      exige(correosA(ext1).length === 1 && correosA(ext2).length === 2, "quien se dio de baja recibió otra campaña (o el otro no)");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Pedido de Amar (nov 2026, video de Loom): poner una imagen (el plano de CAD, unas manzanas) en la esfera, que crezca
    // sin deformarse y se acueste sobre el terreno con Inclinar. Nace en el Laboratorio.
    await paso("Imagen en 3D: un PNG transparente pegado a la esfera, crece sin deformarse y se inclina sobre el terreno", async () => {
      const hoja = await navegador.newPage({ viewport: { width: 800, height: 400 } });
      await hoja.setContent('<!doctype html><html><body style="margin:0;background:transparent"><svg width="800" height="400" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#ffffff" stroke-width="6"><rect x="40" y="40" width="340" height="320"/><rect x="420" y="40" width="340" height="320"/><path d="M210 40v320M590 40v320M40 200h340M420 200h340"/></g></svg></body></html>');
      const png = path.join(DATOS, "manzanas.png"); await hoja.screenshot({ path: png, omitBackground: true }); await hoja.close();
      const n = await pagina(DUENO); await nuevoTour(n, "Imagen 3D");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1500); await pasarGuias(n);
      exige(await n.isVisible("#add-img"), "no sale el botón «Imagen 3D» en Capas");
      await n.setInputFiles("#add-img-archivo", png); await n.waitForTimeout(3000);
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      let c = Object.values((await leer()).capas).flat().find((x) => x.tipo === "imagen");
      exige(c && /^archivos\/capa-.*\.png$/.test(c.foto) && Math.abs(c.proporcion - 0.5) < 0.01 && c.tamano === 320, "no se creó la capa de imagen (PNG, proporción 2:1): " + JSON.stringify(c));
      await n.waitForFunction(() => { const e = document.querySelector(".capas .cp-img"); return e && e.complete; }, null, { timeout: 8000 }).catch(() => {});
      const caja = () => n.$eval(".capas .cp-img", (e) => ({ w: e.offsetWidth, h: e.offsetHeight, cargada: e.complete && e.naturalWidth > 0, src: e.getAttribute("src"), tr: e.closest(".cp").style.transform.slice(-60) }));
      let b = await caja();
      exige(b.cargada && b.w === 800 && b.h === 400, "la imagen no se ve o no guarda su proporción: " + JSON.stringify(b) + " | " + (await n.$eval(".capas .cp-img", (e) => e.outerHTML.slice(0, 200))) + " | " + JSON.stringify(c));
      exige(await n.$('.asas [data-h="escala"]') && !(await n.$('.asas [data-h="ancho"]')) && !(await n.$('.asas [data-h="alto"]')), "la imagen tiene asas para deformarla (solo debe crecer y rotar)");
      // Tamaño desde Propiedades (sigue sin deformarse) e Inclinar para acostarla sobre el terreno
      await n.$eval('input[type=range][data-k="tamano"]', (e) => { e.value = "600"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });
      await n.$eval('input[type=range][data-k="t3d.inclinar"]', (e) => { e.value = "60"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });
      await n.waitForTimeout(1500);
      b = await caja();
      exige(b.w === 1500 && b.h === 750 && /rotateX\(60deg\)/.test(b.tr), "no creció parejo o no se inclinó: " + JSON.stringify(b));
      c = Object.values((await leer()).capas).flat().find((x) => x.tipo === "imagen");
      exige(c.tamano === 600 && c.t3d && c.t3d.inclinar === 60, "no se guardó el tamaño o la inclinación: " + JSON.stringify({ t: c.tamano, t3d: c.t3d }));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "imagen3d.png") });
      // En la vista previa (como en el tour) se ve, y no tapa los clics de lo que tenga abajo
      await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(3500);
      const pv = await n.$eval("#previa .cp-img", (e) => ({ ok: e.complete && e.naturalWidth > 0, pe: getComputedStyle(e).pointerEvents }));
      exige(pv.ok && pv.pe === "none", "en la vista previa la imagen no se ve o tapa los clics: " + JSON.stringify(pv));
      await n.keyboard.press("Escape"); await n.waitForTimeout(500);
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // Es del Laboratorio («Solo yo» al nacer)
      const u = await pagina("img3d-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Sin imagen");
      await u.click('#subtabs button:has-text("Capas")'); await u.waitForTimeout(1500); await pasarGuias(u);
      exige(!(await u.isVisible("#add-img")), "una cuenta normal ya ve «Imagen 3D» (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    // Pedido de Amar (nov 2026): un apartado en mozari.app con tours hechos con Mozari. Los elige él en su panel
    // (solo los de clientes que le dieron permiso); si no hay ninguno, la sección no aparece.
    await paso("Tours hechos con Mozari: el dueño elige tours publicados y salen en el sitio con portada y link", async () => {
      exige((await a.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), tour)) === 200, "no se pudo publicar el tour de prueba");
      const n = await pagina(DUENO);
      const api = (url, op) => n.evaluate(([u, o]) => fetch(u, o).then(async (r) => ({ s: r.status, d: await r.json().catch(() => ({})) })), [url, op || {}]);
      await api("api/admin/galeria", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ tours: [] }) });
      const x = await pagina(null);
      await x.goto(ESTUDIO + "/"); await x.waitForTimeout(1500);
      exige(!(await x.isVisible("#tours")), "sin tours elegidos la sección se ve vacía");
      // Panel de dueño → Tours en la web: agregar el tour, ponerle nombre y lugar
      await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(800); await pasarGuias(n);
      await n.click("#ver-cuentas"); await n.waitForTimeout(1200);
      // Desde el conteo de Cuentas, «tuyos» abre la lista con los tours del dueño; luego se elige el plan del tour de prueba
      await n.click('[data-tours-plan="dueno"]'); await n.waitForTimeout(1500);
      exige(await n.isVisible('.gal-planes [data-gal-plan="dueno"].primario'), "el conteo de Cuentas no lleva a la lista de ese plan");
      const gp = (await api("api/admin/galeria")).d, mio = (gp.publicados || []).find((t) => t.id === tour);
      exige(mio && ["desarrollos", "pro", "gratis", "dueno"].includes(mio.plan) && gp.publicados.every((t) => t.plan), "los tours publicados no traen el plan de su cuenta: " + JSON.stringify(mio));
      const otro = mio.plan === "pro" ? "gratis" : "pro";
      await n.click('[data-gal-plan="' + otro + '"]'); await n.waitForTimeout(500);
      exige(!(await n.isVisible('[data-gal-libre="' + tour + '"]')), "el tour sale en un plan que no es el suyo");
      await n.click('[data-gal-plan="' + mio.plan + '"]'); await n.waitForTimeout(500);
      const chip = await n.textContent('[data-gal-plan="' + mio.plan + '"]');
      exige(+(chip.match(/(\d+)\s*$/) || [])[1] === gp.publicados.filter((t) => t.plan === mio.plan).length, "el número del botón no cuadra: " + chip);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "galeria-planes.png") });
      exige(await n.isVisible('[data-gal-libre="' + tour + '"]'), "el tour publicado no sale para elegirlo");
      await n.click('[data-gal-libre="' + tour + '"] [data-gal-agregar]'); await n.waitForTimeout(1200);
      await n.fill('[data-gal-id="' + tour + '"] [data-gal-titulo]', "Desarrollo de prueba"); await n.press('[data-gal-id="' + tour + '"] [data-gal-titulo]', "Tab"); await n.waitForTimeout(800);
      await n.fill('[data-gal-id="' + tour + '"] [data-gal-lugar]', "León, Guanajuato"); await n.press('[data-gal-id="' + tour + '"] [data-gal-lugar]', "Tab"); await n.waitForTimeout(1000);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "galeria-panel.png") });
      const g = await x.evaluate(() => fetch("/galeria.json", { cache: "no-store" }).then((r) => r.json()));
      const t = g.tours[0];
      exige(g.tours.length === 1 && t.titulo === "Desarrollo de prueba" && t.lugar === "León, Guanajuato" && t.url === TOURS + "/" + tour + "/" && /\/escenas\/.+\.jpg$|archivos\//.test(t.portada), "la lista pública no trae el tour con su nombre, lugar, link y portada: " + JSON.stringify(g));
      exige((await x.request.get(t.portada)).status() === 200, "la portada del tour no se puede ver sin sesión");
      // El sitio lo muestra
      await x.goto(ESTUDIO + "/"); await x.waitForTimeout(2000);
      exige(await x.isVisible("#tours") && (await x.$$("#tours .tour-card")).length === 1 && /Desarrollo de prueba/.test(await x.textContent("#tours")) && await x.$('nav.links a[href="#tours"]'), "el sitio no muestra el tour en «Tours hechos con Mozari»");
      exige((await x.getAttribute("#tours .tour-card", "href")) === t.url, "la tarjeta no lleva al tour");
      if (process.env.CAPTURAS) { await x.$eval("#tours", (e) => e.scrollIntoView()); await x.waitForTimeout(800); await x.screenshot({ path: path.join(process.env.CAPTURAS, "galeria-web.png") }); }
      // Quitarlo: la sección desaparece
      await n.click('[data-gal-id="' + tour + '"] [data-gal-quitar]'); await n.waitForTimeout(1200);
      exige(((await x.evaluate(() => fetch("/galeria.json", { cache: "no-store" }).then((r) => r.json()))).tours || []).length === 0, "al quitarlo sigue en la web");
      exige(!n.errs.length && !x.errs.length, "errores: " + n.errs.concat(x.errs).join(" | ").slice(0, 200));
      await n.context().close(); await x.context().close();
    });
    // Pedido de Amar (nov 2026): la hoja «Ventas de Mozari» se actualiza sola (IMPORTDATA de un link con clave, sin correos)
    await paso("Ventas para Google Sheets: CSV con clave, sin correos, y sin clave no existe", async () => {
      const lk = await a.evaluate(() => fetch("api/admin/ventas-link").then((r) => r.json()));
      exige(/\/ventas\.csv\?k=[0-9a-f]{48}$/.test(lk.url || ""), "no da el link de ventas: " + JSON.stringify(lk));
      const lk2 = await a.evaluate(() => fetch("api/admin/ventas-link").then((r) => r.json()));
      exige(lk2.url === lk.url, "la clave cambia cada vez (la hoja dejaría de leerla)");
      const x = await pagina(null);
      const r = await x.request.get(lk.url), t = await r.text();
      exige(r.status() === 200 && /text\/csv/.test(r.headers()["content-type"]) && t.startsWith("Fecha,Cliente,ID cliente,Plan,Método,Moneda,Monto"), "el CSV no sale o no trae sus columnas: " + t.slice(0, 120));
      exige(!/@/.test(t), "el CSV trae correos");
      exige((await x.request.get(ESTUDIO + "/ventas.csv")).status() === 404 && (await x.request.get(ESTUDIO + "/ventas.csv?k=" + "0".repeat(48))).status() === 404, "sin la clave correcta igual se ven las ventas");
      await x.context().close();
    });
    // Pedido de Amar (nov 2026): los desarrollos suelen tener sus lotes en Google Earth (KMZ). Nace en el Laboratorio.
    await paso("Lotes desde un KMZ: dibuja el plano, lee número, manzana y superficie, y los coloca con 4 esquinas con su medida real", async () => {
      // Un KMZ de prueba como el de Google Earth: 2 manzanas de 6 lotes de 10 × 20 m, una calle, y el perímetro
      const lat0 = 21.1235, lon0 = -101.6801, mLat = 1 / 111195, mLon = 1 / (111195 * Math.cos((lat0 * Math.PI) / 180));
      const ll = (x, y) => (lon0 + x * mLon).toFixed(8) + "," + (lat0 + y * mLat).toFixed(8) + ",0";
      const rect = (x, y, w, h) => [ll(x, y), ll(x + w, y), ll(x + w, y + h), ll(x, y + h), ll(x, y)].join(" ");
      const pol = (nombre, coords, datos) => "<Placemark><name>" + nombre + "</name>" + (datos ? "<ExtendedData>" + Object.entries(datos).map(([k, v]) => '<Data name="' + k + '"><value>' + v + "</value></Data>").join("") + "</ExtendedData>" : "") +
        "<Polygon><outerBoundaryIs><LinearRing><coordinates>" + coords + "</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>";
      let m7 = "", m8 = "";
      for (let k = 0; k < 6; k++) { const x = (k % 3) * 10, y = k < 3 ? 0 : 20; m7 += pol("Lote " + (k + 1), rect(x, y, 10, 20)); }
      const nums8 = ["10", "11", "12A", "13", "14", "15"];
      for (let k = 0; k < 6; k++) { const x = 60 + (k % 3) * 10, y = k < 3 ? 0 : 20; m8 += pol("Polígono " + k, rect(x, y, 10, 20), Object.assign({ LOTE: nums8[k], MANZANA: "8" }, k === 1 ? { SUPERFICIE: "205.5" } : {})); }
      const kml = '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Desarrollo</name>' +
        pol("Perímetro", rect(-15, -15, 120, 70)) + "<Folder><name>Manzana 7</name>" + m7 + "</Folder>" + m8 +
        "<Placemark><name>Calle</name><LineString><coordinates>" + ll(45, -10) + " " + ll(45, 50) + "</coordinates></LineString></Placemark></Document></kml>";
      // KMZ = ZIP con doc.kml comprimido (deflate), como lo exporta Google Earth
      const zlib = require("zlib"), crc32 = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
      const datos = Buffer.from(kml, "utf8"), comp = zlib.deflateRawSync(datos), nombre = Buffer.from("doc.kml");
      const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(8, 8); loc.writeUInt32LE(crc32(datos), 14); loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(datos.length, 22); loc.writeUInt16LE(nombre.length, 26);
      const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(crc32(datos), 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(datos.length, 24); cen.writeUInt16LE(nombre.length, 28);
      const fin = Buffer.alloc(22), dirIni = 30 + nombre.length + comp.length; fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 8); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(46 + nombre.length, 12); fin.writeUInt32LE(dirIni, 16);
      const kmz = Buffer.concat([loc, nombre, comp, cen, nombre, fin]);
      const n = await pagina(DUENO); await nuevoTour(n, "Desde KMZ");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      const st = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      const [cx, cy] = [st[0] + st[2] / 2, st[1] + st[3] / 2];
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      await n.click("#ref-boton"); await n.waitForTimeout(400);
      exige(/\.kmz/.test(await n.getAttribute("#ref-archivo2", "accept")) && /KMZ/.test(await n.textContent("#ref-subir-txt")), "el plano de referencia no acepta KMZ");
      await n.setInputFiles("#ref-archivo2", { name: "desarrollo.kmz", mimeType: "application/vnd.google-earth.kmz", buffer: kmz });
      let ancho = 0; for (let i = 0; i < 25 && !ancho; i++) { await n.waitForTimeout(600); ancho = await n.$eval("#ref-img", (e) => (e.hidden ? 0 : e.naturalWidth)); }
      exige(ancho > 1000, "el KMZ no se pudo ver como plano: " + (await n.textContent("#toast").catch(() => "")) + " · " + n.errs.join(" | ").slice(0, 300)); await n.waitForTimeout(800);
      exige(/Plano bueno/.test(await n.textContent("#ref-calidad")), "el KMZ no salió como plano bueno: " + (await n.textContent("#ref-calidad")));
      const alto = await n.$eval("#ref-img", (e) => e.naturalHeight);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "kmz-plano.png") });
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "560px"; p.style.height = "420px"; });
      await pasarGuias(n); await n.click("#ref-ajustar"); await n.click("#ref-lotes"); await n.waitForTimeout(500); await pasarGuias(n); await n.waitForTimeout(300);
      const aPant = (x, y) => n.evaluate(([x, y]) => { const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.getElementById("ref-lienzo").style.transform), v = document.getElementById("ref-vista").getBoundingClientRect(); return [v.x + +m[1] + x * +m[3], v.y + +m[2] + y * +m[3]]; }, [x, y]);
      // El terreno mide 120 m: la manzana 7 va de 15 a 45 m (de izquierda a derecha) y la 8 de 75 a 105 m
      const recuadro = async (a, b) => {
        const [ax, ay] = await aPant((a / 120) * ancho, alto * 0.05), [bx, by] = await aPant((b / 120) * ancho, alto * 0.95);
        await n.mouse.move(ax, ay); await n.mouse.down(); await n.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 6 }); await n.mouse.move(bx, by, { steps: 6 }); await n.mouse.up();
        let info = ""; for (let i = 0; i < 20 && !/elegid|No /.test(info); i++) { await n.waitForTimeout(400); info = await n.textContent("#ref-lotes-info"); }
        return info;
      };
      const colocar = async () => {
        await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "300px"; p.style.height = "230px"; });
        await n.click("#ref-colocar"); await n.waitForTimeout(300);
        for (const [x, y] of [[0.4, 0.5], [0.9, 0.5], [0.9, 0.9], [0.4, 0.9]]) { await n.mouse.click(st[0] + st[2] * x, st[1] + st[3] * y); await n.waitForTimeout(250); }
        await n.waitForTimeout(2500);
      };
      let info = await recuadro(8, 52);
      exige(/^6 lotes elegidos/.test(info), "no salieron los 6 lotes de la manzana 7 (" + info + ")");
      exige(/Manzana 7, leída del plano/.test(info) && /números y las superficies salen del plano/.test(info), "no leyó la manzana (de la carpeta), los números o la superficie del KMZ: " + info);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "kmz-manzana.png") });
      await colocar();
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const deMz = async (mz) => Object.values((await leer()).capas).flat().filter((c) => c.lote && c.lote.manzana === mz);
      const l7 = await deMz("7");
      exige(l7.length === 6 && ["1", "2", "3", "4", "5", "6"].every((x) => l7.some((c) => c.lote.numero === x)), "los lotes de la manzana 7 no salieron con sus números del KMZ: " + l7.map((c) => c.lote.numero).join(","));
      exige(l7.every((c) => Math.abs(+c.lote.area - 200) < 1), "la superficie no salió de la medida real (200 m²): " + l7.map((c) => c.lote.area).join(","));
      exige(l7.every((c) => c.lote.lados.length === 4 && c.lote.lados.map(Number).sort((a, b) => a - b).every((v, i) => Math.abs(v - [10, 10, 20, 20][i]) < 0.2)), "las medidas de los lados no salieron reales (10 × 20 m): " + JSON.stringify(l7.map((c) => c.lote.lados)));
      // Manzana 8: los datos vienen en columnas (LOTE, MANZANA, SUPERFICIE), con un «12A»
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "560px"; p.style.height = "420px"; });
      await n.click("#ref-ajustar"); await n.waitForTimeout(300);
      info = await recuadro(68, 112);
      exige(/^6 lotes elegidos/.test(info) && /Manzana 8, leída del plano/.test(info), "la manzana 8 no salió con sus 6 lotes y su nombre: " + info);
      await colocar();
      const l8 = await deMz("8");
      exige(l8.length === 6 && l8.some((c) => c.lote.numero === "12-A") && l8.some((c) => c.lote.numero === "10"), "los lotes de la manzana 8 no salieron con los números de sus datos: " + l8.map((c) => c.lote.numero).join(","));
      exige(+l8.find((c) => c.lote.numero === "11").lote.area === 205.5, "la superficie escrita en el KMZ (205.5) no se respetó");
      exige(!Object.values((await leer()).capas).flat().some((c) => c.lote && Math.abs(+c.lote.area - 8400) < 50), "el perímetro del terreno salió como lote");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
      // Es del Laboratorio («Solo yo» al nacer): una cuenta normal no puede subir KMZ
      const u = await pagina("kmz-" + Date.now() + "@prueba.mx");
      exige(!/kmz/.test((await u.getAttribute("#ref-archivo2", "accept")) || ""), "una cuenta normal ya puede subir KMZ (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    await paso("Plano con textos: lee número, superficie y manzana; y el Excel de otra manzana avisa antes de importar", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Plano con textos");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800);
      const st = await n.evaluate(() => { const e = [...document.querySelectorAll(".capas")].find((x) => x.getClientRects().length && x.getBoundingClientRect().width > 300); const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      const [cx, cy] = [st[0] + st[2] / 2, st[1] + st[3] / 2];
      for (let i = 0; i < 4; i++) { await n.mouse.move(cx, cy + 250); await n.mouse.down(); for (let k = 1; k <= 10; k++) await n.mouse.move(cx, cy + 250 - k * 50); await n.mouse.up(); await n.waitForTimeout(300); }
      // Manzana de 2 × 4 con el número y la superficie escritos (texto de verdad) dentro de cada lote, y «MZA XXX» arriba
      const L = (pts) => '<polyline fill="none" stroke="#000" stroke-width="1.5" points="' + pts.map((p) => p.join(",")).join(" ") + '"/>';
      const T = (x, y, t, tam) => '<text x="' + x + '" y="' + y + '" font-family="Arial" font-size="' + (tam || 9) + '" text-anchor="middle">' + t + "</text>";
      const nums = ["L-1", "L-2", "L-3A", "L-4", "L-5", "L-6", "L-7", "L-8"], sups = [1000, 1010.5, 1200, 1210, 990, 1005, 1499.99, 1500];
      let svg = '<svg width="800" height="500" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="500" fill="#fff"/>' +
        L([[100, 100], [700, 100], [700, 400], [100, 400], [100, 100]]) + L([[100, 250], [700, 250]]) + [250, 400, 550].map((x) => L([[x, 100], [x, 400]])).join("") + T(400, 80, "MZA XXX", 14);
      for (let k = 0; k < 8; k++) { const x = 175 + (k % 4) * 150, y = k < 4 ? 170 : 320; svg += T(x, y, nums[k]) + T(x, y + 14, "S=" + sups[k].toLocaleString("en-US", { minimumFractionDigits: 2 }) + "m2", 7); }
      svg += "</svg>";
      const hoja = await navegador.newPage(); await hoja.setContent('<!doctype html><html><body style="margin:0">' + svg + "</body></html>");
      const pdf = await hoja.pdf({ width: "800px", height: "500px", printBackground: true }); await hoja.close();
      await n.click("#ref-boton"); await n.waitForTimeout(400);
      await n.setInputFiles("#ref-archivo2", { name: "manzana-con-textos.pdf", mimeType: "application/pdf", buffer: pdf });
      let ancho = 0; for (let i = 0; i < 25 && !ancho; i++) { await n.waitForTimeout(600); ancho = await n.$eval("#ref-img", (e) => (e.hidden ? 0 : e.naturalWidth)); }
      exige(ancho > 500, "el PDF no se pudo ver"); await n.waitForTimeout(3000);
      exige(/Plano bueno/.test(await n.textContent("#ref-calidad")), "un PDF vectorial sencillo (una manzana) no salió como «Plano bueno»: " + (await n.textContent("#ref-calidad")));
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "560px"; p.style.height = "420px"; });
      await pasarGuias(n); await n.click("#ref-ajustar"); await n.click("#ref-lotes"); await n.waitForTimeout(500); await pasarGuias(n); await n.waitForTimeout(300);
      const aPant = (x, y) => n.evaluate(([x, y]) => { const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.getElementById("ref-lienzo").style.transform), v = document.getElementById("ref-vista").getBoundingClientRect(); return [v.x + +m[1] + x * +m[3], v.y + +m[2] + y * +m[3]]; }, [x, y]);
      const k = ancho / 800, [ax, ay] = await aPant(80 * k, 60 * k), [bx, by] = await aPant(720 * k, 420 * k);
      await n.mouse.move(ax, ay); await n.mouse.down(); await n.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 6 }); await n.mouse.move(bx, by, { steps: 6 }); await n.mouse.up();
      let info = ""; for (let i = 0; i < 20 && !/elegid|No /.test(info); i++) { await n.waitForTimeout(400); info = await n.textContent("#ref-lotes-info"); }
      exige(/^8 lotes elegidos/.test(info), "no salieron los 8 lotes (" + info + ")");
      exige(/números y las superficies salen del plano/.test(info) && /Manzana 30, leída del plano/.test(info), "no leyó del plano los números, las superficies o la manzana: " + info);
      exige((await n.inputValue("#ref-mz")) === "30", "la manzana no quedó en 30 (leída de «MZA XXX»)");
      const vistos = await n.$$eval("#ref-sel text.num", (l) => l.map((e) => e.textContent));
      exige(vistos.includes("3-A") && vistos.includes("8"), "el plano no muestra los números leídos: " + vistos.join(","));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "plano-textos.png") });
      // Colocar la manzana: los lotes salen con el número y la superficie del plano
      await n.evaluate(() => { const p = document.getElementById("ref-panel"); p.style.width = "300px"; p.style.height = "230px"; });
      await n.click("#ref-colocar"); await n.waitForTimeout(300);
      for (const [x, y] of [[0.4, 0.5], [0.9, 0.5], [0.9, 0.9], [0.4, 0.9]]) { await n.mouse.click(st[0] + st[2] * x, st[1] + st[3] * y); await n.waitForTimeout(250); }
      await n.waitForTimeout(3000);
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      const lotes = async () => Object.values((await leer()).capas).flat().filter((c) => c.lote && c.lote.manzana === "30");
      const ls = await lotes(), porNum = Object.fromEntries(ls.map((c) => [c.lote.numero, c.lote]));
      exige(ls.length === 8 && ["1", "2", "3-A", "4", "5", "6", "7", "8"].every((x) => porNum[x]), "los lotes no salieron con los números del plano: " + ls.map((c) => c.lote.numero).join(","));
      exige(+porNum["3-A"].area === 1200 && +porNum["7"].area === 1499.99, "los lotes no salieron con la superficie del plano: " + ls.map((c) => c.lote.numero + "=" + c.lote.area).join(", "));
      // Excel de otra manzana (superficies que no van): avisa y, si dices que no, no cambia nada
      await n.keyboard.press("Escape"); await n.waitForTimeout(300);
      await n.click('#subtabs button:has-text("Fichas técnicas")'); await n.waitForTimeout(1200); await pasarGuias(n);
      await n.evaluate(() => { window.__conf = []; window.confirm = (m) => { window.__conf.push(m); return window.__si === true; }; });
      const csv = (filas) => ({ name: "lotes.csv", mimeType: "text/csv", buffer: Buffer.from("Manzana,Lote,Superficie m2,Precio\n" + filas.map((f) => f.join(",")).join("\n")) });
      const otra = [[30, 1, 1757.75, 500000], [30, 2, 1428.38, 500000], [30, "3-A", 1050.21, 500000], [30, 4, 999.91, 500000], [30, 5, 2205.1, 500000], [30, 6, 1683.02, 500000], [30, 7, 1000.51, 500000], [30, 8, 6189.57, 500000]];
      await n.setInputFiles("#lx-archivo", csv(otra)); await n.waitForTimeout(1200);
      const conf1 = await n.evaluate(() => window.__conf.slice());
      exige(conf1.length === 1 && /no se parecen a los lotes dibujados/.test(conf1[0]), "con superficies de otra manzana no avisó: " + JSON.stringify(conf1));
      exige(+(await lotes()).find((c) => c.lote.numero === "1").lote.area === 1000 && !(await lotes()).some((c) => c.lote.precio), "dijo que no y aun así cambió los lotes");
      // Números recorridos (el Excel trae el 9 y lo dibujado el 8): también avisa
      await n.evaluate(() => (window.__conf = []));
      await n.setInputFiles("#lx-archivo", csv(sups.map((a, i) => [30, i === 2 ? "3A" : i === 7 ? 9 : i + 1, a, 750000]))); await n.waitForTimeout(1200);
      const conf2 = await n.evaluate(() => window.__conf.slice());
      exige(conf2.length === 1 && /recorridos/.test(conf2[0]) && /lote 9/i.test(conf2[0]), "con los números recorridos no avisó: " + JSON.stringify(conf2));
      // El Excel correcto (con «3A» escrito sin guion) entra sin preguntar
      await n.evaluate(() => (window.__conf = []));
      await n.setInputFiles("#lx-archivo", csv(sups.map((a, i) => [30, i === 2 ? "3A" : i + 1, a, 750000 + i]))); await n.waitForTimeout(1200);
      exige(!(await n.evaluate(() => window.__conf.length)), "con el Excel correcto preguntó de todos modos");
      const ls2 = await lotes();
      exige(ls2.every((c) => +c.lote.precio >= 750000) && +ls2.find((c) => c.lote.numero === "3-A").lote.precio === 750002, "el Excel correcto no llenó los precios (incluido el 3-A escrito «3A»)");
      // Lotes sin superficie (como los que se hicieron antes de leer el plano): se compara el tamaño dibujado en la esfera
      const d = await leer(); Object.values(d.capas).flat().forEach((c) => { if (c.lote && c.lote.manzana === "30") { c.lote.area = ""; c.lote.precio = ""; } });
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudieron quitar las superficies");
      await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n);
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Fichas técnicas")'); await n.waitForTimeout(1200); await pasarGuias(n);
      await n.evaluate(() => { window.__conf = []; window.confirm = (m) => { window.__conf.push(m); return false; }; });
      await n.setInputFiles("#lx-archivo", csv(otra)); await n.waitForTimeout(1200);
      const conf3 = await n.evaluate(() => window.__conf.slice());
      exige(conf3.length === 1 && /no se parecen a los lotes dibujados/.test(conf3[0]), "sin superficies, el Excel de otra manzana no avisó: " + JSON.stringify(conf3));
      await n.evaluate(() => (window.__conf = []));
      await n.setInputFiles("#lx-archivo", csv(sups.map((a, i) => [30, i === 2 ? "3-A" : i + 1, a, 750000]))); await n.waitForTimeout(1200);
      exige(!(await n.evaluate(() => window.__conf.length)), "sin superficies, el Excel correcto preguntó de todos modos");
      exige((await lotes()).every((c) => +c.lote.area > 0), "sin superficies, el Excel correcto no las llenó");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      await n.context().close();
    });
    // Reporte de un cliente (nov 2026): en un lote de la fila de atrás (su calle real es otra) la ficha ponía el frente de lado.
    // El botón «Frente» existía pero la ficha no le hacía caso en lotes de manzana, y al mover la manzana se borraba.
    await paso("El frente que elige el usuario manda en la ficha, también en lotes de manzana, y no se borra al mover la manzana", async () => {
      const leer = () => a.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), tour);
      const guardar = (d) => a.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [tour, d]);
      await a.keyboard.press("Escape"); await a.waitForTimeout(1500);
      const original = await leer(), esc = original.proyecto.escenaInicial || original.escenas[0].id, l = original.capas[esc] || [];
      const x = l.find((c) => c.lote && c.deManzana && (l.find((m) => m.id === c.deManzana) || {}).manzana && c.puntos.length === 4);
      exige(x, "el tour de prueba no tiene un lote de manzana");
      try {
        await a.goto(ESTUDIO + "/#t=" + tour); await a.reload(); await a.waitForTimeout(2500); await cerrarAnuncio(a); await irCapas(a);
        const elegirLote = async () => {
          const nom = await a.evaluate(([n, mz]) => { const li = [...document.querySelectorAll("#lista li")].find((e) => new RegExp("^\\S+ " + n + "( |$)").test(e.innerText.trim()) && e.innerText.trim().endsWith(mz)); if (li) li.querySelector("span").click(); return li ? li.querySelector("span").textContent.trim() : null; }, [x.lote.numero, x.lote.manzana]);
          exige(nom, "no encontré el lote " + x.lote.numero + " en la lista"); await a.waitForTimeout(500);
          return nom;
        };
        const nombre = await elegirLote();
        for (const [i, v] of [["0", "11"], ["1", "22"], ["2", "33"], ["3", "44"]]) { await a.fill('[data-lado="' + i + '"]', v); await a.dispatchEvent('[data-lado="' + i + '"]', "change"); await a.waitForTimeout(150); }
        await a.click('[data-frente="1"]'); await a.waitForTimeout(400);
        // Se mueve la manzana (un lote más y uno menos): el frente elegido sigue ahí
        await a.click('[data-acc="ir-manzana"]'); await a.waitForTimeout(500);
        await a.click('[data-mz-n="1"]'); await a.waitForTimeout(500); await a.click('[data-mz-n="-1"]'); await a.waitForTimeout(800);
        await elegirLote();
        exige(await a.isChecked('[data-frente="1"]'), "al mover la manzana se borró el frente que eligió el usuario");
        // La ficha dibuja ese lado abajo
        await a.click('#subtabs button:has-text("Fichas técnicas")'); await a.waitForTimeout(1200); await pasarGuias(a);
        await a.check('[data-fe="activa"]'); await a.waitForTimeout(400);
        const op = await a.evaluate((nom) => { const o = [...document.querySelectorAll("#fe-muestra option")].find((e) => e.textContent.trim() === nom); return o && o.value; }, nombre);
        exige(op, "el lote no está en «Ver con» de la ficha");
        await a.selectOption("#fe-muestra", op); await a.waitForTimeout(500);
        const abajo = await a.evaluate(() => { const t = [...document.querySelectorAll("#fe-lienzo .fd-medida")]; t.sort((p, q) => +q.getAttribute("y") - +p.getAttribute("y")); return t.map((e) => e.textContent); });
        exige(abajo.length === 4, "la ficha no muestra las 4 medidas: " + JSON.stringify(abajo));
        exige(/^22/.test(abajo[0]), "en la ficha el frente elegido (22 m) no quedó abajo: " + JSON.stringify(abajo));
      } finally {
        await a.waitForTimeout(1200); await guardar(original); await a.goto(ESTUDIO + "/#t=" + tour); await a.reload(); await a.waitForTimeout(2500); await cerrarAnuncio(a); // el tour regresa a como estaba
      }
    }, a);
    // Límite probado en un iPhone real (nov 2026): 1,100 lotes en una esfera aguanta, 1,500 cierra Safari.
    // Con margen para iPhones viejos: aviso desde 300 lotes por esfera y tope en 500.
    await paso("Tope de lotes por esfera: avisa en 300 y no deja pasar de 500 (el celular no lo aguanta)", async () => {
      const leer = () => a.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), tour);
      const guardar = (d) => a.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [tour, d]);
      await a.keyboard.press("Escape"); await a.waitForTimeout(1500); // que termine de guardar lo pendiente
      const original = await leer(), esc = original.proyecto.escenaInicial || original.escenas[0].id;
      const cuantos = (d) => (d.capas[esc] || []).filter((c) => c.lote).length;
      // Lotes de relleno a espaldas de la vista inicial, para no estorbar al dibujar el lote nuevo
      const yv = ((original.escenas.find((e) => e.id === esc) || {}).vista || {}).yaw || 0;
      const conLotes = (total) => {
        const d = JSON.parse(JSON.stringify(original)), faltan = total - cuantos(d);
        const suelo = (x, z) => { const a2 = Math.atan2(x, z) + yv + Math.PI; return [+a2.toFixed(5), +Math.asin(1 / Math.hypot(x, 1, z)).toFixed(5)]; };
        for (let i = 0; i < faltan; i++) {
          const x0 = (i % 40) * 0.12 - 2.4, z0 = 1 + Math.floor(i / 40) * 0.2;
          d.capas[esc].push({ id: "relleno" + i, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[x0, z0], [x0 + 0.1, z0], [x0 + 0.1, z0 + 0.18], [x0, z0 + 0.18]].map(([x, z]) => suelo(x, z)),
            relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 }, lote: { numero: String(900 + i), manzana: "Z", estado: "disponible", lados: ["", "", "", ""] } });
        }
        return d;
      };
      const dibujarLote = async () => {
        await a.goto(ESTUDIO + "/#t=" + tour); await a.reload(); await a.waitForTimeout(2500); await cerrarAnuncio(a); await irCapas(a);
        await a.click("#add-lote"); await a.waitForTimeout(300); await pasarGuias(a);
        for (const [x, y] of [[460, 700], [560, 700], [560, 780], [460, 780]]) { await a.mouse.click(x, y); await a.waitForTimeout(120); }
        await a.keyboard.press("Enter"); await a.waitForTimeout(600);
        const aviso = await a.textContent("#toast").catch(() => "");
        if (process.env.CAPTURAS) await a.screenshot({ path: path.join(process.env.CAPTURAS, "tope-" + (/Máximo/.test(aviso) ? "500" : "300") + ".png") });
        await a.waitForTimeout(1500); // guardado en la nube
        return aviso;
      };
      try {
        exige((await guardar(conLotes(299))) === 200, "no se pudo preparar el tour con 299 lotes");
        const a1 = await dibujarLote();
        exige(/ya tiene 300 lotes/.test(a1), "al llegar a 300 lotes no avisó (dijo: «" + a1 + "»)");
        exige(cuantos(await leer()) === 300, "el lote 300 no se guardó");
        exige((await guardar(conLotes(500))) === 200, "no se pudo preparar el tour con 500 lotes");
        const a2 = await dibujarLote();
        exige(/Máximo 500 lotes por esfera/.test(a2), "el lote 501 no avisó del tope (dijo: «" + a2 + "»)");
        exige(cuantos(await leer()) === 500, "dejó pasar de 500 lotes: " + cuantos(await leer()));
        exige(await a.evaluate(() => [...document.querySelectorAll("#lista li")].length > 0), "la lista de capas quedó vacía después del tope");
      } finally {
        await guardar(original); await a.goto(ESTUDIO + "/#t=" + tour); await a.reload(); await a.waitForTimeout(2500); await cerrarAnuncio(a); // el tour regresa a como estaba
      }
    }, a);
    // Auditoría (14 nov 2026). Un usuario pidió «alguna imagen para crear ejemplos»: quien no trae sus fotos 360 a la mano
    // no podía probar nada. En un tour sin esferas, «Probar con fotos de ejemplo» sube 2 de muestra por la subida de siempre.
    await paso("Fotos de ejemplo (Laboratorio, nace Solo yo): un tour vacío ofrece 2 fotos de muestra y quedan como esferas normales", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const vacio = async (p, nombre) => {
        await p.fill("#nuevo-tour input", nombre); await p.click("#nuevo-tour button"); await p.waitForTimeout(3000);
        await p.click('#nav button:has-text("Panoramas")'); await p.waitForTimeout(900);
        exige(await p.$("#subir-zona"), "no se llegó a la lista de panoramas de «" + nombre + "»");
        return idTour(p);
      };
      const u = await pagina("sin-fotos@prueba.mx"), n = await pagina(DUENO);
      try {
        const tu = await vacio(u, "Sin ejemplo");
        exige(!(await u.$("#subir-ejemplo")), "una cuenta normal ya ve las fotos de ejemplo (deben nacer Solo yo)");
        const tn = await vacio(n, "Con ejemplo");
        exige(await n.isVisible("#subir-ejemplo"), "el dueño no ve «Probar con fotos de ejemplo» en un tour sin esferas");
        await n.waitForTimeout(1200);
        const minis = await n.$$eval("#subir-ejemplo img", (l) => l.map((i) => (i.complete ? i.naturalWidth : 0)));
        exige(minis.length === 2 && minis.every((w) => w > 200), "las miniaturas de las fotos de ejemplo no cargan: " + minis);
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "ejemplo-boton.png") });
        await n.click("#subir-ejemplo");
        for (let i = 0; i < 150; i++) { await n.waitForTimeout(1000); if ((await n.$$("#pano-lista [data-abrir]")).length >= 2) break; }
        const nombres = await n.$$eval("#pano-lista [data-renombrar]", (l) => l.map((i) => i.value));
        exige(nombres.length === 2 && nombres[0] === "Vista aérea" && nombres[1] === "Entrada", "las fotos de ejemplo no quedaron como 2 esferas con su nombre: " + nombres.join(", "));
        exige(!(await n.$("#subir-ejemplo")), "con esferas en el tour el botón de ejemplo debe quitarse");
        await n.waitForTimeout(2500);
        const guardado = (await api(n, "t/" + tn + "/proyecto.json")).d;
        exige(guardado && guardado.escenas.length === 2, "las esferas de ejemplo no se guardaron en el tour");
        const esc1 = (await api(n, "t/" + tn + "/escenas/" + guardado.escenas[0].id + "/escena.json")).d;
        exige(esc1 && esc1.origen.ancho === 6000 && esc1.origen.alto === 3000 && esc1.niveles.length >= 3, "la esfera de ejemplo no se preparó completa: " + JSON.stringify(esc1 && esc1.origen));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "ejemplo-listo.png") });
        // se abre y se ve (no negra): el centro de la esfera tiene color
        await n.click("#pano-lista [data-abrir]"); await n.waitForTimeout(3500); await cerrarGuia(n);
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "ejemplo-esfera.png") });
        // al darla a todos, la cuenta normal la ve en su tour vacío
        exige((await api(n, "api/admin/laboratorio/ejemplo", J("PUT", { modo: "todos", probadores: [] }))).s === 200, "no se pudo dar a todos");
        await u.goto(ESTUDIO + "/#t=" + tu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await u.click('#nav button:has-text("Panoramas")'); await u.waitForTimeout(900);
        exige(await u.isVisible("#subir-ejemplo"), "al darla a todos, la cuenta normal no ve las fotos de ejemplo");
        exige(await u.isVisible('.guia-tarjeta:has-text("fotos de ejemplo")').catch(() => false) || (await u.waitForSelector('.guia-tarjeta:has-text("fotos de ejemplo")', { timeout: 5000 }).then(() => true).catch(() => false)), "la primera vez no salió el tutorial de las fotos de ejemplo");
      } finally {
        await api(n, "api/admin/laboratorio/ejemplo", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await u.context().close(); await n.context().close();
      }
    });
    // Auditoría (14 nov 2026). Para mandar el link de un tour había que abrirlo e ir a Publicar. Ahora va en su tarjeta de Mis Tours.
    await paso("Mis Tours (Laboratorio, nace Solo yo): el link del tour publicado se copia y se abre desde su tarjeta, sin entrar al tour", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO, { permissions: ["clipboard-read", "clipboard-write"] }), u = await pagina("link-normal@prueba.mx");
      const misTours = async (p) => { await p.click('#nav button:has-text("Mis Tours")'); await p.waitForTimeout(1500); };
      const publicar = async (p) => { await p.click('#nav button:has-text("Publicar")'); await p.waitForTimeout(600); await p.click('#subtabs button:has-text("Web")').catch(() => {}); await p.waitForTimeout(600); await p.click("#pub-publicar"); await p.waitForTimeout(4000); };
      try {
        await nuevoTour(n, "Link a la mano"); const id = await idTour(n);
        await misTours(n);
        exige(!(await n.$('[data-tour="' + id + '"] .card-link')), "un tour sin publicar no debe ofrecer link");
        await n.click('[data-tour="' + id + '"]'); await n.waitForTimeout(2500); await publicar(n);
        const linkPub = (await n.textContent("#pub-link")).trim(); // el mismo link que da Publicar
        exige(linkPub.endsWith("/" + id + "/"), "Publicar no muestra el link del tour: " + linkPub);
        await misTours(n);
        const tarjeta = '[data-tour="' + id + '"]';
        exige(await n.isVisible(tarjeta + " [data-copiar-link]"), "el tour publicado no trae «Copiar link» en su tarjeta");
        const href = await n.getAttribute(tarjeta + " a[data-abrir-link]", "href"), blanco = await n.getAttribute(tarjeta + " a[data-abrir-link]", "target");
        exige(href === linkPub && blanco === "_blank", "«Abrir» no lleva al tour publicado en otra pestaña: " + href);
        if (process.env.CAPTURAS) { await n.$eval(tarjeta, (e) => e.scrollIntoView({ block: "center" })); await n.screenshot({ path: path.join(process.env.CAPTURAS, "tours-link.png") }); }
        await n.click(tarjeta + " [data-copiar-link]"); await n.waitForTimeout(600);
        exige((await n.evaluate(() => navigator.clipboard.readText())) === linkPub, "«Copiar link» no dejó el link del tour en el portapapeles");
        exige(await n.isVisible("#nuevo-tour"), "copiar el link abrió el tour (debe quedarse en Mis Tours)");
        const r = await fetch(TOURS + "/" + id + "/"); exige(r.status === 200, "el tour publicado no abre: " + r.status);
        // oculto (modo privado): el link no se ofrece
        await n.click(tarjeta); await n.waitForTimeout(2500); await n.click('#nav button:has-text("Publicar")'); await n.waitForTimeout(600); await n.click('#subtabs button:has-text("Web")').catch(() => {}); await n.waitForTimeout(600);
        if (await n.$("#pub-privado")) { await n.click("#pub-privado"); await n.waitForTimeout(1500); await misTours(n); exige(!(await n.$(tarjeta + " .card-link")), "un tour oculto no debe ofrecer su link"); }
        // la cuenta normal no lo ve hasta que se le da
        await nuevoTour(u, "Sin link"); const iu = await idTour(u); await publicar(u); await misTours(u);
        exige(!(await u.$('[data-tour="' + iu + '"] .card-link')), "una cuenta normal ya ve el link en la tarjeta (debe nacer Solo yo)");
      } finally {
        await u.context().close(); await n.context().close();
      }
    });
    // Auditoría de la estética del resultado final (14 nov 2026). El tour abría «en frío», con la pregunta de sonido encima
    // de la imagen. Ahora puede abrir con una bienvenida: la marca, el nombre y un botón; ese toque enciende el sonido.
    await paso("Pantalla de bienvenida (Laboratorio, nace Solo yo): el tour abre con el nombre y un botón; al tocarlo entra y suena, sin la pregunta de sonido", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO), u = await pagina("sin-bienvenida@prueba.mx");
      const opaco = (p, sel) => p.$eval(sel, (e) => +getComputedStyle(e).opacity);
      const general = async (p) => { await p.click('#nav button:has-text("Proyecto")'); await p.waitForTimeout(400); await p.click('#subtabs button:has-text("General")'); await p.waitForTimeout(700); };
      try {
        await nuevoTour(u, "Sin bienvenida"); const iu = await idTour(u); await general(u);
        exige(!(await u.isVisible("#p-bv")), "una cuenta normal ya ve la pantalla de bienvenida (debe nacer Solo yo)");
        await nuevoTour(n, "Casa del Lago"); const id = await idTour(n); await general(n);
        exige(await n.isVisible("#p-bv"), "el dueño no ve «Pantalla de bienvenida» en Proyecto → General");
        exige(!(await n.isChecked("#p-bv-activa")) && !(await n.isVisible("#p-bv-boton")), "la bienvenida debe venir apagada");
        // apagada: el tour abre como siempre
        await n.fill("#p-desc", "Vive frente al lago."); await n.waitForTimeout(300);
        await n.check("#p-bv-activa"); await n.waitForTimeout(500);
        exige(await n.isVisible("#p-bv-boton"), "al prenderla no salen sus campos");
        await n.fill("#p-bv-boton", "Entrar al recorrido"); await n.waitForTimeout(1500);
        if (process.env.CAPTURAS) { await n.$eval("#p-bv", (e) => e.scrollIntoView({ block: "center" })); await n.screenshot({ path: path.join(process.env.CAPTURAS, "bienvenida-editor.png") }); }
        // vista previa del estudio: igual que publicada, con su botón para cerrar
        await n.click("#p-bv-ver"); await n.waitForSelector("#previa .bv", { timeout: 20000 }); await n.waitForTimeout(1200);
        exige((await n.textContent(".bv-nombre")) === "Casa del Lago" && /Entrar al recorrido/.test(await n.textContent(".bv-ir")) && /Vive frente al lago/.test(await n.textContent(".bv-frase")), "la bienvenida no trae el nombre, la frase y el texto del botón");
        exige((await opaco(n, "#pv-ui")) === 0 && (await opaco(n, "#pv-stage .capas")) === 0, "con la bienvenida en pantalla la interfaz y las capas deben esperar ocultas");
        exige(await n.isVisible(".bv-x"), "en la vista previa falta el botón para cerrarla");
        const y0 = await n.evaluate(() => new Promise((ok) => { const c = document.querySelector("#pv-stage canvas"); ok(c ? c.toDataURL("image/jpeg", 0.2).length : 0); }));
        await n.click(".bv-ir"); await n.waitForTimeout(1800);
        exige(!(await n.$("#previa .bv")) && (await opaco(n, "#pv-ui")) > 0.9 && (await opaco(n, "#pv-stage .capas")) > 0.9, "al tocar el botón la bienvenida no se quitó o la interfaz no entró");
        exige(!(await n.evaluate(() => document.getElementById("previa").classList.contains("con-bv"))), "la vista previa se quedó en modo bienvenida");
        void y0;
        await n.keyboard.press("Escape"); await n.waitForTimeout(400);
        if (!(await n.evaluate(() => document.getElementById("previa").hidden))) { await n.click('#pv-ui [data-sk="cerrar"]').catch(() => {}); await n.waitForTimeout(500); }
        // con música: publicada, nada suena ni pregunta hasta el toque; el toque la enciende
        await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(500);
        await n.setInputFiles("#m-archivo", { name: "fondo.wav", mimeType: "audio/wav", buffer: wavPrueba(20) }); await n.waitForTimeout(3500);
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pub = await (await fetch(TOURS + "/" + id + "/proyecto.json")).json();
        exige(pub.proyecto.bienvenida && pub.proyecto.bienvenida.activa === true, "la bienvenida no viajó al tour publicado del dueño");
        const visitante = async (op) => {
          const t = await pagina(null, op || {});
          await t.addInitScript(() => {
            window.__medios = []; window.__toque = false; const p = HTMLMediaElement.prototype.play;
            HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); if (!window.__toque) return Promise.reject(new DOMException("sin toque", "NotAllowedError")); return p.apply(this, arguments); };
          });
          await t.goto(TOURS + "/" + id + "/"); await t.waitForSelector(".bv", { timeout: 25000 }); await t.waitForTimeout(1500);
          return t;
        };
        const sonando = (t) => t.evaluate(() => (window.__medios || []).some((m) => !m.paused));
        let t = await visitante();
        exige(!(await t.$(".bv-x")), "el tour publicado no debe traer el botón de cerrar la vista previa");
        exige(await t.isVisible(".bv-mudo"), "con música, la bienvenida debe ofrecer «Entrar sin sonido»");
        await t.waitForTimeout(2500);
        exige(!(await t.$(".son-pide")) && !(await sonando(t)), "con bienvenida no debe salir la pregunta de sonido ni sonar nada antes del toque");
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "bienvenida-compu.png") });
        await t.evaluate(() => (window.__toque = true)); await t.click(".bv-ir"); await t.waitForTimeout(2000);
        exige(await sonando(t), "al tocar «Entrar al recorrido» la música no empezó");
        exige(!(await t.$(".bv")) && !(await t.$(".son-pide")), "después de entrar quedó la bienvenida o salió la pregunta de sonido");
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "bienvenida-despues.png") });
        exige(!t.errs.length, "errores en el tour con bienvenida: " + t.errs.join(" | ").slice(0, 160));
        await t.context().close();
        // «Entrar sin sonido» se respeta
        t = await visitante();
        await t.evaluate(() => (window.__toque = true)); await t.click(".bv-mudo"); await t.waitForTimeout(1800);
        exige(!(await sonando(t)) && !(await t.$(".bv")), "«Entrar sin sonido» dejó sonando la música o no quitó la bienvenida");
        await t.mouse.click(700, 300); await t.waitForTimeout(900);
        exige(!(await sonando(t)), "después de «Entrar sin sonido», un toque en la esfera prendió la música");
        await t.context().close();
        // en el celular cabe completa, parada y acostada
        for (const d of ["iPhone 13", "iPhone 13 landscape"]) {
          const c = await visitante(Object.assign({}, devices[d], { acceptDownloads: false }));
          const cabe = await c.evaluate(() => { const b = document.querySelector(".bv-ir").getBoundingClientRect(), h = document.querySelector(".bv-nombre").getBoundingClientRect(); return h.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth + 1; });
          exige(cabe, "en " + d + " la bienvenida no cabe en la pantalla");
          if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "bienvenida-" + (/landscape/.test(d) ? "cel-acostado" : "cel") + ".png") });
          await c.context().close();
        }
        // una cuenta sin la función no la puede publicar, aunque la meta a mano en su proyecto
        const pu = (await api(u, "api/tours/" + iu)).d; pu.proyecto.bienvenida = { activa: true };
        exige((await api(u, "api/tours/" + iu, J("PUT", pu))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar el tour de la cuenta normal");
        const pubU = await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json();
        exige(!pubU.proyecto.bienvenida, "una cuenta sin la función publicó con bienvenida");
        // al darla a todos, la cuenta normal la ve con su tutorial
        exige((await api(n, "api/admin/laboratorio/bienvenida", J("PUT", { modo: "todos", probadores: [] }))).s === 200, "no se pudo dar a todos");
        await u.goto(ESTUDIO + "/#t=" + iu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await general(u);
        exige(await u.isVisible("#p-bv"), "al darla a todos, la cuenta normal no ve la pantalla de bienvenida");
        exige(await u.waitForSelector('.guia-tarjeta:has-text("bienvenida")', { timeout: 6000 }).then(() => true).catch(() => false), "la primera vez no salió el tutorial de la pantalla de bienvenida");
      } finally {
        await api(n, "api/admin/laboratorio/bienvenida", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await u.context().close(); await n.context().close();
      }
    });
    // Auditoría (14 nov 2026). En el diseño Cine (el de inicio) el botón de contacto y el nombre no salían en el celular,
    // y en Brújula el nombre de la esfera se repetía y se cortaba en la orilla.
    await paso("Acabado fino (Laboratorio, nace Solo yo): Cine en celular trae el botón de contacto y Brújula no repite ni corta el nombre", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO), u = await pagina("sin-acabado@prueba.mx");
      const conSkin = async (p, id, plantilla) => {
        const d = (await api(p, "api/tours/" + id)).d;
        d.skin = Object.assign({}, d.skin || {}, { plantilla, cta: { mostrar: true, texto: "Agendar visita", enlace: "https://wa.me/520000000000" } });
        exige((await api(p, "api/tours/" + id, J("PUT", d))).s === 200 && (await api(p, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar con " + plantilla);
      };
      const cel = async (id) => { const c = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); await c.goto(TOURS + "/" + id + "/"); await c.waitForSelector("#pv-ui.sk", { timeout: 25000 }); await c.waitForTimeout(3500); return c; };
      try {
        await nuevoTour(n, "Acabado fino"); const id = await idTour(n); await otraEsfera(n, "Terraza", "#9cc", "#a98"); await n.waitForTimeout(1500);
        await nuevoTour(u, "Sin acabado"); const iu = await idTour(u); await u.waitForTimeout(1500);
        // Cine en celular
        await conSkin(n, id, "cine"); await conSkin(u, iu, "cine");
        exige((await (await fetch(TOURS + "/" + id + "/proyecto.json")).json()).proyecto.acabado === true, "el tour del dueño no se publicó con el acabado fino");
        exige((await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json()).proyecto.acabado === false, "una cuenta sin la función publicó con el acabado fino");
        let c = await cel(id);
        const cine = await c.evaluate(() => {
          const b = document.querySelector("#pv-ui .c-cta-v"), nm = document.querySelector("#pv-ui .c-marca span.n"), fl = document.querySelector("#pv-ui .c-flechas");
          const r = b && b.getBoundingClientRect(), f = fl.getBoundingClientRect();
          return { fino: document.getElementById("pv-ui").classList.contains("sk-fino"), boton: !!(b && r.width > 60 && getComputedStyle(b).display !== "none"), href: b && b.getAttribute("href"), dentro: !!r && r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0,
            libre: !!r && r.left >= f.right - 1, nombre: !!nm && getComputedStyle(nm).display !== "none" && nm.getBoundingClientRect().width > 20 };
        });
        exige(cine.fino && cine.boton && cine.href === "https://wa.me/520000000000", "Cine en celular sigue sin el botón de contacto: " + JSON.stringify(cine));
        exige(cine.dentro && cine.libre, "el botón de contacto de Cine en celular se sale de la pantalla o tapa las flechas: " + JSON.stringify(cine));
        exige(cine.nombre, "Cine en celular sigue sin el nombre del proyecto");
        // Los velos oscuros de Cine van DETRÁS del título y del botón (antes los tapaban y salían grises). Se mide en la captura: el título es blanco.
        const cajaT = await c.evaluate(() => { const r = document.querySelector("#pv-ui .c-titulo h2").getBoundingClientRect(); return { x: Math.max(0, r.left), y: r.top, width: Math.min(260, r.width), height: r.height }; });
        const brillo = async (pg, caja) => { const { PNG } = require(LIB.pngjs); const im = PNG.sync.read(await pg.screenshot({ clip: caja })); let m = 0; for (let i = 0; i < im.data.length; i += 4) m = Math.max(m, Math.min(im.data[i], im.data[i + 1], im.data[i + 2])); return m; };
        const bFino = await brillo(c, cajaT);
        exige(bFino >= 245, "con acabado fino el título de Cine sigue opaco (los velos lo tapan): brillo " + bFino + " de 255");
        if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "acabado-cine-cel.png") });
        await c.context().close();
        c = await cel(iu);
        exige(!(await c.$("#pv-ui .c-cta-v")) && !(await c.evaluate(() => document.getElementById("pv-ui").classList.contains("sk-fino"))), "el tour de una cuenta sin la función ya trae el acabado fino");
        if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "acabado-cine-cel-antes.png") });
        await c.context().close();
        // en compu, Cine sigue con su botón arriba y sin el de abajo
        const dsk = await pagina(null); await dsk.goto(TOURS + "/" + id + "/"); await dsk.waitForSelector("#pv-ui.sk", { timeout: 25000 }); await dsk.waitForTimeout(2500);
        exige(await dsk.isVisible("#pv-ui .c-cta") && !(await dsk.$("#pv-ui .c-cta-v")), "en compu, Cine debe seguir con un solo botón de contacto, arriba");
        await dsk.context().close();
        // Brújula en celular: el nombre de la esfera actual no se repite arriba del punto ni se sale de la pantalla
        await conSkin(n, id, "brujula"); await conSkin(u, iu, "brujula");
        c = await cel(id);
        const br = await c.evaluate(() => { const s = document.querySelector('#pv-ui .b-paso[aria-current="true"] span'); const p = document.querySelector("#pv-ui .b-paso").getBoundingClientRect(); const z = document.elementFromPoint(p.left - 8, p.top + p.height / 2); return { op: s ? +getComputedStyle(s).opacity : -1, toca: !!(z && z.closest(".b-paso")) }; });
        exige(br.op === 0, "Brújula con acabado fino sigue repitiendo el nombre de la esfera actual arriba de su punto");
        exige(br.toca, "los puntos de la ruta de Brújula siguen con el área de toque chica");
        if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "acabado-brujula-cel.png") });
        exige(!c.errs.length, "errores en el tour con acabado fino: " + c.errs.join(" | ").slice(0, 160));
        await c.context().close();
        c = await cel(iu);
        exige((await c.evaluate(() => { const s = document.querySelector('#pv-ui .b-paso[aria-current="true"] span'); return s ? +getComputedStyle(s).opacity : -1; })) === 1, "sin la función, Brújula debe quedar como estaba");
        await c.context().close();
      } finally {
        await u.context().close(); await n.context().close();
      }
    });
    // Tutorial en video (Amar, 16 nov 2026: «un tutorial paso a paso para los que no saben cómo armar», en Loom).
    await paso("Tutorial en video (Laboratorio, nace Solo yo): tarjeta en Mis Tours y en un tour sin esferas que abre el video de Loom", async () => {
      const n = await pagina(DUENO), u = await pagina("sin-tutorial@prueba.mx");
      try {
        await n.click('#nav button:has-text("Mis Tours")').catch(() => {}); await n.waitForTimeout(1200);
        exige(await n.isVisible("#ver-tutorial"), "el dueño no ve la tarjeta del tutorial en Mis Tours");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "tutorial-tarjeta.png") });
        await n.click("#ver-tutorial"); await n.waitForTimeout(800);
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "tutorial-video.png") });
        exige(/loom\.com\/embed\/47f7e23f0a33477a9421277ad253bf7e/.test(await n.getAttribute(".tut-velo iframe", "src")), "el tutorial no abre el video de Loom");
        exige(/últimas actualizaciones/.test(await n.textContent(".tut-nota")), "el tutorial no avisa que se grabó antes de las actualizaciones");
        await n.keyboard.press("Escape"); await n.waitForTimeout(300);
        exige(!(await n.$(".tut-velo")), "Escape no cierra el tutorial");
        await n.fill("#nuevo-tour input", "Tour vacío"); await n.click("#nuevo-tour button"); await n.waitForTimeout(3000);
        await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(800);
        exige(await n.isVisible("#ver-tutorial-pano"), "en un tour sin esferas no sale el tutorial en Panoramas");
        await u.click('#nav button:has-text("Mis Tours")').catch(() => {}); await u.waitForTimeout(1200);
        exige(!(await u.$("#ver-tutorial")), "una cuenta sin la función ya ve el tutorial (debe nacer Solo yo)");
      } finally {
        await u.context().close(); await n.context().close();
      }
    });
    // Pedido de Amar (17 nov 2026): ventana «Mejora», junto a Mis Tours, donde vive la edición de las esferas: ajustes de imagen
    // (brillo, contraste, saturación, sombras, altas luces, temperatura, detalle) y quitar el tripié con corrector puntual y
    // tampón de clonar, como en Photoshop. La foto original no se toca; el tour publicado y el .zip salen con lo editado.
    await paso("Mejora (Laboratorio, nace Solo yo): ajustes de imagen en vivo y guardados al instante (sin rehacer la esfera); quitar el tripié con corrector y tampón; borrar un objeto en otra parte de la esfera; sale en el tour y en el .zip; la original regresa", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const pix = (p, url, x, y) => p.evaluate(async ([u, x, y]) => { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) return [-1, -1, -1]; const b = await createImageBitmap(await r.blob()), c = new OffscreenCanvas(b.width, b.height), q = c.getContext("2d"); q.drawImage(b, 0, 0); const d = q.getImageData(x, y, 4, 4).data; let s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } return s.map((v) => Math.round(v / 16)); }, [url, x, y]);
      const negro = (c) => c[0] >= 0 && c[0] + c[1] + c[2] < 90, verde = (c) => c[1] > 90 && c[1] > c[0];
      const n = await pagina(DUENO), u = await pagina("sin-mejora-" + Date.now() + "@prueba.mx");
      try {
        await nuevoTour(n, "Mejora de esferas"); const tour = await idTour(n);
        // Una esfera con «tripié»: una mancha negra en el piso (el nadir)
        await n.evaluate(async () => {
          const cv = document.createElement("canvas"); cv.width = 4096; cv.height = 2048; const x = cv.getContext("2d");
          x.fillStyle = "#7ab"; x.fillRect(0, 0, 4096, 1024); x.fillStyle = "#6a5"; x.fillRect(0, 1024, 4096, 1024); x.fillStyle = "#000"; x.fillRect(0, 1878, 4096, 170);
          x.fillStyle = "#d81818"; x.fillRect(2048 + 512 - 64, 1024 - 64, 128, 128); // un «estorbo» rojo en el horizonte, a 45°: queda entre la cara del frente y la de la derecha
          const bl = await new Promise((o) => cv.toBlob(o, "image/jpeg", 0.9)), inp = document.querySelector("#subir-zona input[type=file]"), dt = new DataTransfer(); dt.items.add(new File([bl], "tripie.jpg", { type: "image/jpeg" }));
          inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
        });
        for (let i = 0; i < 45; i++) { await n.waitForTimeout(1000); if ((await n.$$("#pano-lista [data-abrir]")).length > 1) break; }
        await n.waitForTimeout(1000);
        const esf = (await api(n, "api/tours/" + tour)).d.escenas.find((e) => e.nombre === "tripie").id, base = "t/" + tour + "/escenas/" + esf + "/";
        const json = async () => (await api(n, base + "escena.json")).d;
        exige(negro(await pix(n, base + "2/d/0/0.jpg", 760, 760)), "la esfera de prueba no trae el tripié en el piso");
        // La ventana Mejora
        exige(await n.isVisible('#nav [data-sec="mejora"]') && !(await u.$('#nav [data-sec="mejora"]')), "«Mejora» no sale para el dueño (o ya sale para una cuenta sin la función)");
        // En el celular no sale: es edición de compu (la ventana no cabe en pantalla chica)
        { const c = await pagina(DUENO, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await c.waitForTimeout(800);
          const cel = await c.evaluate(() => ({ mejora: !!document.querySelector('#nav [data-sec="mejora"]'), nav: document.querySelectorAll("#nav [data-sec]").length }));
          exige(!cel.mejora && cel.nav >= 4 && !c.errs.length, "en el celular sale la pestaña «Mejora» (o el estudio no abre bien): " + JSON.stringify(cel) + " " + c.errs.join(" | ").slice(0, 120)); await c.context().close(); }
        await n.click('#nav [data-sec="mejora"]'); await n.waitForTimeout(1800);
        await pasarGuias(n);
        await n.click('[data-mj-esf="' + esf + '"]'); await n.waitForTimeout(2500);
        exige(await n.isVisible("#mj-ajustes") && (await n.$$("#mj-ajustes [data-mj-aj]")).length === 7, "no salen los 7 ajustes");
        // En vivo (como Lightroom): el visor mismo pinta la esfera con los ajustes; con más brillo se aclara
        const luz = (sel) => n.$eval(sel, (c) => { const k = document.createElement("canvas"); k.width = 64; k.height = 36; const x = k.getContext("2d"); x.drawImage(c, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; });
        const l0 = await luz("#mj-stage canvas");
        await n.$eval('[data-mj-aj="brillo"]', (e) => { e.value = "60"; e.dispatchEvent(new Event("input", { bubbles: true })); }); await n.waitForTimeout(700);
        const l1 = await luz("#mj-stage canvas");
        exige(l0 > 60 && l1 > l0 + 12, "al subir el brillo la vista en vivo no se aclara: " + l0.toFixed(1) + " → " + l1.toFixed(1));
        // «Mantén para ver el antes»
        const ba = await (await n.$("#mj-antes")).boundingBox(); await n.mouse.move(ba.x + 20, ba.y + 10); await n.mouse.down(); await n.waitForTimeout(500);
        const l2 = await luz("#mj-stage canvas"); await n.mouse.up(); await n.waitForTimeout(500);
        exige(Math.abs(l2 - l0) < 3 && Math.abs((await luz("#mj-stage canvas")) - l1) < 3, "«Mantén para ver el antes» no enseña la esfera sin ajustes: " + [l0, l2, l1].map((v) => v.toFixed(1)));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "mejora-ajustes.png") });
        const espera = async (sel, t) => { for (let i = 0; i < t; i++) { await n.waitForTimeout(1000); if (!(await n.isVisible(sel))) return true; } return false; };
        // Aplicar: al instante, porque solo se guardan los números (no se rehace ninguna pieza de la esfera)
        const t0 = Date.now(); await n.click("#mj-aplicar");
        let j = null; for (let i = 0; i < 40; i++) { await n.waitForTimeout(150); j = await json(); if (j.ajustes && j.ajustes.brillo === 60) break; }
        const tardo = Date.now() - t0;
        exige(j.ajustes && j.ajustes.brillo === 60 && !j.ajuste && !j.retoque && tardo < 4000, "los ajustes no quedaron guardados al instante en la esfera: " + JSON.stringify({ a: j.ajuste, v: j.ajustes, ms: tardo }));
        await n.waitForTimeout(700);
        const o1 = await pix(n, base + "1/f/0/0.jpg", 380, 500), a1 = await pix(n, base + "e0-1/1/f/0/0.jpg", 380, 500);
        exige(Math.abs(a1[1] - o1[1]) < 3 && /Ajustada/.test(await n.textContent('[data-mj-esf="' + esf + '"]')) && Math.abs((await luz("#mj-stage canvas")) - l1) < 3, "la esfera guardada no dice «Ajustada» (o se rehicieron sus piezas, o dejó de verse ajustada): " + o1 + " → " + a1);
        // «Aplicar a todas las esferas»: también al instante
        const otra = (await api(n, "api/tours/" + tour)).d.escenas.find((e) => e.id !== esf).id, t1 = Date.now();
        await n.click("#mj-todas");
        let jo = null; for (let i = 0; i < 40; i++) { await n.waitForTimeout(150); jo = (await api(n, "t/" + tour + "/escenas/" + otra + "/escena.json")).d; if (jo.ajustes && jo.ajustes.brillo === 60) break; }
        exige(jo.ajustes && jo.ajustes.brillo === 60 && !jo.ajuste && Date.now() - t1 < 5000, "«Aplicar a todas» no dejó los ajustes al instante en la otra esfera: " + JSON.stringify({ v: jo.ajustes, ms: Date.now() - t1 }));
        await n.waitForTimeout(1200);
        // Quitar el tripié: corrector puntual, deshacer, tampón de clonar y guardar
        await n.click("#mj-tripie [data-retocar]"); await n.waitForSelector("#rt-c", { timeout: 20000 });
        for (let i = 0; i < 20 && (await n.$("#rt-carga")); i++) await n.waitForTimeout(500);
        await n.waitForTimeout(600);
        const centro = () => n.$eval("#rt-c", (c) => { const d = c.getContext("2d").getImageData((c.width / 2) | 0, (c.height / 2) | 0, 2, 2).data; return [d[0], d[1], d[2]]; });
        const r = await (await n.$("#rt-c")).boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        exige(negro(await centro()), "el piso no abre con el tripié al centro: " + (await centro()));
        await n.$eval("#rt-tam", (e) => { e.value = "520"; e.dispatchEvent(new Event("input", { bubbles: true })); });
        await n.mouse.move(cx, cy); await n.mouse.down(); await n.mouse.up(); await n.waitForTimeout(2000);
        exige(verde(await centro()), "el corrector puntual no rellenó el tripié con el piso: " + (await centro()));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "mejora-tripie.png") });
        await n.keyboard.press("Control+z"); await n.waitForTimeout(500);
        exige(negro(await centro()), "deshacer no regresó el tripié");
        await n.keyboard.press("s"); await n.waitForTimeout(200);
        await n.mouse.click(cx, cy); await n.waitForTimeout(300);
        exige(negro(await centro()), "el tampón pintó sin haber elegido de dónde copiar");
        await n.keyboard.down("Alt"); await n.mouse.click(cx + r.height * 0.34, cy); await n.keyboard.up("Alt"); await n.waitForTimeout(200);
        await n.mouse.click(cx, cy); await n.waitForTimeout(600);
        exige(verde(await centro()), "el tampón de clonar no copió el piso sobre el tripié: " + (await centro()));
        await n.click('.rt-velo [data-rt="guardar"]');
        exige(await espera(".rt-velo", 90), "guardar el retoque no terminó");
        j = await json();
        exige(j.ret && j.ret.d && j.ret.d[0] === 1 && !j.retoque && !j.ajuste && j.ajustes && j.ajustes.brillo === 60, "el retoque no quedó guardado (o se perdieron los ajustes): " + JSON.stringify({ r: j.ret, a: j.ajuste, v: j.ajustes }));
        const piso = { orig: await pix(n, base + "2/d/0/0.jpg", 760, 760), ret: await pix(n, base + "ed1-0/2/d/0/0.jpg", 760, 760), viejo: await pix(n, base + "e1-0/2/d/0/0.jpg", 760, 760) };
        exige(negro(piso.orig) && verde(piso.ret) && verde(piso.viejo), "el piso guardado no cuadra (original intacto y retocado sin tripié, también con el link de antes): " + JSON.stringify(piso));
        // Publicado y en el .zip
        exige((await api(n, "api/tours/" + tour + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const t = await pagina(null); await t.goto(TOURS + "/" + tour + "/"); await t.waitForTimeout(3500);
        const pub = "escenas/" + esf + "/";
        const pj = (await api(t, pub + "escena.json")).d;
        exige(pj.ret && pj.ret.d[0] === 1 && pj.ajustes && pj.ajustes.brillo === 60 && verde(await pix(t, pub + "ed1-0/preview.jpg", 126, 382)) && negro(await pix(t, pub + "preview.jpg", 126, 382)) && verde(await pix(t, pub + "ed1-0/2/d/0/0.jpg", 760, 760)), "el tour publicado no entrega la esfera editada");
        // El tour publicado pinta el cielo con los ajustes: #7ab (119,170,187) con brillo 60 queda cerca de (151,193,206)
        const vp = t.viewportSize(), png = require(LIB.pngjs).PNG.sync.read(await t.screenshot({ clip: { x: Math.round(vp.width * 0.62), y: Math.round(vp.height * 0.3), width: 24, height: 24 } }));
        const cielo = [0, 0, 0]; for (let i = 0; i < png.data.length; i += 4) for (let c = 0; c < 3; c++) cielo[c] += png.data[i + c] / (png.data.length / 4);
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "mejora-tour.png") });
        exige(cielo[0] > 138 && cielo[0] < 166 && cielo[1] > 183 && cielo[2] > 197, "el tour publicado no pinta la esfera con sus ajustes (el cielo debería verse más claro): " + cielo.map((v) => Math.round(v)));
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160)); await t.context().close();
        const z = (await api(n, "api/tours/" + tour + "/descargar")).d.archivos;
        const zd = z.find((a) => a.ruta === "escenas/" + esf + "/2/d/0/0.jpg"), zc = z.find((a) => /\/1\/f\/0\/0\.jpg$/.test(a.ruta) && !a.ruta.includes(esf));
        exige(!z.some((a) => /\/(ret|aj)\d+\//.test(a.ruta)) && zd && zd.desde === "escenas/" + esf + "/ed1-0/2/d/0/0.jpg" && zc && !zc.desde, "el .zip no lleva la esfera editada con su nombre de siempre: " + JSON.stringify(zd));
        // Borrar objetos: girar hasta el estorbo rojo, abrir esa parte de la esfera, pintarlo con el corrector y guardar
        const rojo = (c) => c[0] > 150 && c[1] < 90 && c[2] < 90;
        exige(rojo(await pix(n, base + "2/f/0/1.jpg", 700, 720)) && rojo(await pix(n, base + "2/r/0/0.jpg", 40, 720)), "la esfera de prueba no trae el estorbo rojo entre las caras f y r");
        exige(await n.isVisible("#mj-borrar-aqui"), "no sale «Borrar algo de esta vista»");
        { const sb = await (await n.$("#mj-stage")).boundingBox(), y = sb.y + sb.height * 0.6; await n.mouse.move(sb.x + sb.width * 0.72, y); await n.mouse.down(); for (let i = 1; i <= 12; i++) await n.mouse.move(sb.x + sb.width * (0.72 - 0.035 * i), y); await n.waitForTimeout(250); await n.mouse.up(); await n.waitForTimeout(1500); }
        await n.hover("#mj-borrar-aqui"); await n.waitForTimeout(300);
        exige(await n.$eval("#mj-mira", (e) => e.classList.contains("ver") && e.offsetWidth > 80), "al pasar por el botón no sale el recuadro de lo que se va a abrir");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "mejora-borrar-mira.png") });
        await n.click("#mj-borrar-aqui"); await n.waitForSelector("#rt-c", { timeout: 20000 });
        for (let i = 0; i < 40 && (await n.$("#rt-carga")); i++) await n.waitForTimeout(500);
        await n.waitForTimeout(600);
        exige(/Borrar objetos/.test(await n.textContent(".rt-cab")), "la ventana no dice «Borrar objetos»");
        const rojos = () => n.$eval("#rt-c", (c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let k = 0, sx = 0, sy = 0; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) { const i = (y * c.width + x) * 4; if (d[i] > 150 && d[i + 1] < 90 && d[i + 2] < 90) { k++; sx += x; sy += y; } } const r = c.getBoundingClientRect(); return { k, x: k ? r.left + ((sx / k) * r.width) / c.width : 0, y: k ? r.top + ((sy / k) * r.height) / c.height : 0 }; });
        const r0 = await rojos();
        exige(r0.k > 150, "al abrir esa parte de la esfera no se ve el estorbo rojo (¿la ventana no quedó donde se estaba viendo?): " + JSON.stringify(r0));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "mejora-borrar-antes.png") });
        await n.$eval("#rt-tam", (e) => { e.value = "270"; e.dispatchEvent(new Event("input", { bubbles: true })); });
        await n.mouse.move(r0.x, r0.y); await n.mouse.down(); await n.mouse.up(); await n.waitForTimeout(2500);
        const r1 = await rojos();
        exige(r1.k < 4, "el corrector puntual no borró el estorbo: quedan " + r1.k + " puntos rojos");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "mejora-borrar-despues.png") });
        await n.click('.rt-velo [data-rt="guardar"]');
        exige(await espera(".rt-velo", 90), "guardar lo borrado no terminó");
        j = await json();
        exige(j.ret && j.ret.d[0] === 1 && j.ret.f && j.ret.f[0] === 2 && j.ret.r && j.ret.r[0] === 2 && j.retoqueUlt === 2, "lo borrado no quedó guardado en las dos caras que toca (y el piso en su carpeta): " + JSON.stringify(j.ret));
        const cl = "ed1f2r2-0/", bo = { f0: await pix(n, base + "2/f/0/1.jpg", 700, 720), f1: await pix(n, base + cl + "2/f/0/1.jpg", 700, 720), r1: await pix(n, base + cl + "2/r/0/0.jpg", 40, 720), chico: await pix(n, base + cl + "1/f/0/0.jpg", 730, 384), prev: await pix(n, base + cl + "preview.jpg", 244, 2 * 256 + 126), piso: await pix(n, base + cl + "2/d/0/0.jpg", 760, 760), lejos: await pix(n, base + cl + "2/f/0/0.jpg", 100, 100) };
        exige(rojo(bo.f0) && !rojo(bo.f1) && !rojo(bo.r1) && !rojo(bo.chico) && !rojo(bo.prev) && verde(bo.piso) && bo.lejos[2] > 150, "la esfera guardada no cuadra (original con el estorbo; sin él en sus dos caras, en el nivel chico y en la vista previa; el piso sigue retocado): " + JSON.stringify(bo));
        exige(/Retocada/.test(await n.textContent('[data-mj-esf="' + esf + '"]')), "la esfera no dice «Retocada»");
        // Regresar: ajustes en 0 y «Restaurar original» del piso
        await n.click("#mj-cero"); await n.waitForTimeout(400); await n.click("#mj-aplicar"); await n.waitForTimeout(1500);
        j = await json(); exige(!j.ajuste && !j.ajustes && j.ret && j.ret.d[0] === 1 && !/Ajustada/.test(await n.textContent('[data-mj-esf="' + esf + '"]')), "con todo en 0 no se quitaron los ajustes (o se perdieron los retoques): " + JSON.stringify({ a: j.ajuste, v: j.ajustes, r: j.ret }));
        await n.click("#mj-tripie [data-retocar]"); await n.waitForSelector('.rt-velo [data-rt="original"]', { timeout: 20000 });
        for (let i = 0; i < 20 && (await n.$("#rt-carga")); i++) await n.waitForTimeout(500);
        await n.click('.rt-velo [data-rt="original"]'); await n.waitForTimeout(400);
        exige(/quitar todos/i.test(await n.textContent('.rt-velo [data-rt="original"]')) && (await json()).ret, "«Restaurar original» no pide confirmar antes de quitar todos los retoques");
        await n.click('.rt-velo [data-rt="original"]');
        exige(await espera(".rt-velo", 60), "restaurar el original no terminó");
        j = await json(); exige(!j.retoque && !j.ret && j.retoqueUlt === 2, "restaurar el original no quitó los retoques: " + JSON.stringify({ r: j.ret, u: j.retoqueUlt }));
        exige(rojo(await pix(n, base + "2/f/0/1.jpg", 700, 720)), "la esfera original ya no trae el estorbo");
        exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      } finally { await u.context().close(); await n.context().close(); }
    });
    // Novedad con los tours de ejemplo (Amar, 17 nov 2026): los links del texto se pueden tocar en el correo
    await paso("Novedades: los links del texto (tours de ejemplo) salen como link en el correo", async () => {
      const { correoNovedad } = await import(path.join(__dirname, "../nube/correos.js"));
      const c = correoNovedad({ nombre: "Ana", base: ESTUDIO, titulo: "Nuevo", texto: "Una página con tu marca\nMira un ejemplo: https://tours.mozari.app/encino-alto-1jcqf/landing", boton: "Ver", destino: "publicar/landing", baja: ESTUDIO + "/baja" });
      exige(/<a href="https:\/\/tours\.mozari\.app\/encino-alto-1jcqf\/landing"[^>]*>tours\.mozari\.app\/encino-alto-1jcqf\/landing<\/a>/.test(c.html) && /https:\/\/tours\.mozari\.app\/encino-alto-1jcqf\/landing/.test(c.texto), "el link del ejemplo no sale como link en el correo");
    });
    // Pedido de usuarios del diseño Brújula (Amar, 17 nov 2026): «que el norte sí apunte hacia el norte». En Interfaz se gira la
    // brújula (o se toca «Aquí es el norte» mirando al norte) y se queda en cada esfera; el tour publicado cuenta desde ahí.
    await paso("Brújula: el norte se gira en Interfaz, se guarda en cada esfera (o en todas) y el tour publicado marca el norte", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const n = await pagina(DUENO);
      try {
        await nuevoTour(n, "Brújula con norte"); const id = await idTour(n); await otraEsfera(n, "Lago", "#9bd", "#6a5"); await n.waitForTimeout(800);
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(1000); await pasarGuias(n);
        await n.click('#sk-panel button[data-sk-k="plantilla"][data-v="brujula"]'); await n.waitForTimeout(1500); await pasarGuias(n);
        exige(await n.isVisible("#sk-norte"), "en Interfaz no sale para girar la brújula");
        const grados = async (p) => +String(await p.textContent('[data-txt="grados"]')).replace(/\D/g, "");
        const g0 = await grados(n);
        await n.$eval("#sk-norte-rango", (e) => { e.value = "90"; e.dispatchEvent(new Event("input", { bubbles: true })); }); await n.waitForTimeout(500);
        exige((await grados(n)) === (g0 - 90 + 360) % 360 && /90°/.test(await n.textContent("#sk-norte-v")), "al girar la brújula no cambia lo que marca: " + g0 + " → " + (await grados(n)));
        await n.click("#sk-norte-aqui"); await n.waitForTimeout(400);
        exige((await grados(n)) === 0, "«Aquí es el norte» no deja la brújula en 0°: " + (await grados(n)));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "brujula-norte.png") });
        await n.click("#sk-norte-todas"); await n.waitForTimeout(1800);
        const d = (await api(n, "api/tours/" + id)).d, ns = d.escenas.map((e) => e.norte);
        exige(ns.length === 2 && ns.every((x) => Number.isFinite(x) && x === ns[0]), "el norte no quedó en todas las esferas: " + JSON.stringify(ns));
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(3500); await t.click(".snd-no").catch(() => {});
        const gt = await grados(t);
        exige(gt <= 4 || gt >= 356, "el tour publicado no marca el norte: " + gt + "°");
        await t.context().close();
        exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      } finally { await n.context().close(); }
    });
    // Pedido de Amar (17 nov 2026): abrir el Laboratorio a todos. La landing en la cuenta de prueba sale con la marca de agua
    // (como su tour) y con licencia sale limpia. Y en las licencias, el ícono de la pestaña es el del cliente (o uno neutro), nunca el de Mozari.
    await paso("Para todos: landing con marca de agua en cuenta de prueba y limpia con licencia; ícono propio de la pestaña en las licencias", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO), ts = Date.now(), cG = "prueba-ld-" + ts + "@prueba.mx", cP = "pro-icono-" + ts + "@prueba.mx";
      let g = null, pr = null;
      const conLanding = async (p, id) => { const d = (await api(p, "api/tours/" + id)).d; d.proyecto.landing = Object.assign({}, d.proyecto.landing, { activa: true, plantilla: "propiedad", pagos: { precio: "2500000", m2: "180" }, contacto: { whatsapp: "4770000000" } }); exige((await api(p, "api/tours/" + id, J("PUT", d))).s === 200, "no se guardó la landing"); };
      const publicar = async (p, id) => exige((await api(p, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
      const iconos = (t) => t.evaluate(() => [...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map((l) => l.getAttribute("href")));
      try {
        exige((await api(n, "api/admin/laboratorio/landing", J("PUT", { modo: "todos" }))).s === 200, "no se pudo abrir la landing a todos");
        g = await pagina(cG); pr = await pagina(cP);
        // Cuenta de prueba: puede usarla, con la marca de agua
        await nuevoTour(g, "Casa de prueba"); const idG = await idTour(g);
        await g.click('#nav button:has-text("Publicar")'); await g.waitForTimeout(600);
        await g.click('#subtabs button:has-text("Landing")'); await g.waitForTimeout(1500); await pasarGuias(g);
        exige(await g.isVisible("#ld-marca-nota"), "la cuenta de prueba no ve que su landing lleva la marca de Mozari");
        await g.click('#nav button:has-text("Interfaz")'); await g.waitForTimeout(900); await pasarGuias(g);
        exige(/sale el de Mozari/.test(await g.textContent("#sk-icono-grupo").catch(() => "")) && !(await g.$("#sk-icono-archivo")), "la cuenta de prueba puede cambiar el ícono de la pestaña");
        await conLanding(g, idG); await publicar(g, idG);
        const lg = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
        await lg.goto(TOURS + "/" + idG + "/landing"); await lg.waitForTimeout(2500);
        exige(await lg.isVisible(".hecho-mz") && (await lg.$(".agua-mz")) && /Hecho con Mozari/.test(await lg.textContent(".hecho-mz")), "la landing de la cuenta de prueba no lleva la marca de agua");
        if (process.env.CAPTURAS) await lg.screenshot({ path: path.join(process.env.CAPTURAS, "landing-prueba-marca.png") });
        exige(!(await iconos(lg)).some((h) => /archivos\/|^data:/.test(h)), "la cuenta de prueba no debe llevar ícono propio: " + (await iconos(lg)).join(","));
        await lg.goto(TOURS + "/" + idG + "/"); await lg.waitForTimeout(1500);
        exige((await iconos(lg)).some((h) => /favicon/.test(h)), "el tour de la cuenta de prueba perdió el ícono de Mozari");
        await lg.context().close();
        // Licencia Pro: landing limpia y su ícono en la pestaña
        const cu = (await api(n, "api/admin/cuentas")).d.cuentas.find((c) => c.email === cP);
        exige(cu && (await api(n, "api/admin/cuentas/" + cu.uid, J("PUT", { plan: "pro" }))).s === 200, "no se pudo pasar la cuenta a Pro");
        await pr.reload(); await pr.waitForTimeout(1500);
        await nuevoTour(pr, "Casa con licencia"); const idP = await idTour(pr);
        await pr.click('#nav button:has-text("Interfaz")'); await pr.waitForTimeout(1000); await pasarGuias(pr);
        exige(await pr.$("#sk-icono-archivo"), "la cuenta Pro no puede subir su ícono");
        await pr.evaluate(async () => {
          const c = document.createElement("canvas"); c.width = 600; c.height = 400; const x = c.getContext("2d"); x.fillStyle = "#C6A15E"; x.fillRect(0, 0, 600, 400); x.fillStyle = "#0E3A40"; x.fillRect(200, 100, 200, 200);
          const b = await new Promise((o) => c.toBlob(o, "image/png")), dt = new DataTransfer(); dt.items.add(new File([b], "icono.png", { type: "image/png" }));
          const i = document.getElementById("sk-icono-archivo"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true }));
        });
        await pr.waitForTimeout(2500);
        if (process.env.CAPTURAS) { await pr.$eval("#sk-icono-grupo", (e) => e.scrollIntoView({ block: "center" })); await pr.screenshot({ path: path.join(process.env.CAPTURAS, "icono-interfaz.png") }); }
        const dP = (await api(pr, "api/tours/" + idP)).d;
        exige(/^archivos\/icono-[a-z0-9]+\.png$/.test(dP.skin.icono || ""), "no se guardó el ícono: " + dP.skin.icono);
        await conLanding(pr, idP); await publicar(pr, idP);
        const t = await pagina(null);
        for (const ruta of ["/", "/landing"]) {
          await t.goto(TOURS + "/" + idP + ruta); await t.waitForTimeout(2000);
          const hs = await iconos(t);
          exige(hs.length && hs.every((h) => h.includes("archivos/icono-")) && !hs.some((h) => /favicon|apple-touch-icon\.png/.test(h)), "en " + ruta + " no sale su ícono (o queda el de Mozari): " + hs.join(","));
          if (ruta === "/landing") exige(!(await t.$(".agua-mz")) && !(await t.$(".hecho-mz")), "la landing con licencia lleva la marca de Mozari");
        }
        const ic = await t.request.get(TOURS + "/" + idP + "/" + dP.skin.icono);
        exige(ic.status() === 200 && /image\/png/.test(ic.headers()["content-type"] || ""), "el ícono no se puede ver: " + ic.status());
        // Sin ícono propio: uno neutro, tampoco el de Mozari
        await pr.click("#sk-icono-quitar"); await pr.waitForTimeout(1200); await publicar(pr, idP);
        await t.goto(TOURS + "/" + idP + "/"); await t.waitForTimeout(1500);
        const hn = await iconos(t);
        exige(hn.length === 1 && /^data:image\/svg\+xml/.test(hn[0]), "sin ícono propio no sale el neutro: " + hn.join(","));
        await t.context().close();
        exige(!g.errs.length && !pr.errs.length, "errores en el estudio: " + g.errs.concat(pr.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/landing", J("PUT", { modo: "yo" })).catch(() => {});
        if (g) await g.context().close(); if (pr) await pr.context().close(); await n.context().close();
      }
    });
    // Pedido de Amar (16 nov 2026): las métricas de los tours publicados de los usuarios, en su Panel de dueño
    await paso("Panel de dueño → Estadísticas: visitas de los tours de los usuarios (sin los del dueño), por plan, celular, contacto y detalle por tour", async () => {
      const correoU = "visitas-" + Date.now() + "@prueba.mx", u = await pagina(correoU); await nuevoTour(u, "Tour con visitas"); const id = await idTour(u);
      const n = await pagina(DUENO);
      // Las estadísticas se miden en los tours de cuentas con licencia (Pro y Desarrollos)
      const cu = (await n.evaluate(() => fetch("api/admin/cuentas").then((r) => r.json()))).cuentas.find((c) => c.email === correoU);
      exige(cu && (await n.evaluate((uid) => fetch("api/admin/cuentas/" + uid, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: "pro" }) }).then((r) => r.status), cu.uid)) === 200, "no se pudo pasar la cuenta a Pro");
      exige((await u.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar el tour del usuario");
      const esf = (await u.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), id)).escenas[0].id;
      const visita = (tour, i, o) => fetch(ESTUDIO + "/v/" + tour, { method: "POST", body: JSON.stringify(Object.assign({ v: "prueba" + Date.now().toString(36) + i, dur: 40 + i * 10, disp: "compu", ref: "whatsapp", esferas: { [esf]: 30 }, lotes: {}, contacto: 0 }, o)) });
      for (let i = 0; i < 5; i++) await visita(id, i, i < 3 ? { disp: "celular" } : i === 3 ? { contacto: 1 } : {});
      exige((await u.evaluate(() => fetch("api/admin/estadisticas").then((r) => r.status))) === 403, "una cuenta normal puede leer las estadísticas de todos");
      try {
        const d = await n.evaluate(() => fetch("api/admin/estadisticas?dias=7").then((r) => r.json()));
        const t = d.tours.find((x) => x.id === id);
        exige(t && t.visitas === 5 && t.semana === 5 && t.plan === "pro" && /^visitas-/.test(t.dueno), "el tour del usuario no sale con sus 5 visitas: " + JSON.stringify(t));
        exige(d.usuarios.visitas >= 5 && d.porPlan.pro.visitas >= 5 && d.muestra.n >= 5 && (d.muestra.disp.celular || 0) >= 3 && d.muestra.conContacto >= 1 && d.muestra.durMediana > 0, "el resumen no cuadra: " + JSON.stringify({ u: d.usuarios, m: d.muestra }));
        exige(d.tours.filter((x) => x.plan === "dueno").every((x) => x.visitas <= d.porPlan.dueno.visitas) && d.usuarios.visitas === d.porPlan.desarrollos.visitas + d.porPlan.pro.visitas + d.porPlan.gratis.visitas, "las visitas del dueño se mezclan con las de los usuarios");
        await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(800); await pasarGuias(n);
        await n.click("#ver-cuentas"); await n.waitForTimeout(1200);
        await n.click('[data-dueno="estadisticas"]'); await n.waitForTimeout(2000);
        exige(await n.isVisible(".est-adm .est-kpis") && /visitas/.test(await n.textContent(".est-adm .est-kpis")) && /tocan contacto/.test(await n.textContent(".est-adm .est-kpis")), "no se ve la pestaña de Estadísticas en el panel");
        exige(await n.isVisible('[data-est-tour="' + id + '"]'), "el tour del usuario no sale en la lista");
        await n.click('[data-est-tour="' + id + '"]'); await n.waitForTimeout(2000);
        const det = await n.textContent(".est-det").catch(() => "");
        exige(/5\s*visitas/.test(det) && /Esferas más vistas/.test(det), "el detalle del tour no se ve: " + det.slice(0, 160));
        await n.click('[data-adm-dias="7"]'); await n.waitForTimeout(1800);
        exige(await n.isVisible('.est-adm [data-adm-dias="7"][aria-pressed="true"]'), "no cambia a 7 días");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "panel-estadisticas.png"), fullPage: true });
        exige(!n.errs.length, "errores en el panel: " + n.errs.join(" | ").slice(0, 200));
      } finally {
        await n.context().close(); await u.context().close();
      }
    });
    // Pedido de David (reporte, 16 nov 2026): un botón abajo, como el de contacto, para descargar un PDF (plano maestro
    // o ayuda de ventas). Interfaz → Descargar PDF; sale en las 4 plantillas, en compu con texto y en celular con ícono.
    await paso("Botón para descargar un PDF (Laboratorio, nace Solo yo): se sube en Interfaz y sale junto al de contacto en todas las plantillas", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
      const n = await pagina(DUENO), u = await pagina("sin-pdf@prueba.mx");
      try {
        await nuevoTour(n, "Con PDF"); const id = await idTour(n);
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(1200); await pasarGuias(n);
        exige(await n.isVisible("#sk-pdf-grupo"), "el dueño no ve «Descargar PDF» en Interfaz");
        await n.check('#sk-pdf-grupo input[data-sk-k="pdf.mostrar"]'); await n.waitForTimeout(500);
        await n.setInputFiles("#sk-pdf-archivo", { name: "Plano maestro Encino.pdf", mimeType: "application/pdf", buffer: pdf }); await n.waitForTimeout(2500);
        exige(/Plano maestro Encino\.pdf/.test(await n.textContent("#sk-pdf-grupo .pdf-nombre").catch(() => "")), "no se ve el PDF subido en Interfaz");
        await n.fill('#sk-pdf-grupo input[data-sk-k="pdf.texto"]', "Descargar brochure"); await n.waitForTimeout(1500);
        exige(/Descargar brochure/.test(await n.textContent("a[data-pdf]").catch(() => "")), "la vista de Interfaz no muestra el botón del PDF");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "pdf-interfaz.png") });
        // En las 4 plantillas: el botón de contacto y el del PDF se ven, sin encimarse, en compu y en celular
        const d0 = (await api(n, "api/tours/" + id)).d;
        exige(d0.skin.pdf && /^archivos\/descarga-[a-z0-9]+\.pdf$/.test(d0.skin.pdf.archivo) && d0.skin.pdf.nombre === "Plano maestro Encino.pdf", "el proyecto no guardó el PDF: " + JSON.stringify(d0.skin.pdf));
        for (const pl of ["cine", "desarrollo", "dock", "brujula"]) {
          const d = (await api(n, "api/tours/" + id)).d;
          d.skin.plantilla = pl; d.skin.cta = { mostrar: true, texto: "Agendar visita", enlace: "https://wa.me/524770000000" };
          exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200 && (await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar con " + pl);
          for (const [disp, nom] of [[{ viewport: { width: 1366, height: 800 } }, "compu"], [Object.assign({}, devices["iPhone 13"]), "cel"]]) {
            const t = await pagina(null, Object.assign({ acceptDownloads: false }, disp));
            await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(3500);
            await t.click(".snd-no").catch(() => {}); await t.waitForTimeout(300);
            const r = await t.evaluate(() => {
              const vis = (e) => { if (!e) return null; const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.display !== "none" && cs.visibility !== "hidden" && b.bottom <= innerHeight + 1 && b.right <= innerWidth + 1 ? b : null; };
              const p = [...document.querySelectorAll("a[data-pdf]")].map(vis).find(Boolean), c = [...document.querySelectorAll("a.sk-cta:not([data-pdf])")].map(vis).find(Boolean);
              const a = document.querySelector("a[data-pdf]"), t = a && a.querySelector(".t");
              return { pdf: !!p, cta: !!c, choca: !!(p && c && p.left < c.right && c.left < p.right && p.top < c.bottom && c.top < p.bottom), texto: t ? getComputedStyle(t).display !== "none" : false, href: a && a.href, dl: a && a.getAttribute("download") };
            });
            exige(r.pdf && r.cta && !r.choca, pl + " en " + nom + ": el botón del PDF no se ve o se encima con el de contacto: " + JSON.stringify(r));
            if (nom === "compu") exige(r.texto, pl + " en compu: el botón no trae su texto");
            if (pl === "cine") {
              const f = await t.request.get(r.href);
              exige(f.status() === 200 && /application\/pdf/.test(f.headers()["content-type"] || "") && (await f.body()).slice(0, 5).toString() === "%PDF-" && r.dl === "Plano maestro Encino.pdf", "el PDF no se descarga del tour publicado: " + f.status() + " " + r.dl);
            }
            if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "pdf-" + pl + "-" + nom + ".png") });
            exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
            await t.context().close();
          }
        }
        // El .zip para otro hosting lleva el PDF
        const z = await api(n, "api/tours/" + id + "/descargar");
        exige(z.s === 200 && (z.d.archivos || []).some((a) => a.ruta === d0.skin.pdf.archivo), "el .zip no lleva el PDF");
        // Una cuenta sin la función no lo ve en Interfaz, y aunque su proyecto lo traiga, su tour publicado no lo muestra
        await nuevoTour(u, "Sin PDF"); const idU = await idTour(u);
        await u.click('#nav button:has-text("Interfaz")'); await u.waitForTimeout(1000);
        exige(!(await u.$("#sk-pdf-grupo")), "una cuenta sin la función ya ve «Descargar PDF» (debe nacer Solo yo)");
        const du = (await api(u, "api/tours/" + idU)).d; du.skin.pdf = { mostrar: true, texto: "Descargar", archivo: "archivos/descarga-x1.pdf", nombre: "x.pdf" };
        exige((await api(u, "api/tours/" + idU, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + idU + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar el tour sin la función");
        const tu = await pagina(null); await tu.goto(TOURS + "/" + idU + "/"); await tu.waitForTimeout(3000);
        exige(!(await tu.$("a[data-pdf]")), "un tour sin la función muestra el botón del PDF");
        await tu.context().close();
        exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      } finally {
        await u.context().close(); await n.context().close();
      }
    });
    // Transiciones inmersivas (Amar, 16 nov 2026: «se ve como que se dobla la página… que todo el tour se precargue desde antes»).
    // En celular ya no se agranda una foto plana encima de la esfera nueva: las dos esferas se funden en vivo. Y antes de
    // abrir se precarga el nivel ligero de todas las esferas, con una foto de portada y el avance.
    await paso("Transiciones inmersivas (Laboratorio, nace Solo yo): precarga todas las esferas con foto y en celular cambia de esfera en vivo, sin la foto plana", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO), u = await pagina("sin-trans@prueba.mx");
      const armar = async (p, nombre) => {
        await nuevoTour(p, nombre); const id = await idTour(p); await otraEsfera(p, "Cocina", "#cba", "#987"); await otraEsfera(p, "Recamara", "#bcd", "#876"); await p.waitForTimeout(1200);
        const d = (await api(p, "api/tours/" + id)).d, [a, b, c] = d.escenas.map((e) => e.id);
        const hs = (i, dest, yaw) => ({ id: i, tipo: "hotspot", nombre: "", visible: true, yaw, pitch: 0.15, destino: dest, accion: "panorama", llegada: "frente" });
        d.proyecto.escenaInicial = a; d.escenas[0].vista = { yaw: 0, pitch: 0, fov: 1.4 };
        d.capas[a] = [hs("h1", b, 0.05), hs("h2", c, 1.6)]; d.capas[b] = [hs("h3", a, 3.1)]; d.capas[c] = [hs("h4", a, -1.5)];
        exige((await api(p, "api/tours/" + id, J("PUT", d))).s === 200 && (await api(p, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar " + nombre);
        return { id, esferas: [a, b, c] };
      };
      const abrir = async (t) => {
        const c = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false }));
        if (process.env.DEPURAR) { await c.addInitScript(() => { window.__DEPURAR = true; }); c.on("console", (m) => console.log("      [consola] " + m.text().slice(0, 400))); }
        await c.addInitScript(() => { window.__transLog = []; window.__foto = false; window.__cortinas = 0; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((x) => { if (!x.classList) return; if (x.classList.contains("pf-img") || (x.querySelector && x.querySelector(".pf-img"))) window.__foto = true; if (x.classList.contains("cortina-esfera")) window.__cortinas++; }))).observe(document, { childList: true, subtree: true }); });
        const pedidas = new Set(); let abierto = false; c.on("request", (r) => { if (process.env.DEPURAR && /escenas\//.test(r.url())) console.log("      " + (abierto ? "después " : "antes ") + r.url().split("/escenas/")[1]); const m = r.url().match(/escenas\/([^/]+)\/1\//); if (m && !abierto) pedidas.add(m[1]); });
        await c.goto(TOURS + "/" + t.id + "/"); await c.waitForSelector("#pv-stage canvas", { timeout: 30000 }); abierto = true; await c.waitForTimeout(2500);
        return { c, pedidas };
      };
      try {
        const tn = await armar(n, "Casa inmersiva"), tu = await armar(u, "Casa como antes");
        exige((await (await fetch(TOURS + "/" + tn.id + "/proyecto.json")).json()).proyecto.transiciones === true, "el tour del dueño no se publicó con las transiciones nuevas");
        exige((await (await fetch(TOURS + "/" + tu.id + "/proyecto.json")).json()).proyecto.transiciones === false, "una cuenta sin la función publicó con las transiciones nuevas");
        let { c, pedidas } = await abrir(tn);
        exige(await c.evaluate(() => window.__foto), "al abrir no salió la pantalla de precarga con foto");
        exige(tn.esferas.every((e) => pedidas.has(e)), "antes de abrir no se precargaron las 3 esferas (solo " + pedidas.size + ")");
        exige(!(await c.$(".precarga-foto")), "la pantalla de precarga no se quitó al abrir");
        await c.evaluate(() => document.querySelector('#pv-stage button.hs-boton[aria-label="Ir a Cocina"]').click()); await c.waitForTimeout(3000);
        exige(/Cocina/.test(await c.textContent("#pv-ui")), "el punto no llevó a la otra esfera");
        exige((await c.evaluate(() => window.__cortinas)) === 0, "en celular sigue usando la foto plana que se ve como página doblada");
        // El movimiento, como en el video de referencia de Amar (18 nov 2026): uno solo, de menos de 1 s; la esfera de salida
        // se acerca acelerando hacia el punto, el fundido es corto y la nueva entra más abierta y llega frenando a su vista.
        const medir = async (pg) => { const L = await pg.evaluate(() => window.__transLog.splice(0)), sale = L.filter((x) => x[1] === "sale"), llega = L.filter((x) => x[1] === "llega"); return { L, sale, llega, dur: L.length ? L[L.length - 1][0] : 0 }; };
        let m = await medir(c);
        if (process.env.DEPURA) console.log("    " + m.L.map((x) => x[0] + x[1][0] + (x[2] ? x[2].toFixed(2) : ":" + x[1])).join(" "));
        // (3 cuadros bastan: con la máquina de pruebas cargada, la llegada de 0.47 s a veces alcanza a pintar solo 3)
        exige(m.sale.length >= 3 && m.llega.length >= 3, "la transición no se movió en vivo (cuadros: " + m.sale.length + " de salida, " + m.llega.length + " de llegada)");
        exige(m.dur > 550 && m.dur < 1150, "la transición debe ser un solo movimiento de unos 0.8 s y tardó " + m.dur + " ms");
        const tanM = (f) => Math.tan(f / 2), f0 = m.sale[0][2], fFin = m.sale[m.sale.length - 1][2], aMedio = m.sale.filter((x) => x[0] <= m.sale[m.sale.length - 1][0] / 2).pop();
        exige(tanM(f0) / tanM(fFin) > 1.35, "la esfera de salida casi no se acerca (" + (tanM(f0) / tanM(fFin)).toFixed(2) + "×)");
        exige(aMedio && tanM(f0) / tanM(aMedio[2]) < Math.sqrt(tanM(f0) / tanM(fFin)), "la esfera de salida no acelera (a la mitad ya iba en " + (aMedio ? (tanM(f0) / tanM(aMedio[2])).toFixed(2) : "?") + "×)");
        const n0 = m.llega[0][2], nFin = m.llega[m.llega.length - 1][2], nMedio = m.llega[Math.floor(m.llega.length / 2)][2];
        exige(tanM(nFin) / tanM(n0) < 0.82 && Math.abs(nFin - 1.4) > -1, "la esfera nueva no entra más abierta para llegar acercándose (" + (tanM(nFin) / tanM(n0)).toFixed(2) + "×)");
        exige(tanM(nFin) / tanM(nMedio) > 0.9, "la esfera nueva no llega frenando (a la mitad iba en " + (tanM(nFin) / tanM(nMedio)).toFixed(2) + "×)");
        exige(m.llega[0][0] >= 250 && m.llega[0][0] <= 520, "el fundido no empieza a media transición (" + m.llega[0][0] + " ms)");
        console.log("    transición: " + m.dur + " ms · salida " + (tanM(f0) / tanM(fFin)).toFixed(2) + "× en " + m.sale.length + " cuadros · llegada desde " + (tanM(nFin) / tanM(n0)).toFixed(2) + "× · fundido a los " + m.llega[0][0] + " ms");
        await c.context().close();
        // Sin ajustes en Interfaz (Amar, 18 nov 2026: «no se necesita que se modifique en la interfaz, solo emular algo similar»)
        await n.goto(ESTUDIO + "/#t=" + tn.id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n);
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(2000); await pasarGuias(n);
        exige(!(await n.$("#sk-trans-grupo")) && !/Transición entre esferas/.test(await n.textContent("#sk-panel")), "la transición no debe tener ajustes en Interfaz");
        ({ c, pedidas } = await abrir(tu));
        exige(!(await c.evaluate(() => window.__foto)), "una cuenta sin la función ya ve la pantalla de precarga con foto");
        await c.evaluate(() => document.querySelector('#pv-stage button.hs-boton[aria-label="Ir a Cocina"]').click()); await c.waitForTimeout(3000);
        exige(/Cocina/.test(await c.textContent("#pv-ui")) && (await c.evaluate(() => window.__cortinas)) >= 1, "sin la función, el celular debe cambiar de esfera como antes");
        await c.context().close();
      } finally {
        await u.context().close(); await n.context().close();
      }
    });
    // Landing del desarrollo (Amar, 15 nov 2026: «una landing para móvil como la del anuncio, con la marca de cada proyecto»).
    // Publicar → Landing arma una página de venta con lo que ya tiene el tour y se publica en /<tour>/landing.
    // Amar, 15 nov 2026: «no me gustó lo de los cuadritos… mejor que se vea un master plan». El tablero de cuadros se quitó:
    // ahora va la imagen del plano maestro (se amplía con los dedos) y el lote se elige con Manzana y Lote.
    await paso("Landing del desarrollo (Laboratorio, nace Solo yo): marca, plano maestro, lotes con precio y calculadora, WhatsApp con el lote y publicada en /landing", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO), u = await pagina("sin-landing@prueba.mx");
      try {
        await nuevoTour(n, "Laguna Landing"); const id = await idTour(n);
        // lotes con precio (como los deja la ficha técnica) y dos puntos de interés
        await n.waitForTimeout(1500);
        const d = (await api(n, "api/tours/" + id)).d, e0 = d.escenas[0].id;
        const suelo = (x, z) => [+Math.atan2(x, z).toFixed(5), +Math.asin(1 / Math.hypot(x, 1, z)).toFixed(5)];
        const estados = ["disponible", "vendido", "disponible", "apartado", "disponible", "disponible"];
        d.capas[e0] = estados.map((es, i) => { const x0 = -0.8 + i * 0.27; return { id: "ll" + i, tipo: "poligono", nombre: "Lote " + (i + 1), visible: true, puntos: [[x0, 1.2], [x0 + 0.25, 1.2], [x0 + 0.25, 1.7], [x0, 1.7]].map(([x, z]) => suelo(x, z)),
          relleno: { color: "#22B573", opacidad: 0.35 }, trazo: { color: "#FFFFFF", grosor: 1.5, opacidad: 1 }, lote: { numero: String(i + 1), manzana: i < 3 ? "A" : "B", estado: es, area: "200", precio: String(1000000 + i * 100000), lados: ["10", "20", "10", "20"] } }; })
          .concat([{ id: "pz", tipo: "interes", nombre: "Plaza", visible: true, yaw: 0.4, pitch: 0.05, pi: { dato: "6 min", nombre: "Plaza comercial", detalle: "" } }, { id: "pa", tipo: "interes", nombre: "Aeropuerto", visible: true, yaw: 1, pitch: 0.05, pi: { dato: "20 min", nombre: "Aeropuerto", detalle: "" } }]);
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se guardaron los lotes");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n);
        await n.click('#nav button:has-text("Publicar")'); await n.waitForTimeout(500);
        exige(await n.isVisible('#subtabs button:has-text("Landing")'), "el dueño no ve Publicar → Landing");
        await n.click('#subtabs button:has-text("Landing")'); await n.waitForTimeout(2000);
        const hayGuia = await n.waitForSelector('.guia-tarjeta:has-text("landing")', { timeout: 6000 }).then(() => true).catch(() => false);
        if (!hayGuia && process.env.CAPTURAS) { await n.screenshot({ path: path.join(process.env.CAPTURAS, "landing-sin-guia.png") }); console.log("    guías:", await n.evaluate(() => [document.querySelector(".guia-tarjeta") && document.querySelector(".guia-tarjeta").textContent.slice(0, 80), !!document.querySelector("dialog[open]") && document.querySelector("dialog[open]").id])); }
        exige(hayGuia, "la primera vez no salió el tutorial de la landing");
        await pasarGuias(n);
        exige(await n.isVisible('[data-ld-plantilla="lotes"][aria-pressed="true"]'), "un tour con lotes debe arrancar con la plantilla de lotes");
        await n.check('[data-ld-si="activa"]'); await n.waitForTimeout(400);
        await n.fill('[data-ld-hex="marca.primario"]', "#400911"); await n.fill('[data-ld-hex="marca.acento"]', "#D8B064");
        await n.fill('[data-ld="portada.titulo"]', "Tu lote junto a la laguna");
        exige(await n.isVisible("#ld-sin-wa"), "sin WhatsApp debe avisar que no salen los botones");
        await n.fill('[data-ld="contacto.whatsapp"]', "4771234567"); await n.click('[data-ld="contacto.telefono"]'); await n.fill('[data-ld="contacto.telefono"]', "477 123 4567");
        exige((await n.inputValue('[data-ld="contacto.whatsapp"]')) === "4771234567" && !(await n.isVisible("#ld-sin-wa")), "el WhatsApp no se quedó escrito o sigue el aviso");
        // la vista previa se arma con el borrador
        await n.waitForTimeout(1200);
        const fr = n.frameLocator("#ld-iframe");
        exige((await fr.locator("h1").textContent({ timeout: 8000 }).catch(() => "")) === "Tu lote junto a la laguna", "la vista previa no muestra el título nuevo");
        exige((await fr.locator("#sel-lote option").count()) === 3 && (await fr.locator("#sel-mz option").count()) === 2, "la vista previa no trae las 2 manzanas con sus lotes para elegir");
        exige((await fr.locator(".lt, .tablero").count()) === 0, "la landing sigue con el tablero de cuadritos");
        // El WhatsApp con el país (reporte de Javier, Colombia): antes todo número salía con +52 de México
        const waPrevia = () => fr.locator(".fija .btn-wa").getAttribute("href", { timeout: 5000 }).catch(() => "");
        exige((await n.$eval("[data-ld-pais]", (s) => s.value)) === "52" && /wa\.me\/524771234567\?/.test(await waPrevia()), "el WhatsApp de México no arranca con +52: " + (await waPrevia()));
        await n.selectOption("[data-ld-pais]", "57"); await n.waitForTimeout(600); await n.fill('[data-ld="contacto.whatsapp"]', "310 341 4259"); await n.waitForTimeout(1500);
        exige(/wa\.me\/573103414259\?/.test(await waPrevia()), "con Colombia el WhatsApp no sale con +57: " + (await waPrevia()));
        await n.selectOption("[data-ld-pais]", "504"); await n.waitForTimeout(600); await n.fill('[data-ld="contacto.whatsapp"]', "9876 5432"); await n.waitForTimeout(1500);
        exige(/wa\.me\/50498765432\?/.test(await waPrevia()) && !(await n.isVisible("#ld-sin-wa")), "un número de Honduras (8 dígitos) no sale con +504 o pide WhatsApp: " + (await waPrevia()));
        await n.selectOption("[data-ld-pais]", "0"); await n.waitForTimeout(600); await n.fill('[data-ld="contacto.whatsapp"]', "+57 310 341 4259"); await n.waitForTimeout(1500);
        exige(/wa\.me\/573103414259\?/.test(await waPrevia()), "con «Otro país» el número no sale como se escribió: " + (await waPrevia()));
        await n.selectOption("[data-ld-pais]", "52"); await n.waitForTimeout(600); await n.fill('[data-ld="contacto.whatsapp"]', "4771234567"); await n.waitForTimeout(1500);
        exige(/wa\.me\/524771234567\?/.test(await waPrevia()), "al regresar a México el WhatsApp no quedó con +52");
        // el plano maestro se sube desde su tarjeta
        const { PNG } = require(LIB.pngjs), pl = new PNG({ width: 1400, height: 1000 });
        for (let i = 0; i < pl.data.length; i += 4) { const x = (i / 4) % 1400, y = Math.floor(i / 4 / 1400), l = x % 140 < 6 || y % 100 < 6; pl.data[i] = l ? 34 : 241; pl.data[i + 1] = l ? 56 : 236; pl.data[i + 2] = l ? 44 : 226; pl.data[i + 3] = 255; }
        const plArch = path.join(os.tmpdir(), "plano-maestro-prueba.png"); fs.writeFileSync(plArch, PNG.sync.write(pl));
        const [elPl] = await Promise.all([n.waitForEvent("filechooser"), n.click('[data-ld-subir="plano"]')]); await elPl.setFiles(plArch);
        await n.waitForTimeout(2500);
        exige(await n.isVisible('[data-ld-quitar="plano"]'), "la tarjeta Plano maestro no se quedó con la imagen subida");
        exige(await fr.locator(".plano img").evaluate((im) => new Promise((ok) => (im.complete ? ok(im.naturalWidth) : (im.onload = () => ok(im.naturalWidth))))).catch(() => 0) > 1000, "la vista previa no muestra el plano maestro");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "landing-editor.png") });
        await n.click('[data-ld-accion="publicar"]'); await n.waitForTimeout(4500);
        exige(await n.isVisible(".ld-link code"), "después de publicar no sale el link de la landing");
        exige((await n.textContent(".ld-link code")).endsWith("/" + id + "/landing"), "el link de la landing no es /<tour>/landing");
        // publicada, en un iPhone
        const r = await fetch(TOURS + "/" + id + "/landing"), html = await r.text();
        exige(r.status === 200 && /<title>Laguna Landing<\/title>/.test(html), "el servidor no da la landing con el nombre del tour");
        const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })), c = await ctx.newPage(); const errs = []; c.on("pageerror", (e) => errs.push(e.message));
        await c.route(/fonts\.(googleapis|gstatic)\.com/, (x) => x.abort());
        await c.goto(TOURS + "/" + id + "/landing"); await c.waitForSelector("#sel-lote", { timeout: 15000 }); await c.waitForTimeout(800);
        exige((await c.$$eval(".resumen b", (l) => l.reduce((s, b) => s + +b.textContent, 0))) === 6, "el resumen del plano no cuenta los 6 lotes");
        exige((await c.textContent(".cifra b")) === "4", "la portada no cuenta solos los lotes disponibles");
        exige(/\$1\.4 M|\$1\.?0?\d* M/.test(await c.textContent(".cifras")), "la portada no trae el precio desde");
        exige((await c.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--marca").trim().toUpperCase())) === "#400911", "la landing no tomó el color principal de la marca");
        // el plano maestro publicado se abre a pantalla completa, se acerca y se cierra
        await c.evaluate(() => document.getElementById("lotes").scrollIntoView()); await c.waitForTimeout(600);
        exige(await c.evaluate(() => { const im = document.querySelector(".plano img"); return !!im && im.complete && im.naturalWidth > 1000; }), "la landing publicada no trae el plano maestro");
        await c.tap("#plano-abrir"); await c.waitForSelector(".ver-plano", { timeout: 4000 }); await c.waitForTimeout(400);
        const antes = await c.$eval(".ver-plano img", (im) => im.getBoundingClientRect().width);
        exige(antes > 300 && antes <= 392, "el plano a pantalla completa no cabe en el celular: " + antes);
        await c.tap('.ver-plano [data-z="1"]'); await c.waitForTimeout(200);
        exige((await c.$eval(".ver-plano img", (im) => im.getBoundingClientRect().width)) > antes * 1.4, "el botón + no acerca el plano");
        await c.tap('.ver-plano [data-z="x"]'); await c.waitForTimeout(200);
        exige(!(await c.$(".ver-plano")) && (await c.evaluate(() => document.body.style.overflow)) === "", "el plano no se cerró bien");
        // se elige Manzana B y su primer lote libre es el 5
        await c.selectOption("#sel-mz", "B"); await c.waitForTimeout(400);
        exige((await c.$eval("#sel-lote", (s) => s.value)) === "B|5" && /Lote 5/.test(await c.textContent(".ficha-cab h3")), "al elegir la Manzana B no salta a su primer lote disponible");
        exige((await c.$$eval("#sel-lote option", (l) => l.map((o) => o.textContent))).join() === "4 · Apartado,5 · Disponible,6 · Disponible", "la lista de lotes no dice el estado de cada uno");
        const wa = await c.getAttribute(".ficha .btn-wa", "href");
        exige(/wa\.me\/524771234567\?text=/.test(wa) && decodeURIComponent(wa).includes("Lote 5 de la Manzana B"), "«Apartar este lote» no abre WhatsApp con el lote escrito: " + wa);
        await c.click('.plan-pago [data-plan="0"]'); await c.waitForTimeout(300);
        exige(/Precio de contado/.test(await c.textContent(".resultado")) && /ahorras/.test(await c.textContent(".desglose")), "al elegir contado no sale el precio con su descuento");
        exige(decodeURIComponent(await c.getAttribute(".ficha .btn-wa", "href")).includes("de contado"), "el mensaje de WhatsApp no dice la forma de pago elegida");
        exige(/Plaza comercial/.test(await c.textContent("#ubicacion")), "la ubicación no trae los puntos de interés del tour");
        exige((await c.evaluate(() => document.documentElement.scrollWidth)) <= 390, "la landing se sale de la pantalla del celular");
        if (process.env.CAPTURAS) { await c.evaluate(() => scrollTo(0, 0)); await c.screenshot({ path: path.join(process.env.CAPTURAS, "landing-cel.png") }); }
        await c.evaluate(() => document.getElementById("recorrido").scrollIntoView()); await c.tap("#iniciar-360"); await c.waitForTimeout(2500);
        exige(await c.$('#visor iframe[src="./"]'), "«Iniciar recorrido» no cargó el tour dentro de la página");
        exige(!errs.length, "errores en la landing: " + errs.join(" | ").slice(0, 160));
        await ctx.close();
        // plantilla «Propiedad o casa»: una sola ficha con el precio de la casa y la misma calculadora (sin listas de lotes)
        await n.click('[data-ld-plantilla="propiedad"]'); await n.waitForTimeout(600);
        exige(await n.isVisible('[data-ld="pagos.precio"]'), "la plantilla Propiedad no pide el precio de la casa");
        await n.fill('[data-ld="pagos.precio"]', "4850000"); await n.fill('[data-ld="pagos.m2"]', "240"); await n.waitForTimeout(1500);
        exige((await fr.locator("#sel-lote").count()) === 0 && (await fr.locator(".ficha h3.h3-casa").textContent({ timeout: 6000 }).catch(() => "")) === "Laguna Landing", "la ficha de la casa no sale con su nombre (o sigue la lista de lotes)");
        exige(/\$4,850,000/.test(await fr.locator(".ficha .desglose").textContent().catch(() => "")) && /240 m²/.test(await fr.locator(".ficha .datos").textContent().catch(() => "")), "la ficha de la casa no trae su precio y sus m²");
        await fr.locator('.plan-pago [data-plan="2"]').click(); await n.waitForTimeout(300);
        exige(decodeURIComponent(await fr.locator(".ficha .btn-wa").getAttribute("href")).includes("me interesa Laguna Landing, a 24 mensualidades"), "el WhatsApp de la casa no dice la forma de pago");
        exige(/Me interesa/.test(await fr.locator(".ficha .btn-wa").textContent()), "el botón de la casa no dice «Me interesa»");
        // la moneda es la del tour (reporte de Jesús, Perú: salía «$» aunque su tour estaba en soles)
        const monedaLd = async (m) => {
          await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Fichas técnicas")'); await n.waitForTimeout(1200); await pasarGuias(n);
          await n.selectOption("#lx-moneda", m); await n.waitForTimeout(500);
          await n.click('#nav button:has-text("Publicar")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Landing")'); await n.waitForTimeout(2200);
          return fr.locator(".ficha .desglose").textContent().catch(() => "");
        };
        exige(/S\/ 4,850,000/.test(await monedaLd("PEN")), "con el tour en soles la landing no sale en soles (S/)");
        exige(/US\$4,850,000/.test(await monedaLd("USD")), "con el tour en dólares la landing no lo distingue (US$)");
        exige(/L 4,850,000/.test(await monedaLd("HNL")), "con el tour en lempiras (Honduras) la landing no sale con L"); // pedido de Amar, 27 nov 2026
        // «agrega todas las monedas existentes» (27 nov 2026): están todas las del mundo; la que no tiene símbolo sale con su clave
        exige((await n.$$eval("#lx-moneda option", (l) => l.length)) >= 150, "no están todas las monedas del mundo en «Moneda de los precios»");
        exige(/R\$4,850,000/.test(await monedaLd("BRL")), "con el tour en reales (Brasil) la landing no sale con R$");
        exige(/AED 4,850,000/.test(await monedaLd("AED")), "con una moneda sin símbolo (AED) la landing no sale con su clave");
        exige(/(^|[^S\/A-Z])\$4,850,000/.test(await monedaLd("MXN")), "al regresar a pesos la landing no sale con $");
        // una cuenta sin la función no ve la pestaña ni puede publicar landing aunque la meta a mano
        await nuevoTour(u, "Sin landing"); const iu = await idTour(u);
        await u.click('#nav button:has-text("Publicar")'); await u.waitForTimeout(500);
        exige(!(await u.isVisible('#subtabs button:has-text("Landing")')), "una cuenta normal ya ve la pestaña Landing (debe nacer Solo yo)");
        const du = (await api(u, "api/tours/" + iu)).d; du.proyecto.landing = { activa: true };
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar el tour de la cuenta normal");
        exige((await fetch(TOURS + "/" + iu + "/landing")).status === 404, "una cuenta sin la función publicó landing");
      } finally {
        await u.context().close(); await n.context().close();
      }
    });
    // Ubicación en satélite (Amar, 18 nov 2026): «que el usuario suba un KMZ y Mozari lo muestre sobre un mapa satelital,
    // para ver dónde está el desarrollo y moverse por él». Los KMZ llegan mal (solo el contorno, lotes sin nombre, líneas
    // abiertas): Mozari revisa el archivo y lo dice en palabras simples, y nada de eso lo rompe. Los números de lote
    // salen solo al acercar, el contorno late al mover el mapa y, si no coincide con el satélite, se amarra con 2 puntos.
    await paso("Ubicación en satélite (Laboratorio, nace Solo yo): revisa el KMZ, lo pinta sobre el satélite, números solo al acercar, pulso, amarre con 2 puntos, 5,000 lotes y publicada en /mapa", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      // ---- archivos de prueba, como los de Google Earth: un desarrollo en León, en metros desde su esquina ----
      const LON0 = -101.7, LAT0 = 21.15, KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KY = 110574;
      const ll = (x, y) => (LON0 + x / KX).toFixed(7) + "," + (LAT0 + y / KY).toFixed(7) + ",0";
      const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]].map(([a, b]) => ll(a, b)).join(" ");
      const poli = (nombre, c) => "<Placemark>" + (nombre ? "<name>" + nombre + "</name>" : "") + "<Polygon><outerBoundaryIs><LinearRing><coordinates>" + c + "</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>";
      const linea = (nombre, c) => "<Placemark><name>" + nombre + "</name><LineString><coordinates>" + c + "</coordinates></LineString></Placemark>";
      const kml = (cuerpo) => '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Desarrollo de prueba</name>' + cuerpo + "</Document></kml>";
      // manzanas de 2 filas de lotes de 10 × 20 m, con calles de 12 m
      const manzana = (m, x0, y0, porFila, nombre) => { let h = ""; for (let i = 0; i < porFila * 2; i++) h += poli(nombre(m, i + 1), rect(x0 + (i % porFila) * 10, y0 + Math.floor(i / porFila) * 20, 10, 20)); return h; };
      const completo = kml(poli("Contorno", rect(-15, -15, 250, 100)) +
        "<Folder><name>Lotes</name>" + [59, 60, 61].map((m, k) => manzana(m, k * 76, 0, 6, (mz, l) => "MZ-" + mz + "-" + l)).join("") + "</Folder>" +
        "<Folder><name>Vialidades</name>" + poli("Calle 1", rect(-15, 44, 250, 12)) + "</Folder>" + poli("Área verde", rect(200, 60, 30, 20)) +
        linea("Eje", ll(0, -5) + " " + ll(100, -5)) + linea("Cota", ll(0, -8) + " " + ll(40, -8) + " " + ll(40, -12)) + "<Placemark><name>Acceso</name><Point><coordinates>" + ll(-10, 50) + "</coordinates></Point></Placemark>");
      const soloContorno = kml(poli("Poligonal", rect(0, 0, 300, 200)));
      const sinNombre = kml(manzana(1, 0, 0, 10, () => ""));
      // como sale de AutoCAD: cada lote es una línea que regresa a su inicio (no un polígono), y viene en KML suelto
      const deCad = kml("<Folder><name>Manzana 7</name>" + [1, 2, 3, 4].map((l) => linea("Lote " + l, rect((l - 1) * 10, 0, 10, 20))).join("") + "</Folder>" + linea("Suelta", ll(0, 30) + " " + ll(50, 30)));
      // un archivo «raro» pero válido: coordenadas con espacios, la orilla de la manzana con sus lotes adentro, un lote repetido,
      // un área verde que solo se sabe por su carpeta y una amenidad en dos partes (MultiGeometry)
      const conEspacios = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]].map(([a, b]) => ll(a, b).replace(/,/g, ", ")).join("\n          ");
      const anillo = (c) => "<Polygon><outerBoundaryIs><LinearRing><coordinates>" + c + "</coordinates></LinearRing></outerBoundaryIs></Polygon>";
      const raro = kml(poli("", rect(-10, -10, 120, 80)) + "<Folder><name>Manzana 5</name>" + poli("Manzana 5", rect(0, 0, 40, 20)) + [1, 2, 3, 4].map((l) => poli(String(l), conEspacios((l - 1) * 10, 0, 10, 20))).join("") + poli("1", rect(0, 0, 10, 20)) + "</Folder>" +
        "<Folder><name>Áreas verdes</name>" + poli("1", rect(60, 0, 20, 20)) + "</Folder><Placemark><name>Casa club</name><MultiGeometry>" + anillo(rect(0, 40, 15, 15)) + anillo(rect(20, 40, 15, 15)) + "</MultiGeometry></Placemark>");
      const enUTM = kml(poli("Lote 1", "236500.5,2340100.2,0 236510.5,2340100.2,0 236510.5,2340120.2,0 236500.5,2340120.2,0 236500.5,2340100.2,0"));
      const sinCoordenadas = kml("<Placemark><name>Nada</name></Placemark>");
      let grande = poli("Contorno", rect(-20, -20, 1260, 1100)); // 100 manzanas de 50 lotes = 5,000 lotes
      for (let m = 0; m < 100; m++) grande += "<Folder><name>Manzana " + (m + 1) + "</name>" + manzana(m + 1, (m % 5) * 250, Math.floor(m / 5) * 52, 25, (mz, l) => "Lote " + l) + "</Folder>";
      grande = kml(grande);
      const zlib = require("zlib"), crc32 = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
      const kmz = (texto) => { // KMZ = ZIP con doc.kml comprimido, como lo exporta Google Earth
        const datos = Buffer.from(texto, "utf8"), comp = zlib.deflateRawSync(datos), nombre = Buffer.from("doc.kml"), crc = crc32(datos);
        const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(8, 8); loc.writeUInt32LE(crc, 14); loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(datos.length, 22); loc.writeUInt16LE(nombre.length, 26);
        const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(datos.length, 24); cen.writeUInt16LE(nombre.length, 28); cen.writeUInt32LE(0, 42);
        const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 8); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(46 + nombre.length, 12); fin.writeUInt32LE(30 + nombre.length + comp.length, 16);
        return Buffer.concat([loc, nombre, comp, cen, nombre, fin]);
      };
      const n = await pagina(DUENO, { permissions: ["clipboard-read", "clipboard-write"] }), u = await pagina("sin-ubicacion@prueba.mx");
      // El satélite de prueba: mosaicos de un solo color servidos aquí mismo (no se toca al proveedor)
      const { PNG } = require(LIB.pngjs), mosaico = new PNG({ width: 64, height: 64 }); for (let i = 0; i < mosaico.data.length; i += 4) { mosaico.data[i] = 46; mosaico.data[i + 1] = 62; mosaico.data[i + 2] = 40; mosaico.data[i + 3] = 255; }
      const pngMosaico = PNG.sync.write(mosaico); let mosaicos = 0, satFalla = false;
      const satelite = (p) => p.route(/static-map-tiles-api\.arcgis\.com/, (r) => { if (satFalla) return r.fulfill({ status: 403, contentType: "application/json", body: '{"error":{"code":403}}' }); if (/\/tile\/\d+\/\d+\/\d+/.test(r.request().url())) { mosaicos++; return r.fulfill({ status: 200, contentType: "image/png", body: pngMosaico }); } return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ copyrightText: "Esri, Maxar (prueba)" }) }); });
      try {
        await satelite(n);
        await nuevoTour(n, "Lomas del Satélite"); const id = await idTour(n);
        await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(500);
        exige(await n.isVisible('#subtabs button:has-text("Ubicación")'), "el dueño no ve Media → Ubicación");
        await n.click('#subtabs button:has-text("Ubicación")'); await n.waitForTimeout(1500);
        exige(await n.waitForSelector('.guia-tarjeta:has-text("satélite")', { timeout: 6000 }).then(() => true).catch(() => false), "la primera vez no salió el tutorial de Ubicación");
        await pasarGuias(n);
        exige(await n.isVisible("#ub-soltar") && /KMZ/.test(await n.textContent("#ub-subir h3")), "sin archivo no sale la tarjeta para subir el KMZ");
        exige(await n.isVisible("#ub-sin-sat"), "sin la llave del mapa debe avisar que el satélite aún no está conectado");
        // 1) La guía «Cómo debe venir tu KMZ», con el botón para copiarle las instrucciones al ingeniero
        await n.click('#ub-form [data-ub="guia"]'); await n.waitForTimeout(400);
        exige(await n.isVisible("#dlg-ub[open]") && (await n.locator("#dlg-ub .ub-pide li").count()) === 5, "la guía del KMZ no abre con sus 5 puntos");
        const guia = await n.textContent("#dlg-ub");
        exige(/Cómo debe venir tu KMZ/.test(guia) && /contorno/i.test(guia) && /polígono cerrado/.test(guia) && /MZ-59-13/.test(guia) && /Mz 59 Lote 13/.test(guia) && /áreas verdes/.test(guia) && /WGS84/.test(guia) && /Google Earth/.test(guia), "la guía no pide lo que debe (contorno, lotes cerrados, nombre, capas, WGS84): " + guia.slice(0, 200));
        await n.click('#dlg-ub [data-ubg="copiar"]'); await n.waitForTimeout(400);
        const copiado = await n.evaluate(() => navigator.clipboard.readText());
        exige(/Lomas del Satélite/.test(copiado) && /1\. El contorno del terreno/.test(copiado) && /MZ-59-13/.test(copiado) && /5\. Coordenadas reales \(WGS84\)/.test(copiado), "«Copiar instrucciones para mi ingeniero» no dejó las instrucciones en el portapapeles: " + copiado.slice(0, 160));
        exige(/copiadas/.test(await n.textContent('#dlg-ub [data-ubg="copiar"]')) && /^https:\/\/wa\.me\/\?text=/.test(await n.getAttribute('#dlg-ub [data-ubg="wa"]', "href")), "la guía no confirma la copia o no trae el botón de WhatsApp");
        await n.click('#dlg-ub [data-ubg="cerrar"]'); await n.waitForTimeout(300);
        exige(!(await n.isVisible("#dlg-ub[open]")), "la guía no se cierra");
        // 2) Archivos malos: mensaje claro, sin errores raros y sin guardar nada
        const subir = async (nombre, buffer, espera) => { await n.setInputFiles("#ub-archivo", { name: nombre, mimeType: "application/octet-stream", buffer }); await n.waitForTimeout(espera || 1500); };
        const error = () => n.textContent("#ub-error", { timeout: 4000 }).catch(() => "");
        await subir("vacio.kmz", Buffer.alloc(0));
        exige(/vacío/.test(await error()), "un archivo vacío no da un mensaje claro: " + (await error()));
        await subir("danado.kmz", Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.alloc(300, 7)]));
        exige(/dañado|No se pudo leer/.test(await error()), "un KMZ dañado no da un mensaje claro: " + (await error()));
        await subir("cortado.kmz", kmz(completo).subarray(0, 400));
        exige(/dañado|No se pudo leer/.test(await error()), "un KMZ cortado no da un mensaje claro: " + (await error()));
        await subir("foto.kmz", pngMosaico);
        exige(/no es un KMZ ni un KML/.test(await error()), "un archivo que no es KMZ no da un mensaje claro: " + (await error()));
        await subir("roto.kml", Buffer.from("<kml><Document><Placemark><name>a</name>"));
        exige(/dañado o incompleto/.test(await error()), "un KML incompleto no da un mensaje claro: " + (await error()));
        await subir("nada.kml", Buffer.from(sinCoordenadas));
        exige(/no trae coordenadas/.test(await error()), "un archivo sin coordenadas no da un mensaje claro: " + (await error()));
        await subir("utm.kml", Buffer.from(enUTM));
        exige(/WGS84/.test(await error()) && /UTM/.test(await error()), "un archivo en UTM no explica que faltan las coordenadas de Google Earth: " + (await error()));
        await subir("lineas.kml", Buffer.from(kml(linea("Eje", ll(0, 0) + " " + ll(50, 0)))));
        exige(/líneas sueltas/.test(await error()), "un archivo de puras líneas abiertas no lo explica: " + (await error()));
        exige(!(await api(n, "api/tours/" + id)).d.proyecto.ubicacion && await n.isVisible("#ub-soltar"), "un archivo malo dejó algo guardado");
        exige(!n.errs.length, "un archivo malo tronó la página: " + n.errs.join(" | ").slice(0, 200));
        // 3) Solo el contorno: se muestra y avisa que faltan los lotes
        const fr = n.frameLocator("#ub-iframe"), marco = () => n.frames().find((f) => /\/mapa(#|$)/.test(f.url()));
        const estado = () => marco().evaluate(() => window.__mapa.estado());
        const revision = () => n.$$eval("#ub-revision .ub-rev li", (l) => l.map((x) => x.dataset.e + ":" + x.querySelector("b").textContent));
        await subir("contorno.kmz", kmz(soloContorno), 2500);
        let rev = await revision();
        exige(rev.includes("ok:Ubicación encontrada") && rev.includes("ok:Contorno del terreno") && rev.includes("falta:No trae lotes (solo el contorno)") && rev.length === 3, "la revisión de un KMZ con solo el contorno no dice lo que trae y lo que falta: " + rev.join(" · "));
        exige(/6 hectáreas/.test(await n.textContent("#ub-revision")) && /21\.15\d+, -101\.69\d+/.test(await n.textContent("#ub-revision")), "la revisión no da la superficie del contorno o dónde está: " + (await n.textContent("#ub-revision")).slice(0, 200));
        await n.waitForFunction(() => { const f = document.getElementById("ub-iframe"); try { return f.contentWindow.__mapa.estado().caja; } catch (e) { return false; } }, null, { timeout: 15000 });
        let e = await estado();
        exige(e.lotes === 0 && Math.abs(e.caja[0] - LON0) < 1e-4 && Math.abs(e.caja[3] - (LAT0 + 200 / KY)) < 1e-4, "el contorno no quedó en su lugar en el mapa: " + JSON.stringify(e.caja));
        exige((await fr.locator("#cab-nombre").textContent()) === "Lomas del Satélite" && /google\.com\/maps\/dir\/\?api=1&destination=21\.15\d+,-101\.69\d+/.test(await fr.locator("#llegar").getAttribute("href")), "el mapa no trae el nombre del desarrollo o el botón «Cómo llegar»");
        // 4) Lotes sin nombre y sin contorno: se muestran igual y avisa
        await subir("sin-nombre.kmz", kmz(sinNombre), 2500); rev = await revision();
        exige(rev.includes("ojo:No trae el contorno del terreno") && rev.includes("ok:20 lotes") && rev.includes("ojo:Ningún lote trae nombre"), "la revisión de lotes sin nombre no avisa: " + rev.join(" · "));
        await n.waitForTimeout(800); e = await estado();
        exige(e.lotes === 20 && e.rotulosLotes === 0, "los lotes sin nombre no se muestran en el mapa (o salen con número): " + JSON.stringify(e));
        // 5) KML suelto, hecho en AutoCAD: líneas cerradas que sí son lotes y una línea abierta que se ignora
        await subir("de-cad.kml", Buffer.from(deCad), 2500); rev = await revision();
        exige(rev.includes("ok:4 lotes") && rev.includes("ok:Todos los lotes traen nombre") && rev.includes("ojo:Se ignoró 1 línea suelta o polígono abierto"), "un KML con líneas cerradas no se leyó como lotes: " + rev.join(" · "));
        exige(/en 1 manzana/.test(await n.textContent("#ub-revision")), "la manzana de la carpeta («Manzana 7») no se leyó");
        await subir("raro.kml", Buffer.from(raro), 2500); rev = await revision();
        exige(rev.join("|") === "ok:Ubicación encontrada|ok:Contorno del terreno|ok:4 lotes|ok:Todos los lotes traen nombre|ok:Trae 1 área verde y 2 amenidades|ojo:Se ignoró 1 polígono repetido", "un archivo con la orilla de la manzana, un lote repetido y capas no se leyó bien: " + rev.join(" | "));
        await n.waitForTimeout(1200);
        const dRaro = (await api(n, "t/" + id + "/" + (await api(n, "api/tours/" + id)).d.proyecto.ubicacion.archivo)).d;
        exige(dRaro.otras.filter((o) => o.t === "manzana").length === 1 && dRaro.lotes.every((l) => l.mz === "5") && dRaro.lotes.map((l) => l.n).sort().join("") === "1234", "la orilla de la manzana se contó como lote o los lotes no traen su manzana: " + JSON.stringify(dRaro.lotes.map((l) => [l.mz, l.n])));
        // 6) El archivo completo: contorno, 36 lotes con «MZ-59-13», una calle y un área verde en sus capas, 2 líneas y un punto
        await subir("lomas.kmz", kmz(completo), 2500); rev = await revision();
        exige(rev.join("|") === "ok:Ubicación encontrada|ok:Contorno del terreno|ok:36 lotes|ok:Todos los lotes traen nombre|ok:Trae 1 calle y 1 área verde|ojo:Se ignoraron 2 líneas sueltas o polígonos abiertos", "la revisión del KMZ completo no coincide: " + rev.join(" | "));
        exige(/en 3 manzanas/.test(await n.textContent("#ub-revision")) && /lomas\.kmz/.test(await n.textContent("#ub-revision")), "la revisión no cuenta las 3 manzanas o no dice el archivo");
        await n.waitForTimeout(1200);
        const guardado = (await api(n, "api/tours/" + id)).d.proyecto.ubicacion;
        exige(guardado && /^archivos\/ubicacion-[a-z0-9]+\.json$/.test(guardado.archivo) && guardado.resumen.lotes === 36 && guardado.activa === true, "la ubicación no se guardó en el proyecto: " + JSON.stringify(guardado).slice(0, 200));
        const datos = (await api(n, "t/" + id + "/" + guardado.archivo)).d;
        exige(datos.lotes.length === 36 && datos.contorno.length === 1 && datos.lotes.some((l) => l.n === "12" && l.mz === "59") && datos.lotes.some((l) => l.n === "7" && l.mz === "61") && datos.otras.filter((o) => o.t === "calle").length === 1 && datos.otras.filter((o) => o.t === "verde").length === 1, "el plano guardado no trae los lotes con su manzana y número, la calle y el área verde");
        // el mapa: números de lote de cerca; al alejar se cambian por las manzanas y luego nada
        e = await estado();
        exige(e.lotes === 36 && e.zoom >= e.zLote && e.rotulosLotes >= 30, "de cerca no salen los números de lote: " + JSON.stringify(e));
        await marco().evaluate((z) => window.__mapa.map.jumpTo({ zoom: z }), (e.zLote + e.zMz) / 2); await n.waitForTimeout(900); let e2 = await estado();
        exige(e2.rotulosLotes === 0 && e2.rotulosMz === 3, "al alejar deben irse los números de lote y quedar las 3 manzanas: " + JSON.stringify(e2));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "ubicacion-manzanas.png") });
        await marco().evaluate((z) => window.__mapa.map.jumpTo({ zoom: z }), e.zMz - 1.5); await n.waitForTimeout(900); e2 = await estado();
        exige(e2.rotulosLotes === 0 && e2.rotulosMz === 0, "de lejos no debe salir ningún número: " + JSON.stringify(e2));
        // el pulso: al mover el mapa, el contorno late
        const caja = await n.locator("#ub-iframe").boundingBox(), cx = caja.x + caja.width / 2, cy = caja.y + caja.height / 2, antes = e2.pulsos;
        await n.mouse.move(cx, cy); await n.mouse.down(); await n.mouse.move(cx + 60, cy + 30, { steps: 6 }); await n.waitForTimeout(250); await n.mouse.up();
        await n.waitForFunction((k) => { try { return document.getElementById("ub-iframe").contentWindow.__mapa.estado().pulsos > k; } catch (x) { return false; } }, antes, { timeout: 4000 }).catch(() => {}); await n.waitForTimeout(250);
        const halo = await marco().evaluate(() => window.__mapa.map.getPaintProperty("contorno-halo", "line-opacity"));
        exige((await estado()).pulsos === antes + 1 && halo > 0.05, "al mover el mapa el contorno no late (pulsos " + (await estado()).pulsos + ", halo " + halo + ")");
        await n.waitForTimeout(1300);
        exige((await marco().evaluate(() => window.__mapa.map.getPaintProperty("contorno-halo", "line-opacity"))) < 0.02, "el pulso no se apaga solo");
        await fr.locator('[data-c="centrar"]').click(); await n.waitForTimeout(1300);
        exige(Math.abs((await estado()).zoom - e.zoom) < 0.05, "«Ver todo el terreno» no regresa al encuadre del desarrollo");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "ubicacion-editor.png") });
        // 7) La llave del mapa: la pega el dueño en su panel; con ella sale el satélite (aquí, mosaicos de prueba)
        exige(e.conSat === false && mosaicos === 0, "sin llave no debe pedirse el satélite");
        exige((await api(u, "api/admin/mapa", J("PUT", { esri: "llave-de-prueba-0123456789-abcdef" }))).s !== 200, "una cuenta normal pudo cambiar la llave del mapa");
        exige((await api(n, "api/admin/mapa", J("PUT", { esri: "corta" }))).s === 400, "una llave que no lo parece debe rechazarse");
        // la pega en su Panel de dueño → Laboratorio, en el renglón de «Ubicación en satélite»
        await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(900); await n.click("#ver-cuentas"); await n.waitForTimeout(900);
        await n.click('[data-dueno="laboratorio"]'); await n.waitForSelector('[data-lab="ubicacion"] [data-lab-llave]', { timeout: 8000 });
        exige((await n.getAttribute('[data-lab="ubicacion"] [data-lab-llave]', "type")) === "password" && /Pega aquí/.test(await n.getAttribute('[data-lab="ubicacion"] [data-lab-llave]', "placeholder")), "el panel no trae dónde pegar la llave del mapa (escondida)");
        await n.fill('[data-lab="ubicacion"] [data-lab-llave]', "llave-de-prueba-0123456789-abcdef"); await n.click('[data-lab="ubicacion"] [data-lab-llave-guardar]'); await n.waitForTimeout(1500);
        exige(/termina en cdef/.test(await n.getAttribute('[data-lab="ubicacion"] [data-lab-llave]', "placeholder")) && (await n.inputValue('[data-lab="ubicacion"] [data-lab-llave]')) === "", "el panel no confirma que la llave quedó guardada");
        await n.goto(ESTUDIO + "/#t=" + id);
        const lab = (await api(n, "api/admin/laboratorio")).d;
        exige(lab.mapa && lab.mapa.hay === true && /cdef$/.test(lab.mapa.fin) && !/llave-de-prueba/.test(JSON.stringify(lab)), "el panel no dice que la llave está guardada (o la enseña completa)");
        exige((await fetch(ESTUDIO + "/api/mapa")).status === 401 && !/llave-de-prueba/.test(await (await fetch(ESTUDIO + "/mapa")).text()) && (await api(u, "api/mapa")).d.sat === "", "el satélite se le da a quien no tiene sesión o no tiene la función");
        await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n);
        await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Ubicación")');
        await n.waitForFunction(() => { const f = document.getElementById("ub-iframe"); try { return f.contentWindow.__mapa.estado().lotes === 36; } catch (e) { return false; } }, null, { timeout: 15000 });
        await n.waitForTimeout(1800); e = await estado();
        exige(e.conSat === true && mosaicos > 0 && !(await n.isVisible("#ub-sin-sat")), "con la llave guardada no se pidió el satélite: " + JSON.stringify(e) + " · mosaicos " + mosaicos);
        exige(/Powered by Esri/.test(await fr.locator("#atrib").textContent()) && await fr.locator("#atrib").isVisible(), "el mapa no da el crédito del satélite (Powered by Esri)");
        await fr.locator('[data-c="sat"]').click(); await n.waitForTimeout(400);
        exige((await estado()).conSat === false && (await marco().evaluate(() => window.__mapa.map.getLayoutProperty("sat", "visibility"))) === "none", "el botón Satélite no lo apaga");
        await fr.locator('[data-c="sat"]').click(); await n.waitForTimeout(400);
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "ubicacion-satelite.png") });
        // 8) Amarrar al satélite con 2 puntos: una esquina del plano y dónde va; aquí el plano se recorre 20 m al este y 12 m al norte
        const aPantalla = async (lng, lat) => { const q = await marco().evaluate(([a, b]) => { const p = window.__mapa.map.project([a, b]); return [p.x, p.y]; }, [lng, lat]); const c = await n.locator("#ub-iframe").boundingBox(); return [c.x + q[0], c.y + q[1]]; };
        const esquina = (x, y) => [LON0 + x / KX, LAT0 + y / KY], caja0 = (await estado()).caja;
        await n.click('#ub-form [data-ub="amarrar"]'); await n.waitForTimeout(600);
        exige(await fr.locator("#am").isVisible() && /esquina de tu plano/.test(await fr.locator("#am-txt").textContent()), "«Amarrar al satélite» no abre sus pasos en el mapa");
        for (const [x, y, ya] of [[-15, -15, 0], [235, -15, 1]]) { // la segunda esquina ya se ve recorrida por el primer punto
          const a = await aPantalla(...esquina(x + ya * 20, y + ya * 12)), b = await aPantalla(...esquina(x + 20, y + 12));
          await n.mouse.click(a[0] + 3, a[1] - 2); await n.waitForTimeout(350);
          exige(/dónde va esa esquina/.test(await fr.locator("#am-txt").textContent()), "al tocar una esquina del plano no pide su lugar en el satélite");
          await n.mouse.click(b[0], b[1]); await n.waitForTimeout(500);
        }
        exige((await estado()).pares === 2 && /amarrado con 2 puntos/.test(await fr.locator("#am-txt").textContent()), "el amarre no tomó los 2 puntos");
        await fr.locator('[data-am="listo"]').click(); await n.waitForTimeout(1500);
        const caja1 = (await estado()).caja, dx = (caja1[0] - caja0[0]) * KX, dy = (caja1[1] - caja0[1]) * KY, ancho = ((caja1[2] - caja1[0]) / (caja0[2] - caja0[0]));
        exige(Math.abs(dx - 20) < 1.5 && Math.abs(dy - 12) < 1.5 && Math.abs(ancho - 1) < 0.02, "el plano no quedó amarrado donde se le dijo: se movió " + dx.toFixed(1) + " m y " + dy.toFixed(1) + " m (tamaño × " + ancho.toFixed(3) + ")");
        exige(/Amarrado con 2 puntos/.test(await n.textContent("#ub-amarrado")) && (await api(n, "api/tours/" + id)).d.proyecto.ubicacion.ajuste.pares.length === 2, "el amarre no se guardó en el proyecto");
        // 9) Publicada: /<tour>/mapa, en un iPhone
        exige((await n.textContent("#ub-link")).endsWith("/" + id + "/mapa"), "el link del mapa no es /<tour>/mapa");
        exige((await fetch(TOURS + "/" + id + "/mapa")).status === 404, "el mapa ya existe sin haber publicado el tour");
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const r = await fetch(TOURS + "/" + id + "/mapa"), html = await r.text();
        exige(r.status === 200 && /<title>Lomas del Satélite · Ubicación<\/title>/.test(html) && /name="mz-sat" content="https:\/\/static-map-tiles-api\.arcgis\.com\/[^"]+\/tile\/\{z\}\/\{y\}\/\{x\}\?token=llave-de-prueba/.test(html), "el servidor no da el mapa con el nombre del desarrollo y su satélite");
        const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })), c = await ctx.newPage(); const errs = []; c.on("pageerror", (x) => errs.push(x.message));
        await c.route(/fonts\.(googleapis|gstatic)\.com/, (x) => x.abort()); await satelite(c);
        const est = () => c.evaluate(() => window.__mapa.estado());
        try {
          await c.goto(TOURS + "/" + id + "/mapa"); await c.waitForFunction(() => window.__mapa && window.__mapa.estado().lotes === 36, null, { timeout: 20000 }); await c.waitForTimeout(1500);
          let m = await est();
          exige(m.conSat && m.pares === 2 && Math.abs((m.caja[0] - caja1[0]) * KX) < 0.5, "el mapa publicado no trae el satélite o el amarre: " + JSON.stringify(m));
          exige((await c.textContent("#cab-nombre")) === "Lomas del Satélite" && await c.isVisible("#llegar") && await c.isVisible('[data-c="mas"]'), "en el celular faltan el nombre, «Cómo llegar» o los botones del mapa");
          exige((await c.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)), "el mapa se sale de la pantalla del celular");
          await c.tap('[data-c="menos"]'); await c.waitForTimeout(700); const z1 = (await est()).zoom;
          exige(z1 < m.zoom - 0.5 && (await est()).pulsos >= 1, "los botones de acercar y alejar no mueven el mapa en el celular (o no late)");
          if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "ubicacion-cel.png") });
          exige(!errs.length, "errores en el mapa publicado: " + errs.join(" | ").slice(0, 200));
          // 10) 5,000 lotes: se lee en un momento, el mapa no carga miles de números y de cerca solo pinta los que caben
          await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(300); await n.click('#subtabs button:has-text("Ubicación")'); await n.waitForTimeout(600);
          const t0 = Date.now(); await subir("grande.kmz", kmz(grande), 300);
          await n.waitForFunction(() => /5,000 lotes/.test((document.querySelector("#ub-revision") || {}).textContent || ""), null, { timeout: 30000 });
          const tLeer = Date.now() - t0; rev = await revision();
          exige(rev.includes("ok:5,000 lotes") && rev.includes("ok:Todos los lotes traen nombre") && rev.includes("ok:Contorno del terreno") && /en 100 manzanas/.test(await n.textContent("#ub-revision")), "el KMZ de 5,000 lotes no se leyó completo: " + rev.join(" · "));
          exige(tLeer < 20000, "leer 5,000 lotes tardó " + (tLeer / 1000).toFixed(1) + " s");
          await n.waitForFunction(() => { const f = document.getElementById("ub-iframe"); try { return f.contentWindow.__mapa.estado().lotes === 5000; } catch (e) { return false; } }, null, { timeout: 20000 });
          await n.waitForTimeout(1500); e = await estado();
          exige(e.rotulosLotes === 0 && e.zoom < e.zLote - 1, "con 5,000 lotes, el mapa completo no debe pintar números de lote: " + JSON.stringify(e));
          exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar el plano grande");
          const t1 = Date.now(); await c.goto(TOURS + "/" + id + "/mapa"); await c.waitForFunction(() => window.__mapa && window.__mapa.estado().lotes === 5000 && window.__mapa.map.loaded(), null, { timeout: 30000 }); const tAbrir = Date.now() - t1;
          await c.waitForTimeout(800); m = await est();
          exige(m.rotulosLotes === 0 && m.rotulosMz === 0 && m.pares === 0, "en el celular, 5,000 lotes vistos completos no deben traer números (ni el amarre del plano anterior): " + JSON.stringify(m));
          // se acerca a una manzana: salen sus números, pocos, y pintarlos no cuesta
          await c.evaluate(() => { const E = window.__mapa.estado(), k = E.caja; window.__mapa.map.jumpTo({ center: [k[0] + (k[2] - k[0]) * 0.31, k[1] + (k[3] - k[1]) * 0.42], zoom: E.zLote + 0.4 }); }); await c.waitForTimeout(1500); m = await est();
          exige(m.rotulosLotes >= 6 && m.rotulosLotes < 400 && m.msPintar < 60, "de cerca no salen los números de lote o pintarlos cuesta: " + JSON.stringify(m));
          // se mueve el mapa 1.5 s y se cuentan los cuadros (en esta máquina la tarjeta de video es simulada: solo se cuida que no se congele)
          const cuadros = await c.evaluate(() => new Promise((ok) => { let k = 0, t = performance.now(); const f = () => { k++; if (performance.now() - t < 1500) requestAnimationFrame(f); else ok(k); }; window.__mapa.map.easeTo({ center: [window.__mapa.estado().caja[0] + 0.004, window.__mapa.estado().caja[1] + 0.003], zoom: window.__mapa.estado().zLote - 1.2, duration: 1400 }); requestAnimationFrame(f); }));
          console.log("    5,000 lotes: leer y subir " + (tLeer / 1000).toFixed(1) + " s · abrir en celular " + (tAbrir / 1000).toFixed(1) + " s · " + cuadros + " cuadros en 1.5 s moviéndose · números a la vista " + m.rotulosLotes + " (pintarlos " + m.msPintar.toFixed(1) + " ms)");
          exige(cuadros >= 6 && tAbrir < 25000, "el mapa de 5,000 lotes se congela en el celular (" + cuadros + " cuadros en 1.5 s, abrir " + (tAbrir / 1000).toFixed(1) + " s)");
          if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "ubicacion-5000-cel.png") });
          exige(!errs.length, "errores en el mapa de 5,000 lotes: " + errs.join(" | ").slice(0, 200));
          // 11) Apagada no se publica; y si el proveedor del satélite falla, el plano se sigue viendo
          await n.uncheck("[data-ub-activa]"); await n.waitForTimeout(1500);
          exige(!(await n.isVisible("#ub-link")) && (await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200 && (await fetch(TOURS + "/" + id + "/mapa")).status === 404, "con «Publicar la ubicación» apagada el mapa sigue publicado");
          await n.check("[data-ub-activa]"); await n.waitForTimeout(1500); await api(n, "api/tours/" + id + "/publicar", { method: "POST" });
          satFalla = true;
          await c.goto(TOURS + "/" + id + "/mapa"); await c.waitForFunction(() => window.__mapa && window.__mapa.estado().lotes === 5000, null, { timeout: 30000 });
          await c.waitForFunction(() => window.__mapa.estado().conSat === false, null, { timeout: 15000 }).catch(() => {});
          exige((await est()).conSat === false && /satelital no está disponible/.test(await c.textContent("#aviso")) && !errs.length, "si el satélite falla, el mapa no se queda con el plano solo y su aviso: " + JSON.stringify(await est()) + " " + errs.join(" | ").slice(0, 120));
        } finally { satFalla = false; await ctx.close(); }
        // 12) Quitar: pide confirmar y deja la sección como al inicio
        await n.click('#ub-form [data-ub="quitar"]'); await n.waitForTimeout(300);
        exige(/Toca otra vez/.test(await n.textContent('#ub-form [data-ub="quitar"]')) && await n.isVisible("#ub-revision"), "«Quitar» no pide confirmar");
        await n.click('#ub-form [data-ub="quitar"]'); await n.waitForTimeout(1500);
        exige(await n.isVisible("#ub-soltar") && !(await api(n, "api/tours/" + id)).d.proyecto.ubicacion, "«Quitar» no dejó la sección como al inicio");
        exige(/Aún no hay plano/.test(await fr.locator(".vacio").textContent()), "al quitar el plano, el mapa no lo dice");
        // Nace en el Laboratorio («Solo yo»): una cuenta normal no lo ve ni lo puede publicar
        await nuevoTour(u, "Sin ubicación"); const iu = await idTour(u);
        await u.click('#nav button:has-text("Media")'); await u.waitForTimeout(500);
        exige(!(await u.isVisible('#subtabs button:has-text("Ubicación")')), "una cuenta normal ya ve Media → Ubicación (debe nacer Solo yo)");
        const du = (await api(u, "api/tours/" + iu)).d; du.proyecto.ubicacion = { archivo: guardado.archivo, nombre: "x.kmz", activa: true, ajuste: { pares: [] } };
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar el tour de la cuenta normal");
        exige((await fetch(TOURS + "/" + iu + "/mapa")).status === 404, "una cuenta sin la función publicó su mapa");
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/mapa", J("PUT", { esri: "" })).catch(() => {});
        await u.context().close(); await n.context().close();
      }
    });
    // Voz del tour, con guion (Amar, 18 nov 2026): «yo uso ChatGPT para crear el guion, ElevenLabs para generar la voz y todo lo
    // edito en Premiere… ¿se podrá hacer algo así?». La primera versión hacía una voz por esfera en Media → Audios; Amar:
    // «está súper escondida… debe de estar en Interfaz y que no se reproduzca en cada esfera, que se reproduzca en el tour
    // general». Interfaz → «Voz del tour»: Mozari escribe el guion, una voz lo lee y suena cuando el tour empieza; sigue
    // aunque se cambie de esfera, la música baja y los subtítulos pasan por frases. Aquí (DEV, sin llave) el guion y la voz
    // son de prueba: no se llama a ningún proveedor. Cada plan tiene sus letras al mes y las notas de trabajo no se publican.
    // Sonido del tour (Amar, 19 nov 2026): «si vas a modificar música y voz, todo tiene que vivir en una misma ventana»; «que únicamente
    // le des el texto literalmente de lo que quieres que diga, que no lo interprete»; «una o dos posibles intentos de voz por desarrollo».
    await paso("Sonido del tour (Laboratorio, nace Solo yo): música y voz en una sola ventana; la voz lee tal cual lo escrito y cada tour crea 3 al mes; suena al empezar, sigue al cambiar de esfera, baja la música y pasa sus subtítulos (también publicado)", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const { aVoz } = await import(path.join(RAIZ, "nube", "voces.js"));
      exige(aVoz("Mz 5 Lt. 12 de 200 m2, a 5 min por Av. Roble") === "manzana 5 lote 12 de 200 metros cuadrados, a 5 minutos por avenida Roble", "las abreviaturas no se mandan a leer como se dicen: " + aVoz("Mz 5 Lt. 12 de 200 m2, a 5 min por Av. Roble"));
      const medios = () => { window.__medios = []; const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); return p.apply(this, arguments); }; };
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const correoU = "sin-voz@prueba.mx", n = await pagina(DUENO, { sonido: true }), u = await pagina(correoU, { sonido: true });
      let t = null;
      try {
        await nuevoTour(n, "Lomas Encino"); await otraEsfera(n, "terraza", "#9bd", "#8a6"); const id = await idTour(n);
        const usadas0 = (await api(n, "api/voz")).d.usadas;
        // 1) Está a la vista, en Interfaz: un solo grupo «Sonido del tour» (música y voz) que abre UNA ventana
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(2000); await tutoriales(n);
        exige(await n.isVisible("#sk-voz-grupo #sk-voz-crear") && /Abrir sonido del tour/.test(await n.textContent("#sk-voz-crear")) && /Sonido del tour/.test(await n.textContent("#sk-voz-grupo > b")) && /Música: sin música · Voz: sin voz/.test(await n.textContent("#sk-voz-dato")), "el dueño no ve «Sonido del tour» en Interfaz");
        exige((await n.$$eval("#sk-panel > .grupo", (l) => l.findIndex((g) => g.id === "sk-voz-grupo"))) === 1, "«Sonido del tour» no está arriba en Interfaz (justo después de la plantilla)");
        await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Audios")'); await n.waitForTimeout(1200); await tutoriales(n);
        exige(!(await n.$("[data-au-crear]")), "sigue «Crear voz» en cada esfera de Media → Audios (la voz ahora es del tour)");
        // Proyecto → Música ya no tiene sus controles aparte: lleva a la misma ventana
        await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500); await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(600);
        exige(await n.isVisible("#m-junto #m-abrir-sonido") && !(await n.isVisible("#m-clasico")), "Proyecto → Música sigue con sus controles aparte (la música y la voz van en una sola ventana)");
        await n.click("#m-abrir-sonido"); await n.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
        exige((await n.locator("#dlg-voz .son-bloque").count()) === 3 && /Música/.test(await n.textContent("#son-musica .son-t")) && /Voz/.test(await n.textContent("#son-voz .son-t")) && /Lomas Encino/.test(await n.textContent("#dlg-voz .etiq")), "la ventana no trae música, voz y cómo suenan, con el nombre del tour");
        exige((await n.locator("#dlg-voz .vz-voz").count()) === 2 && await n.isChecked('#dlg-voz input[name="vz-voz"][value="prueba-ana"]') && await n.isDisabled('#dlg-voz [data-son="mezcla"]'), "la ventana no abre con las voces (la primera elegida) o deja oír una mezcla que aún no existe");
        // ya no hay guion automático: ni notas ni «Escribir el guion»; se escribe lo que la voz va a decir
        exige(!(await n.$('#dlg-voz [data-vz-campo="notas"]')) && !(await n.$('#dlg-voz [data-vz="guion"]')) && /lo lee tal cual/.test(await n.textContent("#son-voz .fe-campo")), "la ventana sigue ofreciendo escribir el guion (la voz debe leer tal cual lo que se escribe)");
        await n.click('#dlg-voz [data-vz="audio"]'); await n.waitForTimeout(300);
        exige(/Primero escribe lo que quieres que diga/.test(await n.textContent("#vz-error").catch(() => "")), "sin texto debe pedirlo antes de crear la voz");
        // 2) la música, en la misma ventana: se sube y su volumen es el del tour
        await n.setInputFiles("#son-musica-archivo", { name: "fondo.wav", mimeType: "audio/wav", buffer: wavPrueba(40) });
        await n.waitForFunction(() => /fondo\.wav/.test((document.querySelector("#son-musica-nombre") || {}).textContent || ""), null, { timeout: 15000 });
        await n.$eval("#dlg-voz [data-son-vol]", (e) => { e.value = "0.5"; e.dispatchEvent(new Event("input", { bubbles: true })); }); await n.waitForTimeout(1500);
        let d = (await api(n, "api/tours/" + id)).d;
        exige(/^archivos\/musica-[a-z0-9]+\.wav$/.test(d.proyecto.musica.archivo || "") && d.proyecto.musica.volumen === 0.5 && /50%/.test(await n.textContent("#son-vol-v")), "la música subida en la ventana (o su volumen) no quedó en el tour: " + JSON.stringify(d.proyecto.musica));
        // 3) la voz dice TAL CUAL lo que se escribe (varias frases, para los subtítulos); se elige otra voz y se crea
        const frases = ["Este es Lomas Encino, un lugar para vivir con calma.", "Está a diez minutos de la ciudad, rodeado de árboles.", "Aquí cada lote tiene vista abierta hacia la sierra.", "Recorre la casa club y quédate un rato en la terraza.", "Tómate tu tiempo y mira cada espacio a tu ritmo.", "Cuando quieras, escríbenos y te contamos lo demás."], mio = frases.join(" ");
        await n.fill('#dlg-voz [data-vz-campo="texto"]', mio); await n.waitForTimeout(200);
        exige(/de 1,200 letras · unos \d+ segundos de voz/.test(await n.textContent("#vz-cuenta")), "no dice cuántas letras y segundos lleva el texto");
        await n.click('#dlg-voz .vz-voz:has-text("Luis")'); await n.waitForTimeout(200);
        exige((await n.inputValue('#dlg-voz [data-vz-campo="texto"]')) === mio, "al elegir la voz se pierde lo escrito");
        await n.click('#dlg-voz [data-vz="audio"]'); await n.waitForSelector("#vz-listo", { timeout: 15000 });
        exige(/ya es la voz de tu tour/.test(await n.textContent("#vz-listo")) && /Crear otra voz/.test(await n.textContent('#dlg-voz [data-vz="audio"]')) && /Voz de Luis/.test(await n.textContent("#son-voz-actual")), "al terminar no avisa que la voz quedó en el tour");
        // «Escuchar cómo queda»: suenan las dos y la música va baja mientras la voz habla, como en el tour
        await n.evaluate(medios);
        await n.click('#dlg-voz [data-son="mezcla"]'); await n.waitForTimeout(900);
        const mz = await n.evaluate(() => window.__medios.map((m) => [/musica-/.test(m.src) ? "musica" : /voz-/.test(m.src) ? "voz" : "otro", m.paused, +m.volume.toFixed(2)]));
        exige(mz.some((m) => m[0] === "voz" && !m[1]) && mz.some((m) => m[0] === "musica" && !m[1] && Math.abs(m[2] - 0.1) < 0.02) && /Detener/.test(await n.textContent('#dlg-voz [data-son="mezcla"]')), "«Escuchar cómo queda» no suena con la voz y la música baja: " + JSON.stringify(mz));
        await n.click('#dlg-voz [data-son="mezcla"]'); await n.waitForTimeout(400);
        exige(await n.evaluate(() => window.__medios.every((m) => m.paused)), "«Detener» no calla la mezcla");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "voz-ventana.png") });
        await n.waitForTimeout(1500);
        d = (await api(n, "api/tours/" + id)).d; const vt = d.proyecto.vozTour || {};
        exige(/^archivos\/voz-[a-z0-9]+\.wav$/.test(vt.archivo || "") && vt.nombre === "Voz de Luis" && vt.texto === mio && vt.duracion > 5 && vt.peso > 8000, "el tour no quedó con su voz, diciendo tal cual lo escrito: " + JSON.stringify(vt).slice(0, 260));
        exige(vt.ia && vt.ia.voz === "prueba-luis" && !("notas" in vt.ia) && !d.escenas.some((e) => e.narracion), "no se guardó la voz elegida, o la voz se fue a una esfera");
        const arch = await n.evaluate((r) => fetch(r).then(async (x) => [x.status, x.headers.get("content-type"), (await x.arrayBuffer()).byteLength]), "t/" + id + "/" + vt.archivo);
        exige(arch[0] === 200 && /audio\/wav/.test(arch[1]) && arch[2] === vt.peso, "el archivo de la voz no quedó guardado en el tour: " + arch.join(" "));
        const ev = (await api(n, "api/voz?tour=" + id)).d;
        exige(ev.usadas === usadas0 + mio.length && ev.creadas === 1 && ev.porTour === null, "las letras usadas y las voces del tour no se cuentan (el dueño no tiene límite por tour): " + JSON.stringify(ev).slice(-120));
        // las opciones del sonido viven en la misma ventana
        await n.click('#dlg-voz [data-son-op="preguntar"]'); await n.waitForTimeout(1500);
        exige((await api(n, "api/tours/" + id)).d.proyecto.musica.preguntar === false, "«Preguntar al abrir» no se guarda desde la ventana");
        await n.click('#dlg-voz [data-son-op="preguntar"]'); await n.waitForTimeout(1500);
        await n.click("#dlg-voz .dp-cerrar"); await n.waitForTimeout(500);
        exige(!(await n.isVisible("#dlg-voz[open]")) && /Música: fondo\.wav · Voz: Voz de Luis/.test(await n.textContent("#m-junto-dato")), "Proyecto → Música no dice qué música y qué voz tiene el tour");
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(1500);
        exige(/Música: fondo\.wav · Voz: Voz de Luis, 0:\d\d/.test(await n.textContent("#sk-voz-dato")), "Interfaz no muestra la música y la voz del tour: " + (await n.textContent("#sk-voz-dato")));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "voz-interfaz.png") });
        await n.click("#sk-voz-crear"); await n.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 }); await n.waitForTimeout(300);
        exige((await n.inputValue('#dlg-voz [data-vz-campo="texto"]')) === mio && await n.isChecked('#dlg-voz input[name="vz-voz"][value="prueba-luis"]'), "al reabrir no recuerda lo escrito y la voz");
        await n.click("#dlg-voz .dp-cerrar"); await n.waitForTimeout(300);
        // 4) límites: una voz no pasa de 1,200 letras y hace falta una voz de las que hay
        let r = await api(n, "api/tours/" + id + "/voz/audio", J("POST", { texto: "a".repeat(1201), voz: "prueba-ana" }));
        exige(r.s === 400 && /pasa de 1,200 letras/.test(r.d.error), "una voz de más de 1,200 letras debe rechazarse: " + r.s);
        r = await api(n, "api/tours/" + id + "/voz/audio", J("POST", { texto: "Hola, este es el recorrido.", voz: "no-existe-123" }));
        exige(r.s === 400 && /Elige una voz/.test(r.d.error), "una voz que no existe debe rechazarse");
        // 5) En el tour: suena al empezar (o con el primer toque), baja la música, SIGUE al cambiar de esfera y pasa sus subtítulos
        const probar = async (p, nombre) => {
          await p.waitForSelector("#pv-ui .nr:not([hidden])", { timeout: 15000 });
          await p.waitForSelector("#pv-carga", { state: "hidden", timeout: 15000 }); await p.waitForTimeout(400);
          if (await p.$("#pv-ui .nr.espera")) await p.click("#pv-ui [data-voz]");
          await p.waitForSelector('#pv-ui .nr.sonando[data-esfera="__tour"]', { timeout: 5000 });
          exige((await p.textContent("#pv-ui .nr-sub")).trim() === frases[0], nombre + ": el subtítulo no empieza por la primera frase: " + (await p.textContent("#pv-ui .nr-sub")));
          exige(!/·/.test(await p.textContent("#pv-ui .nr-tit")), nombre + ": la voz del tour no debe llevar el nombre de una esfera: " + (await p.textContent("#pv-ui .nr-tit")));
          if (process.env.CAPTURAS) await p.screenshot({ path: path.join(process.env.CAPTURAS, "voz-" + nombre + ".png") });
          const vol = () => p.evaluate(() => (window.__medios || []).filter((m) => /musica-/.test(m.src)).map((m) => [m.paused, +m.volume.toFixed(2)])[0] || null);
          const voz = () => p.evaluate(() => (window.__medios || []).filter((m) => /voz-/.test(m.src)).map((m) => [m.paused, +m.currentTime.toFixed(1)])[0] || null);
          const v = await vol();
          exige(!v || v[0] || v[1] < 0.3, nombre + ": la música no bajó mientras habla: " + JSON.stringify(v));
          await p.click('#pv-ui [data-sk="next"]'); await p.waitForTimeout(2000);
          const z = await voz();
          exige(await p.$('#pv-ui .nr.sonando[data-esfera="__tour"]') && z && !z[0] && z[1] > 1.5, nombre + ": al cambiar de esfera la voz del tour se cortó o volvió a empezar: " + JSON.stringify(z));
          await p.evaluate(() => { const m = (window.__medios || []).find((x) => /voz-/.test(x.src)); m.currentTime = m.duration - 1.6; }); await p.waitForTimeout(500);
          exige((await p.textContent("#pv-ui .nr-sub")).trim() === frases[frases.length - 1], nombre + ": casi al final el subtítulo no va en la última frase: " + (await p.textContent("#pv-ui .nr-sub")));
          await p.waitForSelector('#pv-ui .nr.chica[data-esfera="__tour"]', { timeout: 6000 });
          const v2 = await vol();
          exige(!v || (v2 && v2[1] > 0.3), nombre + ": la música no regresó al terminar la voz: " + JSON.stringify(v2));
          await p.click('#pv-ui [data-sk="prev"]'); await p.waitForTimeout(2000);
          exige(await p.$('#pv-ui .nr.chica[data-esfera="__tour"]') && (await voz())[0], nombre + ": al cambiar de esfera, la voz ya oída se repitió sola o se fue su botón");
          await p.click("#pv-ui [data-voz]"); await p.waitForSelector("#pv-ui .nr.sonando", { timeout: 4000 });
          await p.click("#pv-ui [data-voz]"); await p.waitForSelector("#pv-ui .nr.pausa", { timeout: 4000 });
        };
        await n.addInitScript(medios);
        await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n);
        await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(3500);
        await probar(n, "previa");
        await n.keyboard.press("Escape"); await n.waitForTimeout(500);
        exige(!(await n.evaluate(() => (window.__medios || []).some((m) => !m.paused))), "al cerrar la vista previa la voz o la música siguieron sonando");
        // publicado: la voz y lo que dice sí; lo de trabajo no
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pub = await (await fetch(TOURS + "/" + id + "/proyecto.json")).json(), vp = pub.proyecto.vozTour || {};
        exige(vp.archivo === vt.archivo && vp.texto === mio && !("ia" in vp), "el tour publicado lleva lo de trabajo (o perdió la voz)");
        t = await pagina(null); await t.addInitScript(medios);
        await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(4500);
        await probar(t, "publicado");
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
        // 6) Quitar pide confirmar; y quien ya tiene su audio hecho lo sube tal cual, en la misma ventana
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(1500);
        await n.click("#sk-voz-crear"); await n.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
        await n.click('#dlg-voz [data-son="voz-quitar"]'); await n.waitForTimeout(300);
        exige(/Toca otra vez/.test(await n.textContent('#dlg-voz [data-son="voz-quitar"]')), "«Quitar» no pide confirmar");
        await n.click('#dlg-voz [data-son="voz-quitar"]'); await n.waitForTimeout(1500);
        exige(!(await n.$("#son-voz-actual")) && !(await api(n, "api/tours/" + id)).d.proyecto.vozTour, "«Quitar» no dejó el tour sin voz");
        await n.setInputFiles("#son-voz-archivo", { name: "mi-voz.wav", mimeType: "audio/wav", buffer: wavPrueba(4) });
        await n.waitForSelector("#son-voz-actual", { timeout: 15000 }); await n.waitForTimeout(1500);
        const mia = (await api(n, "api/tours/" + id)).d.proyecto.vozTour || {};
        exige(/^archivos\/voz-[a-z0-9]+\.wav$/.test(mia.archivo || "") && mia.nombre === "mi-voz.wav" && Math.abs(mia.duracion - 4) < 0.3 && !mia.ia && /mi-voz\.wav/.test(await n.textContent("#son-voz-actual")) && (await n.inputValue('#dlg-voz [data-vz-campo="texto"]')) === "", "no se pudo subir un audio propio como voz del tour: " + JSON.stringify(mia).slice(0, 200));
        await n.click("#dlg-voz .dp-cerrar"); await n.waitForTimeout(400);
        // 7) Panel de dueño: cómo van las voces; sin llave no se pueden elegir voces de ElevenLabs
        await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(900); await n.click("#ver-cuentas"); await n.waitForTimeout(900);
        await n.click('[data-dueno="laboratorio"]'); await n.waitForSelector("#lab-voz", { timeout: 8000 });
        const fila = await n.textContent("#lab-voz");
        exige(/Modo de prueba/.test(fila) && /Español: Ana, Luis · Inglés: Emma, Jack/.test(fila) && /este mes: [\d,]+ de 90,000 letras/.test(fila) && await n.isDisabled("#lab-voz [data-lab-voces]"), "el panel no dice cómo van las voces: " + fila);
        exige((await api(n, "api/admin/voz/catalogo")).s === 503, "sin llave no debe intentar leer la cuenta de ElevenLabs");
        exige((await api(n, "api/admin/voz", J("PUT", { modelo: "eleven_flash_v2_5", voces: [{ id: "abcDEF123456", nombre: "Renata", tono: "Cálida · mexicana", muestra: "https://ejemplo.mx/renata.mp3" }, { id: "<mala>", nombre: "x" }] }))).s === 200, "el dueño no pudo guardar las voces");
        const cat = (await api(n, "api/voz")).d;
        exige(cat.voces.length === 1 && cat.voces[0].nombre === "Renata" && cat.voces[0].muestra === "https://ejemplo.mx/renata.mp3" && cat.tope === null && cat.max === 1200, "las voces que eligió el dueño no son las que se ofrecen: " + JSON.stringify(cat).slice(0, 200));
        exige((await api(n, "api/admin/voz", J("PUT", { modelo: "eleven_multilingual_v2", voces: [] }))).s === 200 && (await api(n, "api/voz")).d.voces.length === 4, "no se pudo regresar a las voces de prueba");
        exige((await api(u, "api/admin/voz")).s === 403, "una cuenta normal puede ver el panel de voces");
        // 8) Nace Solo yo: una cuenta normal no la ve, no puede usar el servicio y no publica voz
        await nuevoTour(u, "Sin voz"); const iu = await idTour(u);
        await u.click('#nav button:has-text("Interfaz")'); await u.waitForTimeout(2000); await tutoriales(u);
        exige(!(await u.$("#sk-voz-grupo")), "una cuenta normal ya ve «Sonido del tour» (debe nacer Solo yo)");
        exige((await api(u, "api/voz")).s === 403 && (await api(u, "api/tours/" + iu + "/voz/audio", J("POST", { texto: "Hola, este es el recorrido.", voz: "prueba-ana" }))).s === 403, "una cuenta sin la función puede usar las voces");
        exige((await api(n, "api/tours/" + id + "/voz/guion", J("POST", { proyecto: "Lomas Encino", notas: "Con vista al jardín" }))).s !== 200, "sigue existiendo el guion automático");
        const du = (await api(u, "api/tours/" + iu)).d; du.proyecto.vozTour = { archivo: mia.archivo, nombre: "x", duracion: 4, texto: "" };
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200 && !(await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json()).proyecto.vozTour, "una cuenta sin la función publicó una voz del tour");
        // … y con la función pero en cuenta de prueba: ve el tutorial y puede subir su audio; la voz de Mozari viene con las licencias
        exige((await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        const eu = (await api(u, "api/voz")).d;
        exige(eu.activo === true && eu.tope === 0, "una cuenta de prueba no debe tener letras de voz: " + JSON.stringify(eu).slice(0, 160));
        r = await api(u, "api/tours/" + iu + "/voz/audio", J("POST", { texto: "Hola, este es el recorrido.", voz: "prueba-ana" }));
        exige(r.s === 403 && r.d.limite === "voz" && /licencias Pro y Desarrollos/.test(r.d.error), "la cuenta de prueba generó voz (o no explica que viene con las licencias): " + r.s);
        await u.goto(ESTUDIO + "/#t=" + iu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await u.click('#nav button:has-text("Interfaz")'); await u.waitForTimeout(1500);
        const vistos = await tutoriales(u);
        exige(vistos.some((x) => /Nuevo: el sonido de tu tour/.test(x)), "la primera vez no salió el tutorial del sonido del tour: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        exige(await u.isVisible("#sk-voz-grupo"), "con la función, la cuenta no ve «Sonido del tour»");
        await u.click("#sk-voz-crear"); await u.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
        exige(/vienen con las licencias Pro y Desarrollos/.test(await u.textContent("#vz-saldo")) && await u.isDisabled('#dlg-voz [data-vz="audio"]') && await u.isVisible('#dlg-voz label[for="son-voz-archivo"]') && await u.isVisible('#dlg-voz label[for="son-musica-archivo"]'), "en cuenta de prueba la ventana no explica que las voces vienen con las licencias (o no deja subir su audio y su canción)");
        await u.click("#dlg-voz .dp-cerrar"); await u.waitForTimeout(300);
        // 9) Con licencia: cada tour crea 3 voces al mes (eran 2; las muestras se oyen sin gastar); la cuarta se rechaza y la ventana lo dice
        const cta = ((await api(n, "api/admin/cuentas")).d.cuentas || []).find((x) => x.email === correoU);
        exige(cta && (await api(n, "api/admin/cuentas/" + cta.uid, J("PUT", { plan: "pro" }))).s === 200, "no se pudo poner la cuenta en Pro");
        let ep = (await api(u, "api/voz?tour=" + iu)).d;
        exige(ep.tope === 5000 && ep.porTour === 3 && ep.creadas === 0, "una cuenta Pro debe traer 5,000 letras al mes y 3 voces por tour: " + JSON.stringify(ep).slice(-120));
        for (const k of [1, 2, 3]) { r = await api(u, "api/tours/" + iu + "/voz/audio", J("POST", { texto: "Hola, este es el recorrido número " + k + ".", voz: "prueba-ana" })); exige(r.s === 200 && r.d.creadas === k && r.d.porTour === 3, "la voz " + k + " del tour no se creó o no se contó: " + r.s + " " + JSON.stringify(r.d).slice(0, 120)); }
        r = await api(u, "api/tours/" + iu + "/voz/audio", J("POST", { texto: "Hola, este es el cuarto intento.", voz: "prueba-ana" }));
        exige(r.s === 429 && /ya creó sus 3 voces de este mes/.test(r.d.error), "la cuarta voz del mismo tour debe rechazarse: " + r.s + " " + JSON.stringify(r.d).slice(0, 120));
        ep = (await api(u, "api/voz?tour=" + iu)).d;
        exige(ep.creadas === 3 && ep.usadas > 60 && (await api(u, "api/voz?tour=otro-tour")).d.creadas === 0, "las voces creadas se cuentan por tour: " + JSON.stringify(ep).slice(-120));
        await u.click("#sk-voz-crear"); await u.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 }); await u.waitForTimeout(300);
        exige(/ya creó sus 3 voces de este mes/.test(await u.textContent("#vz-saldo")) && await u.isDisabled('#dlg-voz [data-vz="audio"]'), "la ventana no dice que el tour ya usó sus 3 voces del mes: " + (await u.textContent("#vz-saldo")));
        // Reporte de vlady hdz (2 dic 2026) y Amar: arriba del texto avisa que las voces son pocas y que lleve su guion listo
        exige(/Cada tour crea hasta 3 voces al mes/.test(await u.textContent("#vz-limite").catch(() => "")) && /guion listo/.test(await u.textContent("#vz-limite")) && await u.evaluate(() => document.querySelector("#vz-limite").getBoundingClientRect().top < document.querySelector('#dlg-voz [data-vz-campo="texto"]').getBoundingClientRect().top), "la ventana no avisa arriba del texto que son 3 voces al mes y que lleve su guion listo");
        await u.click("#dlg-voz .dp-cerrar"); await u.waitForTimeout(300);
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await api(n, "api/admin/voz", J("PUT", { modelo: "eleven_multilingual_v2", voces: [] })).catch(() => {});
        if (t) await t.context().close();
        await u.context().close(); await n.context().close();
      }
    });
    // Voz en inglés y español (Amar, 22 nov 2026: «que la voz venga en inglés y en español y que en tu interfaz puedas switchar
    // el idioma de inglés a español… vamos a abrirlo únicamente para mi laboratorio»).
    await paso("Voz en inglés y español (Laboratorio, nace Solo yo): cada idioma con su texto, su voz y su audio; en el tour la pastilla trae ES | EN y arranca en el idioma del visitante (también publicado)", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const medios = () => { window.__medios = []; const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__medios.includes(this)) window.__medios.push(this); return p.apply(this, arguments); }; };
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const fuente = (p) => p.evaluate(() => { const m = (window.__medios || []).filter((x) => /voz-/.test(x.src)).pop(); return m ? [m.src.split("/").pop(), m.paused, +m.currentTime.toFixed(1)] : null; });
      const correoU = "bilingue@prueba.mx", n = await pagina(DUENO, { sonido: true, locale: "es-MX" }), u = await pagina(correoU, { sonido: true, locale: "es-MX" });
      let t = null;
      try {
        await nuevoTour(n, "Bilingue"); const id = await idTour(n);
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(2000); await tutoriales(n);
        await n.click("#sk-voz-crear"); await n.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
        // 1) Dos botones de idioma; en español solo salen las voces de español
        const nombres = () => n.$$eval("#dlg-voz .vz-voz b", (l) => l.map((x) => x.textContent).join());
        exige(await n.isVisible('#dlg-voz [data-vz-idioma="es"][aria-pressed="true"]') && await n.isVisible('#dlg-voz [data-vz-idioma="en"]') && (await nombres()) === "Ana,Luis", "la ventana no trae Español | Inglés, o en español salen voces de otro idioma: " + (await nombres()));
        const es = "Bienvenido a Bilingue. Recorre cada espacio con calma.", en = "Welcome to Bilingue. Take your time and explore every space.";
        await n.fill('#dlg-voz [data-vz-campo="texto"]', es);
        // 2) Inglés: sus voces y su texto aparte; lo escrito en español no se pierde
        await n.click('#dlg-voz [data-vz-idioma="en"]'); await n.waitForTimeout(300);
        exige((await nombres()) === "Emma,Jack" && (await n.inputValue('#dlg-voz [data-vz-campo="texto"]')) === "" && /en inglés/.test(await n.textContent("#son-voz .fe-campo")), "en inglés no salen sus voces, o se quedó el texto de español: " + (await nombres()));
        await n.fill('#dlg-voz [data-vz-campo="texto"]', en); await n.click('#dlg-voz .vz-voz:has-text("Jack")'); await n.waitForTimeout(200);
        await n.click('#dlg-voz [data-vz="audio"]'); await n.waitForSelector("#vz-listo", { timeout: 15000 });
        exige(/voz en inglés de tu tour/.test(await n.textContent("#vz-listo")) && /Voz de Jack/.test(await n.textContent("#son-voz-actual")) && /Inglés ✓/.test(await n.textContent('#dlg-voz [data-vz-idioma="en"]')), "al crear la voz en inglés no avisa que quedó");
        await n.click('#dlg-voz [data-vz-idioma="es"]'); await n.waitForTimeout(300);
        exige((await n.inputValue('#dlg-voz [data-vz-campo="texto"]')) === es && !(await n.$("#son-voz-actual")) && (await nombres()) === "Ana,Luis", "al regresar a español se perdió lo escrito, o la voz en inglés sale como si fuera la de español");
        await n.click('#dlg-voz [data-vz="audio"]'); await n.waitForSelector("#vz-listo", { timeout: 15000 }); await n.waitForTimeout(1500);
        let vt = (await api(n, "api/tours/" + id)).d.proyecto.vozTour || {};
        exige(vt.archivo && vt.texto === es && vt.ia.voz === "prueba-ana" && vt.en && vt.en.archivo && vt.en.archivo !== vt.archivo && vt.en.texto === en && vt.en.ia.voz === "prueba-jack", "no quedaron las dos voces, cada una con su texto: " + JSON.stringify(vt).slice(0, 300));
        const ev = (await api(n, "api/voz?tour=" + id)).d;
        exige(ev.idiomas === true && ev.creadas === 1 && ev.creadasEn === 1, "las voces de cada idioma no se cuentan aparte: " + JSON.stringify(ev).slice(-160));
        // el servidor no mezcla: una voz de inglés no lee en español ni al revés
        let r = await api(n, "api/tours/" + id + "/voz/audio", J("POST", { texto: "Hola, este es el recorrido.", voz: "prueba-emma" }));
        exige(r.s === 400 && /Elige una voz/.test(r.d.error), "una voz de inglés leyó en español: " + r.s);
        r = await api(n, "api/tours/" + id + "/voz/audio", J("POST", { texto: "Hello, this is the tour.", voz: "prueba-ana", idioma: "en" }));
        exige(r.s === 400, "una voz de español leyó en inglés: " + r.s);
        // 3) Quitar la de inglés deja la de español; y en inglés también se sube un audio propio
        await n.click('#dlg-voz [data-vz-idioma="en"]'); await n.waitForTimeout(300);
        await n.click('#dlg-voz [data-son="voz-quitar"]'); await n.waitForTimeout(200); await n.click('#dlg-voz [data-son="voz-quitar"]'); await n.waitForTimeout(1500);
        vt = (await api(n, "api/tours/" + id)).d.proyecto.vozTour || {};
        exige(vt.archivo && vt.texto === es && !vt.en && !(await n.$("#son-voz-actual")), "quitar la voz en inglés también quitó la de español (o no la quitó): " + JSON.stringify(vt).slice(0, 200));
        await n.setInputFiles("#son-voz-archivo", { name: "english.wav", mimeType: "audio/wav", buffer: wavPrueba(4) });
        await n.waitForSelector("#son-voz-actual", { timeout: 15000 }); await n.waitForTimeout(1500);
        vt = (await api(n, "api/tours/" + id)).d.proyecto.vozTour || {};
        exige(vt.texto === es && vt.en && vt.en.nombre === "english.wav" && /^archivos\/voz-[a-z0-9]+\.wav$/.test(vt.en.archivo), "el audio propio en inglés no quedó como la voz en inglés: " + JSON.stringify(vt).slice(0, 240));
        await n.fill('#dlg-voz [data-vz-campo="texto"]', en); await n.click('#dlg-voz .vz-voz:has-text("Emma")'); await n.waitForTimeout(200);
        await n.click('#dlg-voz [data-vz="audio"]'); await n.waitForSelector("#vz-listo", { timeout: 15000 }); await n.waitForTimeout(1500);
        vt = (await api(n, "api/tours/" + id)).d.proyecto.vozTour || {};
        exige(vt.en.texto === en && vt.en.ia.voz === "prueba-emma" && vt.texto === es, "no se pudo cambiar la voz en inglés: " + JSON.stringify(vt.en).slice(0, 200));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "voz-idiomas-ventana.png") });
        await n.click("#dlg-voz .dp-cerrar"); await n.waitForTimeout(500);
        exige(/Voz: Voz de Ana, 0:\d\d · Inglés: Voz de Emma/.test(await n.textContent("#sk-voz-dato")), "Interfaz no dice que hay voz en inglés: " + (await n.textContent("#sk-voz-dato")));
        // 4) Vista previa: ES | EN en la pastilla; arranca en el idioma del navegador (es-MX) y EN la cambia desde el principio
        await n.addInitScript(medios);
        await n.reload(); await n.waitForTimeout(3000); await cerrarAnuncio(n);
        await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(3500);
        const arranca = async (p) => {
          await p.waitForSelector("#pv-ui .nr:not([hidden])", { timeout: 15000 }); await p.waitForSelector("#pv-carga", { state: "hidden", timeout: 15000 }); await p.waitForTimeout(400);
          if (await p.$("#pv-ui .nr.espera")) await p.click("#pv-ui [data-voz]");
          await p.waitForSelector("#pv-ui .nr.sonando.idiomas", { timeout: 6000 });
        };
        await arranca(n);
        exige(await n.isVisible('#pv-ui .nr-idioma [data-idioma="es"][aria-pressed="true"]') && (await fuente(n))[0] === vt.archivo.split("/").pop() && (await n.textContent("#pv-ui .nr-sub")).trim() === es, "con el navegador en español no arranca la voz en español con ES marcado: " + JSON.stringify(await fuente(n)));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "voz-idiomas-es.png") });
        await n.waitForTimeout(1500);
        await n.click('#pv-ui [data-idioma="en"]'); await n.waitForTimeout(500);
        const f2 = await fuente(n);
        exige(f2[0] === vt.en.archivo.split("/").pop() && !f2[1] && f2[2] < 1.2 && await n.isVisible('#pv-ui .nr.sonando [data-idioma="en"][aria-pressed="true"]') && (await n.textContent("#pv-ui .nr-sub")).trim() === en, "EN no cambió la voz al inglés desde el principio: " + JSON.stringify(f2));
        exige(await n.evaluate(() => sessionStorage.getItem("mz-idioma-voz")) === "en", "no recuerda el idioma que eligió");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "voz-idiomas-en.png") });
        await n.keyboard.press("Escape"); await n.waitForTimeout(500);
        // 5) Publicado: van las dos (sin lo de trabajo) y un visitante con el teléfono en inglés la oye en inglés
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const vp = (await (await fetch(TOURS + "/" + id + "/proyecto.json")).json()).proyecto.vozTour || {};
        exige(vp.archivo === vt.archivo && vp.en && vp.en.archivo === vt.en.archivo && vp.en.texto === en && !("ia" in vp) && !("ia" in vp.en), "el tour publicado no lleva las dos voces (o lleva lo de trabajo): " + JSON.stringify(vp).slice(0, 240));
        t = await pagina(null, { locale: "en-US" }); await t.addInitScript(medios);
        await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(4500);
        await arranca(t);
        exige(await t.isVisible('#pv-ui [data-idioma="en"][aria-pressed="true"]') && (await fuente(t))[0] === vt.en.archivo.split("/").pop() && (await t.textContent("#pv-ui .nr-sub")).trim() === en, "un visitante con el navegador en inglés no la oye en inglés: " + JSON.stringify(await fuente(t)));
        await t.click('#pv-ui [data-idioma="es"]'); await t.waitForTimeout(500);
        exige((await fuente(t))[0] === vt.archivo.split("/").pop() && (await t.textContent("#pv-ui .nr-sub")).trim() === es, "en el tour publicado ES no regresa la voz al español");
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
        // 6) Nace Solo yo: con «Sonido del tour» pero sin esta función, solo voces de español y sin botones de idioma; la voz en inglés no se crea ni se publica
        exige((await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: "todos", probadores: [] }))).s === 200, "no se pudo abrir «Sonido del tour»");
        await nuevoTour(u, "Solo espanol"); const iu = await idTour(u);
        const eu = (await api(u, "api/voz?tour=" + iu)).d;
        exige(eu.idiomas === false && eu.voces.length === 2 && eu.voces.every((v) => v.idioma === "es"), "sin la función se ofrecen voces en inglés: " + JSON.stringify(eu.voces));
        r = await api(u, "api/tours/" + iu + "/voz/audio", J("POST", { texto: "Hello, this is the tour.", voz: "prueba-emma", idioma: "en" }));
        exige(r.s === 403, "sin la función se pudo crear la voz en inglés: " + r.s);
        await u.goto(ESTUDIO + "/#t=" + iu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await u.click('#nav button:has-text("Interfaz")'); await u.waitForTimeout(1500);
        let vistos = await tutoriales(u);
        exige(!vistos.some((x) => /inglés y español/.test(x)), "sin la función salió el tutorial de la voz en inglés");
        await u.click("#sk-voz-crear"); await u.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
        exige(!(await u.$("#dlg-voz [data-vz-idioma]")), "sin la función salen los botones de idioma");
        await u.click("#dlg-voz .dp-cerrar"); await u.waitForTimeout(300);
        const du = (await api(u, "api/tours/" + iu)).d; du.proyecto.vozTour = { archivo: "archivos/voz-aaa.wav", nombre: "x", duracion: 4, texto: "", en: { archivo: "archivos/voz-bbb.wav", nombre: "y", duracion: 4, texto: "" } };
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pu = (await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json()).proyecto.vozTour || {};
        exige(pu.archivo === "archivos/voz-aaa.wav" && !pu.en, "una cuenta sin la función publicó la voz en inglés");
        // … con la función (probador): botones de idioma y su tutorial la primera vez
        exige((await api(n, "api/admin/laboratorio/voz-idiomas", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await u.click('#nav button:has-text("Interfaz")'); await u.waitForTimeout(1500);
        vistos = await tutoriales(u);
        exige(vistos.some((x) => /Nuevo: la voz en inglés y español/.test(x)), "con la función no salió su tutorial: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        await u.click("#sk-voz-crear"); await u.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
        exige(await u.isVisible('#dlg-voz [data-vz-idioma="en"]') && (await api(u, "api/voz")).d.voces.length === 4, "con la función no salen los botones de idioma o las voces en inglés");
        await u.click("#dlg-voz .dp-cerrar"); await u.waitForTimeout(300);
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await api(n, "api/admin/laboratorio/voz-idiomas", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        if (t) await t.context().close();
        await u.context().close(); await n.context().close();
      }
    });
    // Lotes vendidos y manzanas unidas (Amar, 22 nov 2026): «si ya está en rojo, ya no quiero que salgan los putos números…
    // ni la ficha técnica… ya no es clicable»; «una manzana tiene dobles lotes… pero en la esquina tiene lotes en vertical…
    // hago dos manzanas… y cuando pongo manzana 1 no se fusionan».
    await paso("Lotes vendidos sin número ni ficha y unir manzanas (Laboratorio, nacen Solo yo): el estado apaga el rótulo y el toque de todos sus lotes; dos partes quedan como una sola manzana con la numeración seguida", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO), u = await pagina("sin-vendidos@prueba.mx");
      let t = null;
      try {
        await nuevoTour(n, "Vendidos"); const id = await idTour(n); await irCapas(n); await n.waitForTimeout(800); await pasarGuias(n);
        await dibujarManzana(n, [[380, 600], [560, 600]], [[380, 720], [560, 720]]);
        await dibujarManzana(n, [[700, 600], [1020, 600]], [[700, 780], [1020, 780]]);
        const leer = async () => (await api(n, "api/tours/" + id)).d;
        const mzs = async () => { const d = await leer(), l = Object.values(d.capas).flat(); return l.filter((c) => c.manzana).map((m) => ({ m, lotes: l.filter((x) => x.deManzana === m.id).sort((a, b) => a.iManzana - b.iManzana) })); };
        const rango = (x) => { const v = x.lotes.map((y) => +y.lote.numero); return Math.min(...v) + "-" + Math.max(...v); };
        let M = await mzs();
        exige(M.length === 2 && M[0].m.manzana.mz === "1" && M[1].m.manzana.mz === "2" && rango(M[0]) === "1-10" && rango(M[1]) === "1-10", "no se dibujaron las dos manzanas: " + M.map((x) => x.m.manzana.mz + ":" + rango(x)).join(" "));
        // 1) Unir: la 2 se vuelve parte de la 1, con su número, su estilo y la numeración seguida
        await n.click('#lista li:has-text("Manzana 1")'); await n.waitForTimeout(800); await pasarGuias(n);
        exige(await n.isVisible("#mz-unir [data-mz-unir]"), "la manzana no ofrece «Unir con otra manzana»");
        await n.$eval("#props [data-k='_lotes.lote.opacidad']", (e) => { e.value = "0.8"; e.dispatchEvent(new Event("input", { bubbles: true })); }); await n.waitForTimeout(600);
        await n.selectOption("#mz-unir [data-mz-unir]", { label: "Manzana 2 · 10 lotes" }); await n.waitForTimeout(1500); await pasarGuias(n);
        M = await mzs();
        exige(M.every((x) => x.m.manzana.mz === "1" && x.m.manzana.union && x.m.manzana.union === M[0].m.manzana.union) && rango(M[0]) === "1-10" && rango(M[1]) === "11-20" && M[1].lotes.every((y) => y.lote.manzana === "1" && y.lote.opacidad === 0.8), "al unir no quedaron como una sola manzana con la numeración seguida y el mismo estilo: " + M.map((x) => x.m.manzana.mz + ":" + rango(x) + ":" + x.lotes[0].lote.opacidad).join(" "));
        exige(/parte 1 de 2/.test(await n.textContent("#mz-unir")) && !/Hay otra/.test(await n.textContent("#props")), "el panel no dice que es la parte 1 de 2, o avisa que hay otra manzana con el mismo número");
        // 2) Cambiar los lotes de la primera recorre los números de la segunda; el número de manzana y el estilo van a las dos
        await n.click("#props [data-mz-n='1']"); await n.waitForTimeout(1200);
        await n.fill("#props [data-mz='mz']", "7"); await n.press("#props [data-mz='mz']", "Tab"); await n.waitForTimeout(1200);
        await n.$eval("#props [data-k='_lotes.lote.opacidad']", (e) => { e.value = "0.5"; e.dispatchEvent(new Event("input", { bubbles: true })); }); await n.waitForTimeout(1500);
        M = await mzs();
        exige(rango(M[0]) === "1-11" && rango(M[1]) === "12-21" && M.every((x) => x.m.manzana.mz === "7" && x.lotes.every((y) => y.lote.manzana === "7" && y.lote.opacidad === 0.5)), "la segunda parte no siguió los cambios de la primera: " + M.map((x) => x.m.manzana.mz + ":" + rango(x) + ":" + x.lotes[0].lote.opacidad).join(" "));
        // 3) «Que esta parte vaya primero» y «Separar»
        await n.click('#lista li:has-text("Manzana 7") >> nth=0'); await n.waitForTimeout(800); // la lista va de la última a la primera
        exige(/parte 2 de 2/.test(await n.textContent("#mz-unir")), "la segunda parte no dice que es la 2 de 2");
        await n.click("#props [data-mz-primero]"); await n.waitForTimeout(1500);
        M = await mzs(); const segunda = M.find((x) => x.lotes.length === 10);
        exige(rango(segunda) === "1-10" && rango(M.find((x) => x.lotes.length === 11)) === "11-21", "«Que esta parte vaya primero» no cambió la numeración: " + M.map(rango).join(" "));
        await n.click("#props [data-mz-separar]"); await n.waitForTimeout(1500);
        M = await mzs();
        exige(M.every((x) => !x.m.manzana.union) && M.every((x) => x.m.manzana.mz === "7"), "«Separar» no dejó las partes sueltas");
        await n.click('#lista li:has-text("Manzana 7") >> nth=1'); await n.waitForTimeout(800);
        await n.selectOption("#mz-unir [data-mz-unir]", { index: 1 }); await n.waitForTimeout(1500);
        exige((await mzs()).every((x) => x.m.manzana.union), "no se pudieron volver a unir");
        // «Primer número» de la primera parte: la segunda la sigue
        await n.fill("#props [data-mz='inicio']", "1"); await n.press("#props [data-mz='inicio']", "Tab"); await n.waitForTimeout(1500);
        M = await mzs();
        exige(rango(M.find((x) => x.lotes.length === 11)) === "1-11" && rango(M.find((x) => x.lotes.length === 10)) === "12-21", "con «Primer número» la otra parte no siguió la numeración: " + M.map(rango).join(" "));
        // 4) Vendido sin número ni ficha: en el panel del lote, para todos los lotes de su estado
        await n.locator("#lista li", { hasText: /^\s*Lote 3 ·/ }).first().click(); await n.waitForTimeout(800); await pasarGuias(n);
        exige(/Todos los lotes Disponible del tour/.test(await n.textContent("#props .regla-estado")), "el lote no ofrece las opciones de su estado");
        await n.click('#props [data-estado="vendido"]'); await n.waitForTimeout(800);
        exige(/Todos los lotes Vendido del tour/.test(await n.textContent("#props .regla-estado")), "al marcarlo Vendido no salen las opciones de Vendido");
        const rotulo = (p, txt) => p.evaluate((t) => [...document.querySelectorAll(".lt-planos .lt-p, .lote-etq text, .lote-etq tspan")].some((e) => [...e.childNodes].some((x) => x.nodeType === 3 && new RegExp("^" + t + "\\b").test(x.textContent.trim()))), txt);
        exige(await rotulo(n, "Lote 3"), "antes de apagarlo, el lote vendido no tenía rótulo");
        await n.click('#props .regla-estado [data-k="_regla.sinNumero"]'); await n.waitForTimeout(1200);
        await n.click('#props .regla-estado [data-k="_regla.sinToque"]'); await n.waitForTimeout(1500);
        let d = await leer(); const vend = (d.lotesEstados || []).find((e) => e.id === "vendido") || {};
        exige(vend.sinNumero === true && vend.sinToque === true, "las opciones de Vendido no se guardaron: " + JSON.stringify(vend));
        exige(!(await rotulo(n, "Lote 3")) && await rotulo(n, "Lote 4"), "el lote vendido sigue con su número (o se fue el de los demás)");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "lotes-vendidos-editor.png") });
        // también en Fichas técnicas → «Ya vendidos»
        await n.click('#subtabs button:has-text("Fichas técnicas")'); await n.waitForTimeout(1200); await pasarGuias(n);
        exige(await n.isVisible("#lt-reglas-fila") && (await n.getAttribute('#lt-reglas [data-regla="sinNumero"][data-regla-estado="vendido"]', "aria-pressed")) === "true" && (await n.getAttribute('#lt-reglas [data-regla="sinNumero"][data-regla-estado="apartado"]', "aria-pressed")) === "false", "Fichas técnicas no muestra qué estados van sin número");
        await n.click('#lt-reglas [data-regla="sinToque"][data-regla-estado="apartado"]'); await n.waitForTimeout(1200);
        exige(((await leer()).lotesEstados.find((e) => e.id === "apartado") || {}).sinToque === true, "desde Fichas técnicas no se guarda");
        await n.click('#lt-reglas [data-regla="sinToque"][data-regla-estado="apartado"]'); await n.waitForTimeout(1200);
        // los disponibles, transparentes (solo su borde)
        await n.click('#lt-reglas [data-regla="sinRelleno"][data-regla-estado="disponible"]'); await n.waitForTimeout(1200);
        exige(((await leer()).lotesEstados.find((e) => e.id === "disponible") || {}).sinRelleno === true, "«Transparentes» no se guarda");
        // 5) Publicado: el vendido sin rótulo y sin toque; los demás como siempre
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pub = await (await fetch(TOURS + "/" + id + "/proyecto.json")).json();
        exige((pub.lotesEstados.find((e) => e.id === "vendido") || {}).sinNumero === true && !(pub.lotesEstados.find((e) => e.id === "apartado") || {}).sinToque, "el tour publicado no lleva las opciones de los estados");
        t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(5000);
        const tocables = await t.evaluate(() => document.querySelectorAll(".cp-lote path.con-accion").length), total = (await mzs()).reduce((a, x) => a + x.lotes.length, 0);
        exige(tocables === total - 1, "en el tour el lote vendido se puede tocar (o los demás no): " + tocables + " de " + total);
        exige(!(await rotulo(t, "Lote 3")) && await rotulo(t, "Lote 4"), "en el tour el lote vendido sigue con su número");
        const rellenos = await t.evaluate(() => [...document.querySelectorAll(".cp-lote path")].map((x) => x.style.getPropertyValue("--fo")));
        exige(rellenos.filter((v) => +v === 0).length === total - 1 && rellenos.filter((v) => +v > 0).length === 1, "en el tour los disponibles no quedaron transparentes (y el vendido con su color): " + rellenos.join(","));
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "lotes-vendidos-tour.png") });
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
        // 6) Nacen Solo yo: sin las funciones no salen y lo guardado no se publica
        await nuevoTour(u, "Sin vendidos"); const iu = await idTour(u); await irCapas(u); await pasarGuias(u);
        await dibujarManzana(u, [[700, 600], [1020, 600]], [[700, 780], [1020, 780]]);
        exige(!(await u.$("#mz-unir")), "una cuenta sin la función ve «Unir con otra manzana»");
        await u.locator("#lista li", { hasText: /^\s*Lote 3 ·/ }).first().click(); await u.waitForTimeout(800);
        exige(!(await u.$("#props .regla-estado")), "una cuenta sin la función ve las opciones de los estados");
        const du = (await api(u, "api/tours/" + iu)).d; du.lotesEstados = [{ id: "disponible", nombre: "Disponible", color: "#22B573" }, { id: "apartado", nombre: "Apartado", color: "#F2A900" }, { id: "vendido", nombre: "Vendido", color: "#E5484D", sinNumero: true, sinToque: true }];
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pu = await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json(), vu = (pu.lotesEstados || []).find((e) => e.id === "vendido") || {};
        exige(!vu.sinNumero && !vu.sinToque, "una cuenta sin la función publicó los lotes vendidos sin número");
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        if (t) await t.context().close();
        await u.context().close(); await n.context().close();
      }
    });
    // Rótulos de lotes que se borraban en la compu (reporte de Diego Ponce, Diucas 2027, 23 nov 2026: «se me borran los
    // textos… algunos de una manzana y otros de otra… en celular aparece todo bien, pero en web vuelven a desaparecer»).
    // Al terminar de cargar una tipografía, los rótulos se vuelven a medir; los lotes que en ese momento estaban fuera de la
    // vista (atrás de la cámara) se medían en 0 y su rótulo quedaba borrado hasta volver a tocar una propiedad.
    await paso("Rótulos de los lotes en la compu: al girar, los lotes que estaban atrás también tienen su número (en el editor y en el tour)", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO);
      let t = null;
      try {
        await nuevoTour(n, "Rotulos atras"); const id = await idTour(n); await irCapas(n); await n.waitForTimeout(800); await pasarGuias(n);
        await dibujarManzana(n, [[380, 600], [560, 600]], [[380, 720], [560, 720]]);
        await dibujarManzana(n, [[700, 600], [1020, 600]], [[700, 780], [1020, 780]]);
        // La copia de una manzana atrás de la cámara (lotes 51 a 60), y todos con una tipografía de Google
        const d = (await api(n, "api/tours/" + id)).d, esf = Object.keys(d.capas)[0], L = d.capas[esf];
        const base = L.filter((c) => c.lote && c.deManzana).slice(0, 10);
        exige(base.length === 10, "no se dibujaron los lotes");
        const atras = base.map((c, i) => { const x = JSON.parse(JSON.stringify(c)); x.id = "atras" + i; delete x.deManzana; delete x.iManzana; x.puntos = x.puntos.map(([y, p]) => [y + Math.PI, p]); x.lote.numero = String(51 + i); x.lote.manzana = "9"; x.nombre = "Lote " + (51 + i); return x; });
        d.capas[esf] = L.concat(atras);
        Object.values(d.capas).flat().forEach((c) => { if (c.lote) c.lote.fuente = "Montserrat"; });
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se guardó el tour");
        // ¿Cuántos rótulos «Lote 5x» se ven en pantalla, con tamaño?
        const visibles = (p) => p.evaluate(() => [...document.querySelectorAll(".lt-planos .lt-p.nom")].filter((e) => {
          if (!/^Lote 5\d|^Lote 60/.test(e.textContent.trim()) || getComputedStyle(e).display === "none" || getComputedStyle(e).visibility === "hidden") return false;
          const r = e.getBoundingClientRect(); return r.width > 3 && r.height > 3 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
        }).length);
        const girar = async (p, x, y, veces) => { for (let k = 0; k < veces; k++) { await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 20; i++) { await p.mouse.move(x - i * 30, y); await p.waitForTimeout(16); } await p.mouse.up(); await p.waitForTimeout(300); } };
        // Tour publicado
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(5000);
        exige((await visibles(t)) === 0, "los lotes de atrás ya se veían al abrir (la prueba no los puso atrás)");
        let vistos = 0;
        for (let k = 0; k < 8 && vistos < 10; k++) { await girar(t, 1200, 300, 1); await t.waitForTimeout(700); vistos = Math.max(vistos, await visibles(t)); }
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "rotulos-atras-tour.png") });
        exige(vistos >= 8, "en el tour, al girar, los lotes que estaban atrás no tienen su número: se ven " + vistos + " de 10");
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
        // Editor: recargar (la tipografía vuelve a cargar) y girar con la barra espaciadora
        await n.reload(); await n.waitForTimeout(2500); await irCapas(n); await n.waitForTimeout(1500); await pasarGuias(n);
        vistos = 0;
        for (let k = 0; k < 8 && vistos < 10; k++) { await n.keyboard.down("Space"); await girar(n, 1060, 300, 1); await n.keyboard.up("Space"); await n.waitForTimeout(700); vistos = Math.max(vistos, await visibles(n)); }
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "rotulos-atras-editor.png") });
        exige(vistos >= 8, "en el editor, al girar, los lotes que estaban atrás no tienen su número: se ven " + vistos + " de 10");
        exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      } finally {
        if (t) await t.context().close();
        await n.context().close();
      }
    });
    // Narración en el celular (Amar, 22 nov 2026, con una captura de Vista del Tezal en su iPhone: «se encima en todo y es
    // demasiado invasiva en su versión móvil»). En el celular la pastilla va chica y abajo, sin tapar la leyenda, los
    // botones ni la barra de esferas, en las 5 plantillas.
    await paso("Interfaz en el celular: nada se encima ni se sale de la pantalla y la narración deja aire arriba de la barra (5 plantillas × 4 teléfonos, con el diseño de Vista del Tezal: 4 esferas, logo, nombre largo, música, zoom, piloto, leyenda; antes, durante y después de la voz)", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const n = await pagina(DUENO);
      try {
        await nuevoTour(n, "VISTA DEL TEZAL"); const id = await idTour(n);
        await otraEsfera(n, "Mirador", "#9bd", "#a86"); await otraEsfera(n, "Calle principal", "#8ac", "#b97"); await otraEsfera(n, "Acceso", "#7ab", "#a75");
        await irCapas(n); await n.waitForTimeout(800); await pasarGuias(n);
        await dibujarManzana(n, [[480, 640], [1000, 640]], [[460, 820], [1020, 820]]);
        const sube = (ruta, b) => n.evaluate(([i, r, b]) => fetch("api/tours/" + i + "/f/" + r, { method: "PUT", headers: { "content-type": "audio/wav" }, body: new Uint8Array(b) }).then((x) => x.status), [id, ruta, [...b]]);
        exige((await sube("archivos/voz-cel.wav", wavPrueba(8))) === 200 && (await sube("archivos/musica-cel.wav", wavPrueba(20))) === 200, "no se pudieron subir la voz y la música");
        const texto = "Lotes habitacionales de 500 metros cuadrados, con espectacular vista a las montañas, a cinco minutos de la playa y con todos los servicios.";
        const medir = (cel) => cel.evaluate(() => {
          const W = innerWidth, H = innerHeight, op = (e) => { let o = 1; for (let x = e; x && x !== document.body; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o; };
          // lo que se ve de cada cosa: recortado por los contenedores con scroll (la fila de esferas del Dock, por ejemplo)
          const ve = (e) => {
            const st = getComputedStyle(e); if (st.display === "none" || st.visibility === "hidden" || op(e) < 0.05) return null;
            const r = e.getBoundingClientRect(); let b = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, recortado = false;
            for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const s2 = getComputedStyle(x); if (s2.overflowX !== "visible" || s2.overflowY !== "visible") { const c = x.getBoundingClientRect(); if (s2.overflowX !== "visible") { b.left = Math.max(b.left, c.left); b.right = Math.min(b.right, c.right); } if (s2.overflowY !== "visible") { b.top = Math.max(b.top, c.top); b.bottom = Math.min(b.bottom, c.bottom); } recortado = true; } }
            b.width = b.right - b.left; b.height = b.bottom - b.top; b.recortado = recortado;
            return b.width >= 4 && b.height >= 4 && b.width * b.height < W * H * 0.3 ? b : null;
          };
          const nom = (e) => (typeof e.className === "string" && e.className ? e.className.split(" ")[0] : e.tagName.toLowerCase()) + "«" + (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 16) + "»";
          const util = [...document.querySelectorAll("#pv-ui *")].filter((e) => !e.closest(".son-pide") && (e.matches("button, a, .sk-btn, .sk-leyenda, .sk-pil, .nr, .b-brujula, h2, [data-txt]") || [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()))).map((e) => [e, ve(e)]).filter(([, b]) => b);
          const malos = [], fuera = [];
          util.forEach(([e, b]) => { if (b.left < -1 || b.top < -1 || b.right > W + 1 || b.bottom > H + 1) fuera.push(nom(e)); });
          for (let i = 0; i < util.length; i++) for (let k = i + 1; k < util.length; k++) {
            const [a, r] = util[i], [c, b] = util[k];
            if (a.contains(c) || c.contains(a)) continue;
            const ix = Math.min(r.right, b.right) - Math.max(r.left, b.left), iy = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
            if (ix > 3 && iy > 3) malos.push(nom(a) + " con " + nom(c));
          }
          // aire entre la narración y lo que tiene abajo (lo que cae debajo de ella, en su mismo ancho)
          const nrE = document.querySelector("#pv-ui .nr"), nr = nrE.getBoundingClientRect();
          let aire = 999;
          util.forEach(([e, b]) => { if (nrE.contains(e) || e.contains(nrE) || b.top < nr.top) return; if (Math.min(nr.right, b.right) - Math.max(nr.left, b.left) > 3) aire = Math.min(aire, Math.round(b.top - nr.bottom)); });
          return { malos: [...new Set(malos)].slice(0, 6), fuera: [...new Set(fuera)].slice(0, 6), aire, nrAlto: Math.round(nr.height), nrArriba: Math.round(nr.top), H };
        });
        const fallas = [];
        for (const pl of ["cine", "desarrollo", "dock", "brujula", "interior"]) {
          const d = (await api(n, "api/tours/" + id)).d;
          d.proyecto.vozTour = { archivo: "archivos/voz-cel.wav", nombre: "voz", duracion: 8, texto };
          d.proyecto.musica = Object.assign({}, d.proyecto.musica, { archivo: "archivos/musica-cel.wav", nombre: "musica.wav", volumen: 0.5, repetir: true, preguntar: false });
          d.skin = Object.assign({}, d.skin, { plantilla: pl, acento: "#FFFFFF", panel: "#111111", opacidad: 0.6, radio: 14, nombre: true, neutro: true, cta: { mostrar: true, texto: "Agendar visita", enlace: "https://wa.me/5214770000000" },
            extra: { numero: true, brujula: true, ruta: true, leyenda: true, leyendaCantidad: true }, botones: { pantalla: true, musica: true, zoom: true, piloto: true, limpiar: true } });
          exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200 && (await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, pl + ": no se pudo publicar");
          for (const tel of ["iPhone SE", "iPhone 13", "iPhone 15 Pro Max", "Pixel 7"]) {
            const cel = await (await navegador.newContext(Object.assign({}, devices[tel]))).newPage();
            cel.errs = []; cel.on("pageerror", (e) => cel.errs.push(e.message));
            try {
              const caso = pl + " · " + tel;
              await cel.goto(TOURS + "/" + id + "/?p=" + pl); await cel.waitForTimeout(4000);
              if (await cel.$(".son-pide button")) await cel.tap(".son-pide button");
              await cel.waitForSelector("#pv-ui .nr:not([hidden])", { timeout: 15000 });
              // el aviso del piloto al terminar («Repetir recorrido»), como lo ve el cliente
              await cel.evaluate(() => document.querySelectorAll("#pv-ui [data-piloto]").forEach((p) => { p.hidden = false; p.classList.add("fin"); const t = [...p.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()); if (t) t.textContent = "Repetir recorrido"; }));
              const revisa = async (cuando) => {
                await cel.waitForTimeout(1800); // la narración se vuelve a acomodar sola
                const m = await medir(cel);
                if (m.malos.length) fallas.push(caso + " (" + cuando + "): se enciman " + m.malos.join(", "));
                if (m.fuera.length) fallas.push(caso + " (" + cuando + "): se sale de la pantalla " + m.fuera.join(", "));
                if (m.aire < 10) fallas.push(caso + " (" + cuando + "): la narración queda pegada a lo de abajo (" + m.aire + " px)");
                if (!(m.nrAlto <= 96 && m.nrArriba > m.H * 0.4)) fallas.push(caso + " (" + cuando + "): la narración no va chica y abajo " + JSON.stringify(m).slice(-60));
                if (process.env.CAPTURAS && (tel === "iPhone 13" || pl === "brujula")) await cel.screenshot({ path: path.join(process.env.CAPTURAS, "cel-" + pl + "-" + tel.replace(/\s+/g, "") + "-" + cuando + ".png") });
              };
              if (await cel.$("#pv-ui .nr.espera")) await revisa("antes");
              if (await cel.$("#pv-ui .nr.espera")) await cel.tap("#pv-ui [data-voz]");
              await cel.waitForSelector("#pv-ui .nr.sonando", { timeout: 6000 });
              await revisa("durante");
              await cel.waitForSelector("#pv-ui .nr.chica", { timeout: 12000 });
              await revisa("despues");
              if (cel.errs.length) fallas.push(caso + ": errores " + cel.errs.join(" | ").slice(0, 120));
            } finally { await cel.context().close(); }
          }
        }
        if (fallas.length) console.log("    " + fallas.join("\n    "));
        exige(!fallas.length, fallas.length + " fallas: " + fallas.slice(0, 3).join(" · "));
      } finally {
        await n.context().close();
      }
    });
    // Equipo (Amar, 22 nov 2026: «¿hay forma de poder trabajar en equipo un tour que yo ya estoy trabajando?»)
    await paso("Equipo (sale Solo Desarrollos): el dueño invita por correo; la otra cuenta ve el tour en «Compartidos contigo», lo edita, publica y crea voces con las letras del dueño; uno edita a la vez y el otro solo ve hasta que se libera", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const SOCIO = "socio-equipo@prueba.mx", n = await pagina(DUENO), s2 = await pagina(SOCIO), otra = await pagina("sin-equipo@prueba.mx");
      try {
        await nuevoTour(n, "Equipo Lomas"); const id = await idTour(n);
        // 1) Proyecto → General → Equipo: invitar por correo
        await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(600); await n.click('#subtabs button:has-text("General")'); await n.waitForTimeout(1200); await pasarGuias(n);
        exige(await n.isVisible("#p-equipo #eq-invitar"), "el dueño no ve «Equipo» con el campo para invitar");
        await n.fill("#eq-invitar input", "correo-malo"); await n.click("#eq-invitar button"); await n.waitForTimeout(800);
        exige(!(await n.$("#p-equipo .eq-lista")), "aceptó un correo inválido");
        await n.fill("#eq-invitar input", SOCIO.toUpperCase()); await n.click("#eq-invitar button"); await n.waitForTimeout(1500);
        exige((await n.textContent("#p-equipo .eq-lista")).includes(SOCIO), "el correo invitado no sale en el equipo");
        let r = await api(n, "api/tours/" + id + "/equipo", J("POST", { email: DUENO }));
        exige(r.s === 400, "el dueño se pudo invitar a sí mismo");
        // 2) La otra cuenta: «Compartidos contigo», lo abre, lo edita y se guarda en el tour del dueño (el dueño ya salió del tour)
        await n.goto(ESTUDIO + "/"); await n.waitForTimeout(1500);
        await s2.reload(); await s2.waitForTimeout(2500); await cerrarAnuncio(s2);
        exige(/Compartidos contigo/.test(await s2.textContent("#tours")) && await s2.isVisible('#tours .card.compartido[data-tour="' + id + '"]'), "la cuenta invitada no ve el tour en «Compartidos contigo»");
        exige(/de dueno/.test(await s2.textContent('#tours .card.compartido[data-tour="' + id + '"]')), "la tarjeta no dice de quién es el tour");
        await s2.click('#tours .card.compartido[data-tour="' + id + '"]'); await s2.waitForTimeout(3500); await pasarGuias(s2);
        await s2.click('#nav button:has-text("Proyecto")'); await s2.waitForTimeout(600); await s2.click('#subtabs button:has-text("General")'); await s2.waitForTimeout(1500);
        exige(await s2.isVisible("#p-equipo") && /Este tour es de/.test(await s2.textContent("#p-equipo")) && !(await s2.$("#eq-invitar")) && await s2.isVisible("[data-eq-salir]"), "el socio no ve de quién es el tour, o puede invitar");
        await s2.fill("#p-nombre", "Equipo Lomas (socio)"); await s2.press("#p-nombre", "Tab"); await s2.waitForTimeout(2500);
        exige((await api(n, "api/tours/" + id)).d.proyecto.nombre === "Equipo Lomas (socio)", "el cambio del socio no quedó en el tour del dueño");
        exige((await s2.evaluate((u) => fetch(u).then((x) => x.status), "t/" + id + "/proyecto.json")) === 200, "el socio no puede abrir los archivos del tour");
        // trabaja con la licencia del dueño: en el tour compartido no le sale la marca de agua de su cuenta de prueba
        await s2.click('#nav button:has-text("Publicar")'); await s2.waitForTimeout(1500); await pasarGuias(s2);
        exige(!(await s2.isVisible(".pub-revision")), "en el tour compartido al socio le sale la marca de agua de su cuenta de prueba");
        // el socio no borra el tour ni invita
        exige((await api(s2, "api/tours/" + id, { method: "DELETE" })).s === 403 && (await api(s2, "api/tours/" + id + "/equipo", J("POST", { email: "x@prueba.mx" }))).s === 403, "el socio pudo borrar el tour o invitar");
        // 3) Uno edita a la vez: el socio lo tiene abierto; el dueño llega y solo ve
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(3500); await cerrarAnuncio(n);
        await n.waitForSelector("#eq-banda:not([hidden])", { timeout: 15000 });
        exige(/socio-equipo está editando este tour/.test(await n.textContent("#eq-banda")), "al dueño no le dice quién está editando: " + (await n.textContent("#eq-banda")));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "equipo-solo-ver.png") });
        const d0 = (await api(n, "api/tours/" + id)).d; d0.proyecto.nombre = "Cambio del dueño";
        r = await api(n, "api/tours/" + id, J("PUT", d0));
        exige(r.s === 409 && /está editando/.test(r.d.error), "el servidor aceptó el cambio del dueño mientras el socio editaba: " + r.s);
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 409, "se pudo publicar mientras otra persona editaba");
        await n.fill("#p-nombre", "No se debe guardar").catch(() => {}); await n.waitForTimeout(1500);
        exige((await api(s2, "api/tours/" + id)).d.proyecto.nombre === "Equipo Lomas (socio)", "lo que movió el dueño en «solo ver» se guardó encima del trabajo del socio");
        // el socio cierra su pestaña: se libera y al dueño se le abre solo con los cambios del socio
        await s2.goto(ESTUDIO + "/"); await s2.waitForTimeout(1500);
        await n.waitForFunction(() => document.getElementById("eq-banda").hidden, null, { timeout: 25000 });
        await n.waitForTimeout(4000); await cerrarAnuncio(n);
        exige(!(await n.isVisible("#eq-banda")), "al liberarse, al dueño le sigue saliendo «está editando»");
        const d1 = (await api(n, "api/tours/" + id)).d; d1.proyecto.nombre = "Ya edita el dueño";
        exige((await api(n, "api/tours/" + id, J("PUT", d1))).s === 200, "ya libre, el dueño no pudo guardar");
        // 4) Con el tour a la vista, el dueño lo aparta; si se va a otra pestaña lo suelta al momento y el socio publica
        // (Amar: «no puede publicar cambios mi colega», con el estudio abierto en otra pestaña)
        exige((await api(s2, "api/tours/" + id + "/publicar", { method: "POST" })).s === 409, "con el dueño editando, el socio pudo publicar");
        const vista = (p, v) => p.evaluate((x) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, v);
        await vista(n, "hidden"); await n.waitForTimeout(1500);
        r = await api(s2, "api/tours/" + id + "/publicar", { method: "POST" });
        exige(r.s === 200 && (await (await fetch(TOURS + "/" + id + "/proyecto.json")).json()).proyecto.marcaMozari === false, "con el estudio del dueño en otra pestaña, el socio no pudo publicar con la licencia del dueño: " + r.s);
        await vista(n, "visible"); await n.waitForTimeout(2000);
        exige((await api(s2, "api/tours/" + id + "/publicar", { method: "POST" })).s === 409, "al regresar a la pestaña, el dueño no volvió a apartar el tour");
        await n.goto(ESTUDIO + "/"); await n.waitForTimeout(1500);
        // sus propios tours van con su propia cuenta (de prueba: con marca de agua hasta que compre su licencia)
        await s2.goto(ESTUDIO + "/"); await s2.waitForTimeout(2000); await cerrarAnuncio(s2);
        await nuevoTour(s2, "Del socio"); await s2.click('#nav button:has-text("Publicar")'); await s2.waitForTimeout(1500); await pasarGuias(s2);
        exige(await s2.isVisible(".pub-revision") && /marca de agua/.test(await s2.textContent(".pub-revision")), "en su propio tour el socio no ve que sale con marca de agua (debe usar su propia licencia)");
        // 5) Salir del equipo / quitarlo: ya no lo ve ni lo abre
        r = await api(n, "api/tours/" + id + "/equipo/" + encodeURIComponent(SOCIO), { method: "DELETE" });
        exige(r.s === 200 && !r.d.miembros.length, "el dueño no pudo quitar al socio");
        exige((await api(s2, "api/tours/" + id)).s === 404 && !((await api(s2, "api/tours")).d.compartidos || []).length, "quitado del equipo, el socio todavía abre el tour o lo ve en su lista");
        // 6) Nace Solo yo: una cuenta sin la función no ve «Equipo» ni puede invitar
        await nuevoTour(otra, "Sin equipo"); const io = await idTour(otra);
        await otra.click('#nav button:has-text("Proyecto")'); await otra.waitForTimeout(600); await otra.click('#subtabs button:has-text("General")'); await otra.waitForTimeout(1200);
        exige(!(await otra.isVisible("#p-equipo")), "una cuenta sin la función ve «Equipo»");
        exige((await api(otra, "api/tours/" + io + "/equipo", J("POST", { email: SOCIO }))).s === 403, "una cuenta sin la función pudo invitar");
        // 7) Borrar el tour lo quita también de «Compartidos contigo»
        exige((await api(n, "api/tours/" + id + "/equipo", J("POST", { email: SOCIO }))).s === 200 && ((await api(s2, "api/tours")).d.compartidos || []).length === 1, "no se pudo volver a invitar");
        exige((await api(n, "api/tours/" + id, { method: "DELETE" })).s === 200 && !((await api(s2, "api/tours")).d.compartidos || []).length, "al borrar el tour le sigue saliendo al socio");
        // 8) Sale «Solo Desarrollos» (Amar, 23 nov 2026): con licencia Desarrollos sí; Pro y cuenta de prueba no
        await n.click('#nav button:has-text("Mis Tours")'); await n.waitForTimeout(900); await n.click("#ver-cuentas"); await n.waitForTimeout(900);
        await n.click('[data-dueno="laboratorio"]'); await n.waitForSelector('[data-lab="equipo"] [data-lab-modo="desarrollos"]', { timeout: 8000 });
        await n.click('[data-lab="equipo"] [data-lab-modo="desarrollos"]'); await n.waitForTimeout(1500);
        exige((await n.getAttribute('[data-lab="equipo"] [data-lab-modo="desarrollos"]', "aria-pressed")) === "true" && /Anunciarla a Desarrollos/.test(await n.textContent('[data-lab="equipo"]')), "el panel no deja Equipo en «Solo Desarrollos» o no ofrece anunciarla a Desarrollos");
        const modoLab = async (k) => (((await api(n, "api/admin/laboratorio")).d.funciones || []).find((f) => f.clave === k) || {}).modo;
        exige((await modoLab("equipo")) === "desarrollos", "«Solo Desarrollos» no se guardó");
        exige(await n.isVisible('[data-lab="equipo"] [data-lab-correos]'), "en «Solo Desarrollos» el panel no deja poner probadores además");
        const vozAntes = await modoLab("voz-ia"); await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: "todos" })); // como en producción: las voces, para todos
        const sello = Date.now(), cDes = "des-equipo-" + sello + "@prueba.mx", cPro = "pro-equipo-" + sello + "@prueba.mx", SOC2 = "socio2-" + sello + "@prueba.mx";
        const pDes = await pagina(cDes), pPro = await pagina(cPro), pSoc = await pagina(SOC2);
        try {
          await pDes.waitForTimeout(1500);
          const cuentas = (await api(n, "api/admin/cuentas")).d.cuentas || [], uidDe = (c) => (cuentas.find((x) => x.email === c) || {}).uid;
          for (const [c, plan] of [[cDes, "desarrollos"], [cPro, "pro"]]) exige((await api(n, "api/admin/cuentas/" + uidDe(c), J("PUT", { plan }))).s === 200, "no se pudo poner la cuenta en " + plan);
          const lab = async (p) => (await api(p, "api/yo")).d.lab || [];
          exige((await lab(pDes)).includes("equipo") && !(await lab(pPro)).includes("equipo") && !(await lab(pSoc)).includes("equipo"), "«Solo Desarrollos»: Equipo debe estar solo en la cuenta Desarrollos");
          // Probadores además de Desarrollos (Amar, 4 dic 2026: Maquetas a los de Desarrollos y a sus testers): la lista se suma
          exige((await api(n, "api/admin/laboratorio/equipo", J("PUT", { probadores: [SOC2] }))).s === 200 && (await modoLab("equipo")) === "desarrollos", "no se pudo poner probadores en «Solo Desarrollos»");
          exige((await lab(pSoc)).includes("equipo") && (await lab(pDes)).includes("equipo") && !(await lab(pPro)).includes("equipo"), "en «Solo Desarrollos» el probador no recibe la función, o la recibe quien no está en la lista");
          exige((await api(n, "api/admin/laboratorio/equipo", J("PUT", { probadores: [] }))).s === 200 && !(await lab(pSoc)).includes("equipo"), "al quitar al probador de «Solo Desarrollos» sigue con la función");
          await nuevoTour(pPro, "Equipo Pro"); const idP = await idTour(pPro);
          exige((await api(pPro, "api/tours/" + idP + "/equipo", J("POST", { email: SOC2 }))).s === 403, "una cuenta Pro pudo invitar a su equipo");
          await pDes.reload(); await pDes.waitForTimeout(2500); await cerrarAnuncio(pDes);
          await nuevoTour(pDes, "Equipo Desarrollos"); const idD = await idTour(pDes);
          await pDes.click('#nav button:has-text("Proyecto")'); await pDes.waitForTimeout(600); await pDes.click('#subtabs button:has-text("General")'); await pDes.waitForTimeout(1500);
          let vistos = []; for (let i = 0, quieto = 0; i < 20 && quieto < 4; i++) { await pDes.waitForTimeout(600); if (await pDes.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await pDes.textContent(".guia-tarjeta")); await pDes.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; }
          exige(vistos.some((x) => /trabaja un tour en equipo/.test(x)), "a la cuenta Desarrollos no le salió el mini tutorial de Equipo: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
          await pDes.fill("#eq-invitar input", SOC2); await pDes.click("#eq-invitar button"); await pDes.waitForTimeout(1500);
          exige((await pDes.textContent("#p-equipo .eq-lista")).includes(SOC2), "la cuenta Desarrollos no pudo invitar");
          // Una persona por tour (Amar, 4 dic 2026: «si no, entre 5 pueden comprar una licencia»): ya no sale el campo y no deja otra
          const OTRA = "otra-eq-" + sello + "@prueba.mx", OTRA2 = "otra2-eq-" + sello + "@prueba.mx";
          let r2 = await api(pDes, "api/tours/" + idD + "/equipo", J("POST", { email: OTRA }));
          exige(r2.s === 400 && /una sola persona/.test((r2.d && r2.d.error) || "") && !(await pDes.$("#p-equipo #eq-invitar")) && /una persona por tour/.test(await pDes.textContent("#p-equipo")) && !(await pDes.$("#eq-extra")), "deja invitar a una segunda persona al mismo tour, sigue el campo para invitar, o sin la función sale «Agregar otra persona»: " + r2.s);
          // Persona extra (Laboratorio «equipo-extra», $1,990 pago único): con el equipo lleno sale «Agregar otra persona»; al pagar entra una más, en todos sus tours
          exige((await modoLab("equipo-extra")) === "yo", "«Personas extra en el equipo» no nace «Solo yo» en el Laboratorio");
          exige((await api(n, "api/admin/laboratorio/equipo-extra", J("PUT", { modo: "probadores", probadores: [cDes] }))).s === 200, "no se pudo dar «equipo-extra» a la cuenta Desarrollos");
          await pDes.reload(); await pDes.waitForTimeout(2500); await cerrarAnuncio(pDes);
          await pDes.click('#nav button:has-text("Proyecto")'); await pDes.waitForTimeout(600); await pDes.click('#subtabs button:has-text("General")'); await pDes.waitForTimeout(1500);
          let vistosX = []; for (let i = 0, quieto = 0; i < 20 && quieto < 4; i++) { await pDes.waitForTimeout(600); if (await pDes.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistosX.push(await pDes.textContent(".guia-tarjeta")); await pDes.click('.guia-tarjeta [data-guia="seguir"]').catch(() => {}); } else quieto++; }
          exige(vistosX.some((x) => /una persona más en tu equipo/i.test(x)), "no salió el mini tutorial de la persona extra: " + vistosX.map((x) => x.slice(0, 40)).join(" | "));
          exige(await pDes.isVisible('#eq-extra [data-comprar="equipo"]'), "con el equipo lleno no sale «Agregar otra persona»");
          if (process.env.CAPTURAS) await pDes.screenshot({ path: path.join(process.env.CAPTURAS, "equipo-extra.png") });
          await pDes.click('#eq-extra [data-comprar="equipo"]'); await pDes.waitForSelector("#dlg-pago[open]", { timeout: 5000 }); await pDes.waitForTimeout(800);
          exige(/Una persona más en tu equipo/.test(await pDes.textContent("#dlg-pago")) && /Pagar (\$1,990 con|\$119 USD con)/.test(await pDes.textContent("#dlg-pago [data-dp-pagar]")), "la ventana de pago no ofrece la persona extra por $1,990: " + (await pDes.textContent("#dlg-pago")).slice(0, 160));
          if (process.env.CAPTURAS) await pDes.screenshot({ path: path.join(process.env.CAPTURAS, "equipo-extra-pago.png") });
          await pDes.click("#dlg-pago [data-dp-pagar]");
          await pDes.waitForFunction(() => /Ya puedes invitar a una persona más/.test((document.querySelector("#dlg-pago[open]") || {}).textContent || ""), null, { timeout: 20000 });
          r2 = await api(pDes, "api/tours/" + idD + "/equipo", J("POST", { email: OTRA }));
          exige(r2.s === 200 && r2.d.miembros.length === 2 && r2.d.max === 2 && r2.d.extra === 1, "con el lugar comprado no pudo invitar a otra persona: " + r2.s + " " + JSON.stringify(r2.d).slice(0, 160));
          exige((await api(pDes, "api/tours/" + idD + "/equipo", J("POST", { email: OTRA2 }))).s === 400, "con un lugar comprado dejó invitar a una tercera persona");
          exige(((await api(n, "api/pagos/admin?dias=1")).d.pagos || []).some((x) => x.email === cDes && x.plan === "equipo" && x.estado === "aprobado"), "la persona extra no sale en el Panel de dueño → Pagos");
          await api(pDes, "api/tours/" + idD + "/equipo/" + encodeURIComponent(OTRA), { method: "DELETE" });
          await api(n, "api/admin/laboratorio/equipo-extra", J("PUT", { modo: "yo", probadores: [] }));
          await pDes.goto(ESTUDIO + "/"); await pDes.waitForTimeout(1500);
          // 9) Voces: en el tour compartido el socio (cuenta de prueba) crea voces con las letras de la licencia del dueño
          const vs = (await api(pSoc, "api/voz?tour=" + idD)).d;
          exige(vs.activo && vs.tope === 12000 && vs.usadas === 0, "en el tour compartido el socio no tiene las letras de voz de la licencia del dueño: " + JSON.stringify({ activo: vs.activo, tope: vs.tope }));
          exige((await api(pSoc, "api/voz")).d.tope === 0 && (await api(pPro, "api/voz?tour=" + idD)).d.tope === 5000, "fuera del tour compartido cada quien debe ver las letras de su propia cuenta");
          await pSoc.goto(ESTUDIO + "/#t=" + idD); await pSoc.reload(); await pSoc.waitForTimeout(3000); await cerrarAnuncio(pSoc); await pasarGuias(pSoc);
          await pSoc.click('#nav button:has-text("Interfaz")'); await pSoc.waitForTimeout(1500);
          for (let i = 0; i < 8; i++) { await pSoc.waitForTimeout(500); if (await pSoc.isVisible(".guia-tarjeta").catch(() => false)) await pSoc.click('.guia-tarjeta [data-guia="seguir"]'); }
          await pSoc.click("#sk-voz-crear"); await pSoc.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
          exige(!/vienen con las licencias/.test(await pSoc.textContent("#vz-saldo")), "en el tour compartido al socio le dice que las voces vienen con las licencias: " + (await pSoc.textContent("#vz-saldo")));
          const frase = "Bienvenidos a este desarrollo, aquí cada lote tiene vista abierta.";
          await pSoc.fill('#dlg-voz [data-vz-campo="texto"]', frase); await pSoc.waitForTimeout(200);
          await pSoc.click('#dlg-voz [data-vz="audio"]'); await pSoc.waitForSelector("#vz-listo", { timeout: 15000 });
          if (process.env.CAPTURAS) await pSoc.screenshot({ path: path.join(process.env.CAPTURAS, "equipo-socio-voz.png") });
          exige((await api(pDes, "api/voz?tour=" + idD)).d.usadas === frase.length && (await api(pDes, "api/voz?tour=" + idD)).d.creadas === 1, "la voz del socio no se descontó de la licencia del dueño");
          exige((await api(pSoc, "api/voz")).d.usadas === 0, "la voz del tour compartido se le descontó al socio");
          let vozGuardada = ""; for (let i = 0; i < 16 && !vozGuardada; i++) { await pSoc.waitForTimeout(500); vozGuardada = ((await api(pDes, "api/tours/" + idD)).d.proyecto.vozTour || {}).archivo || ""; }
          exige(/^archivos\/voz-/.test(vozGuardada), "la voz que creó el socio no quedó en el tour del dueño");
          exige(!pDes.errs.length && !pPro.errs.length && !pSoc.errs.length, "errores: " + pDes.errs.concat(pPro.errs, pSoc.errs).join(" | ").slice(0, 200));
        } finally {
          await api(n, "api/admin/laboratorio/equipo", J("PUT", { modo: "yo", probadores: [] })); await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: vozAntes || "yo" }));
          await api(n, "api/admin/laboratorio/equipo-extra", J("PUT", { modo: "yo", probadores: [] }));
          await pDes.context().close(); await pPro.context().close(); await pSoc.context().close();
        }
        exige(!n.errs.length && !s2.errs.length, "errores en el estudio: " + n.errs.concat(s2.errs).join(" | ").slice(0, 200));
      } catch (e) {
        if (process.env.CAPTURAS) for (const [k, p] of [["dueno", n], ["socio", s2], ["otra", otra]]) await p.screenshot({ path: path.join(process.env.CAPTURAS, "equipo-falla-" + k + ".png") }).catch(() => {});
        throw e;
      } finally {
        await otra.context().close(); await s2.context().close(); await n.context().close();
      }
    });
    // Vista previa en celular (pedido de Emanuel, 19 nov 2026: «en el botón de vista previa, que se pueda seleccionar la vista 16:9 y la
    // 9:16, para que uno pueda visualizar y revisar con el audio y todo completo»).
    await paso("Vista previa en celular (Laboratorio, nace Solo yo): el botón del teléfono abre el tour en 9:16 con su interfaz vertical y de ahí se cambia a compu", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const mide = (p) => p.evaluate(() => { const pv = document.querySelector("#previa"), r = pv.getBoundingClientRect(), c = document.querySelector("#pv-stage canvas").getBoundingClientRect(), f = document.querySelector("#previa-fondo"); return { w: r.width, h: r.height, x: r.x, cw: c.width, ch: c.height, v: document.querySelector("#pv-ui").classList.contains("sk--v"), cel: pv.classList.contains("cel"), fondo: !!f && !f.hidden, alto: innerHeight, ancho: innerWidth }; });
      const correoU = "sin-previa-cel@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      try {
        await nuevoTour(n, "Previa celular");
        exige(await n.isVisible("#abrir-previa-cel"), "el dueño no ve el botón de vista previa en celular");
        await n.click("#abrir-previa-cel"); await n.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await n.waitForSelector("#pv-carga", { state: "hidden", timeout: 20000 }); await n.waitForTimeout(800);
        let m = await mide(n);
        exige(m.cel && m.fondo && m.v, "la vista previa no abrió en celular con la interfaz vertical: " + JSON.stringify(m));
        exige(Math.abs(m.w / m.h - 390 / 844) < 0.01 && m.h <= m.alto - 60 && m.h > m.alto * 0.7 && Math.abs(m.x + m.w / 2 - m.ancho / 2) < 3, "el teléfono no queda centrado y completo en la pantalla, en 9:16: " + JSON.stringify(m));
        exige(Math.abs(m.cw / m.ch - 390 / 844) < 0.02 && Math.abs(m.cw - m.w) < 3, "la esfera no llena el teléfono: " + JSON.stringify(m));
        exige((await n.getAttribute('#previa-fondo [data-pv-forma="v"]', "aria-pressed")) === "true" && /Compu 16:9/.test(await n.textContent('#previa-fondo [data-pv-forma="h"]')), "arriba no está el cambio entre compu y celular");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "previa-celular.png") });
        // de ahí mismo se cambia a compu: la vista previa de siempre, a pantalla completa
        await n.click('#previa-fondo [data-pv-forma="h"]'); await n.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await n.waitForTimeout(1500);
        m = await mide(n);
        exige(!m.cel && !m.fondo && !m.v && Math.abs(m.w - m.ancho) < 2 && Math.abs(m.h - m.alto) < 2, "«Compu 16:9» no regresó a la vista previa completa: " + JSON.stringify(m));
        await n.keyboard.press("Escape"); await n.waitForTimeout(500);
        exige(await n.isHidden("#previa"), "no se cerró la vista previa");
        // el botón de siempre sigue abriendo en compu; y en celular la X de afuera también cierra
        await n.click("#abrir-previa"); await n.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await n.waitForTimeout(800);
        exige(!(await mide(n)).cel, "«Vista previa» ya no abre en compu");
        await n.keyboard.press("Escape"); await n.waitForTimeout(400);
        await n.click("#abrir-previa-cel"); await n.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await n.waitForTimeout(800);
        await n.click("#previa-fondo .pv-salir"); await n.waitForTimeout(500);
        exige(await n.isHidden("#previa") && await n.isHidden("#previa-fondo"), "la X de afuera no cierra la vista previa en celular");
        // nace Solo yo; a quien se le da, le sale su tutorial en Interfaz
        await nuevoTour(u, "Sin previa cel"); const iu = await idTour(u);
        exige(!(await u.isVisible("#abrir-previa-cel")), "una cuenta normal ya ve la vista previa en celular (debe nacer Solo yo)");
        exige((await api(n, "api/admin/laboratorio/previa-celular", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        await u.goto(ESTUDIO + "/#t=" + iu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await u.click('#nav button:has-text("Interfaz")'); await u.waitForTimeout(1500);
        const vistos = await tutoriales(u);
        exige(vistos.some((x) => /Nuevo: vista previa en celular/.test(x)) && await u.isVisible("#abrir-previa-cel"), "con la función no salió su botón o su tutorial: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/previa-celular", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await u.context().close(); await n.context().close();
      }
    });
    // Licencias de alumnos (Amar, 19 nov 2026: «le voy a regalar la licencia durante un año a los alumnos y necesito identificar esas
    // licencias gratuitas, para que no se sumen en el Excel y no tenga un error de matemática»). Y el panel, que con 531 cuentas tardaba 20 s.
    await paso("Panel de dueño → Cuentas: links de regalo por 1 año con su nota; cada licencia dice si es pagada, de regalo, cortesía o de prueba; filtro y Excel sin sumar regalos; las cuentas se leen por partes y se recuerdan", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const cAl = "alumna-regalo@prueba.mx", cCo = "cortesia-lic@prueba.mx", cPr = "prueba-lic@prueba.mx";
      const { planDe } = await import(path.join(RAIZ, "nube", "planes.js")), planDeLic = planDe;
      const n = await pagina(DUENO), al = await pagina(cAl), co = await pagina(cCo), pr = await pagina(cPr);
      try {
        // 1) El dueño crea, en su panel, 2 links de regalo de Desarrollos por 1 año para una generación de alumnos
        await n.click("#ver-cuentas"); await n.waitForSelector('#cuentas [data-dueno="links"]', { timeout: 30000 }); await n.click('#cuentas [data-dueno="links"]'); await n.waitForSelector("#ln-dura", { timeout: 8000 });
        exige(/Para siempre/.test(await n.textContent("#ln-dura")) && /1 año/.test(await n.textContent("#ln-dura")) && (await n.inputValue("#ln-dura")) === "0", "al crear links no se puede elegir cuánto dura la licencia (para siempre o 1 año)");
        await n.fill("#ln-n", "2"); await n.selectOption("#ln-tipo", "des-100"); await n.selectOption("#ln-dura", "12"); await n.fill("#ln-nota", "Alumnos nov 2026"); await n.click("#ln-crear");
        await n.waitForSelector('.links-lote:has-text("Alumnos nov 2026")', { timeout: 10000 });
        exige(/Regalo: Desarrollos por 1 año/.test(await n.textContent('.links-lote:has-text("Alumnos nov 2026")')), "el lote de links no dice que la licencia dura 1 año");
        const cs = ((await api(n, "api/admin/cupones")).d.cupones || []).filter((c) => c.nota === "Alumnos nov 2026");
        exige(cs.length === 2 && cs.every((c) => c.meses === 12 && c.pct === 100), "los links no quedaron por 1 año: " + JSON.stringify(cs).slice(0, 200));
        // 2) La alumna lo canjea: Desarrollos que vence en un año (no para siempre)
        let r = await api(al, "api/pagos/canjear", J("POST", { cupon: cs[0].codigo, plan: "desarrollos" }));
        const yo = (await api(al, "api/yo")).d, dias = (new Date(yo.plan.vence) - Date.now()) / 864e5;
        exige(r.s === 200 && yo.plan.id === "desarrollos" && dias > 360 && dias < 370, "el regalo de 1 año no dejó la licencia con su vencimiento: " + r.s + " " + JSON.stringify(yo.plan).slice(0, 160));
        // Un regalo no es venta: al dueño no le llega el aviso de «Nueva venta»
        await espera(800);
        exige(!(r.d && r.d.ref && fs.readFileSync(path.join(DATOS, "worker-estudio.log"), "utf8").includes("[aviso-venta]") && fs.readFileSync(path.join(DATOS, "worker-estudio.log"), "utf8").split("\n").some((l) => l.includes("[aviso-venta]") && l.includes(r.d.ref))), "el regalo con cupón avisó al dueño como venta");
        // … otra cuenta recibe la licencia a mano (cortesía) y otra se queda de prueba
        const lista = async (tope) => (await api(n, "api/admin/cuentas" + (tope ? "?tope=" + tope : ""))).d;
        let d = await lista();
        for (let i = 0; i < 12 && d.faltan; i++) d = await lista();
        const uidDe = (correo) => (d.cuentas.find((x) => x.email === correo) || {}).uid;
        exige(uidDe(cAl) && uidDe(cCo) && uidDe(cPr), "el panel no trae las cuentas nuevas");
        exige((await api(n, "api/admin/cuentas/" + uidDe(cCo), J("PUT", { plan: "pro" }))).s === 200, "no se pudo poner la cortesía");
        // 3) El servidor recuerda las cuentas: lo que cambió se vuelve a leer (y por partes, si son muchas)
        d = await lista(1);
        exige(d.faltan >= 0 && d.cuentas.length >= 4, "al leer por partes el panel se quedó sin cuentas: " + d.cuentas.length);
        for (let i = 0; i < 40 && d.faltan; i++) d = await lista(1);
        const de = (correo) => d.cuentas.find((x) => x.email === correo) || {};
        exige(d.faltan === 0 && de(cCo).plan === "pro" && de(cCo).cortesia === true && de(cAl).plan === "desarrollos" && !!de(cAl).vence, "después de leer por partes, el panel no trae los cambios: " + JSON.stringify([de(cCo).plan, de(cAl).plan, de(cAl).vence]));
        const pagoAl = (de(cAl).pagos || [])[0] || {};
        exige(pagoAl.metodo === "cupon" && pagoAl.nota === "Alumnos nov 2026" && pagoAl.monto === 0, "el regalo no guardó de quién es: " + JSON.stringify(pagoAl));
        const memo = await lista();
        exige(memo.faltan === 0 && memo.cuentas.length === d.cuentas.length, "la segunda lectura (de memoria) no trae lo mismo");
        // 4) En el panel: cada clase de licencia con su cuenta; los regalos dicen de quién son y cuándo vencen
        await n.click('#cuentas [data-dueno="cuentas"]'); await n.waitForSelector("#lic-fila", { timeout: 30000 });
        const num = async (k) => +(await n.textContent('#lic-fila [data-lic="' + k + '"] b'));
        const antes = { regalo: await num("regalo"), cortesia: await num("cortesia"), prueba: await num("prueba"), pagada: await num("pagada"), todas: await num("") };
        exige(antes.regalo >= 1 && antes.cortesia >= 1 && antes.prueba >= 1 && antes.regalo + antes.cortesia + antes.prueba + antes.pagada === antes.todas, "las clases de licencia no suman todas las cuentas: " + JSON.stringify(antes));
        exige(/De regalo: .*Alumnos nov 2026.*No cuentan como venta/.test(await n.textContent("#lic-grupos")), "no dice de qué grupo son los regalos: " + (await n.textContent("#lic-grupos").catch(() => "")));
        await n.click('#lic-fila [data-lic="regalo"]'); await n.waitForTimeout(600);
        const filas = await n.$$eval("#cuentas table tbody tr", (l) => l.map((t) => t.innerText));
        exige(filas.length === antes.regalo && filas.some((t) => t.includes("alumna-regalo@prueba.mx") && /Regalo/.test(t) && /Alumnos nov 2026/.test(t) && /vence el/.test(t)) && !filas.some((t) => t.includes(cCo) || t.includes(cPr)), "el filtro «De regalo» no deja solo los regalos con su nota y su vencimiento: " + filas.join(" | ").slice(0, 300));
        if (process.env.CAPTURAS) { await n.evaluate(() => document.querySelector("#lic-fila").scrollIntoView({ block: "center" })); await n.screenshot({ path: path.join(process.env.CAPTURAS, "panel-licencias.png") }); }
        await n.click('#lic-fila [data-lic="cortesia"]'); await n.waitForTimeout(600);
        exige((await n.$$eval("#cuentas table tbody tr", (l) => l.map((t) => t.innerText))).some((t) => t.includes(cCo) && /Cortesía/.test(t)), "el filtro «Cortesía» no trae la licencia puesta a mano");
        await n.click('#lic-fila [data-lic=""]'); await n.waitForTimeout(600);
        exige((await n.$$("#cuentas table tbody tr")).length > antes.todas - 1, "«Todas» no regresa la lista completa");
        // 5) El Excel: una hoja de resumen y otra con cada cuenta; los regalos y la cortesía van aparte y en cero
        const [bajada] = await Promise.all([n.waitForEvent("download", { timeout: 20000 }), n.click("#cuentas-excel")]);
        exige(/^mozari-cuentas-\d{4}-\d{2}-\d{2}\.xlsx$/.test(bajada.suggestedFilename()), "el Excel no se llama como debe: " + bajada.suggestedFilename());
        const XLSX = require(path.join(RAIZ, "estudio", "lib", "xlsx.full.min.js")), wb = XLSX.read(fs.readFileSync(await bajada.path()));
        exige(wb.SheetNames.join(",") === "Resumen,Cuentas", "el Excel no trae sus dos hojas: " + wb.SheetNames.join(","));
        const hc = XLSX.utils.sheet_to_json(wb.Sheets.Cuentas), hr = XLSX.utils.sheet_to_json(wb.Sheets.Resumen), fila = (correo) => hc.find((x) => x.Correo === correo) || {};
        exige(fila(cAl).Licencia === "De regalo" && fila(cAl)["De quién es el regalo"] === "Alumnos nov 2026" && fila(cAl).Plan === "Desarrollos" && !fila(cAl)["Pagó MXN"] && /\d{2}\/\d{2}\/\d{4}/.test(fila(cAl).Vence || ""), "el Excel no identifica la licencia de la alumna: " + JSON.stringify(fila(cAl)));
        exige(fila(cCo).Licencia === "Cortesía" && fila(cPr).Licencia === "De prueba" && !hc.some((x) => x.Correo === DUENO), "el Excel no separa cortesía y prueba (o incluye al dueño)");
        const tot = hr.find((x) => x.Licencia === "TOTAL"), reg = hr.find((x) => x.Licencia === "De regalo" && x.Plan === "Desarrollos");
        exige(tot && tot.Cuentas === hc.length && reg && reg.Cuentas >= 1 && reg["Cobrado MXN"] === 0 && tot["Cobrado MXN"] === hc.reduce((t, x) => t + (+x["Pagó MXN"] || 0), 0), "el resumen del Excel no cuadra o suma los regalos: " + JSON.stringify(hr).slice(0, 300));
        // 5b) «Regalar» en la fila: la cuenta que tenía el plan puesto a mano (cortesía, para siempre) pasa a regalo con su grupo y por 1 año
        await n.click('#lic-fila [data-lic="cortesia"]'); await n.waitForTimeout(600);
        await n.click('#cuentas table tbody tr:has-text("' + cCo + '") [data-regalar]'); await n.waitForSelector("#dlg-regalo[open] #rg-nota", { timeout: 5000 });
        exige((await n.inputValue("#rg-plan")) === "pro" && (await n.inputValue("#rg-dura")) === "12" && /cortesia-lic/.test(await n.textContent("#dlg-regalo")), "la ventana de regalo no abre con la cuenta, su plan y 1 año");
        await n.click('#dlg-regalo [data-rg="guardar"]'); await n.waitForTimeout(300);
        exige(/de quién es el regalo/.test(await n.textContent("#rg-error")) && await n.isVisible("#dlg-regalo[open]"), "sin grupo no debe guardar el regalo");
        await n.selectOption("#rg-plan", "desarrollos"); await n.fill("#rg-nota", "Curso nov 2026");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "panel-regalar.png") });
        await n.click('#dlg-regalo [data-rg="guardar"]');
        await n.waitForFunction(() => !document.querySelector("#dlg-regalo[open]"), null, { timeout: 8000 }); await n.waitForSelector("#lic-fila", { timeout: 30000 }); await n.waitForTimeout(800);
        const yoCo = (await api(co, "api/yo")).d, diasCo = (new Date(yoCo.plan.vence) - Date.now()) / 864e5;
        exige(yoCo.plan.id === "desarrollos" && diasCo > 360 && diasCo < 370, "el regalo puesto a mano no dejó Desarrollos por un año: " + JSON.stringify(yoCo.plan).slice(0, 160));
        exige((await num("cortesia")) === antes.cortesia - 1 && (await num("regalo")) === antes.regalo + 1 && /Curso nov 2026/.test(await n.textContent("#lic-grupos")), "al regalar a mano, la cuenta no pasó de cortesía a regalo con su grupo");
        await n.click('#lic-fila [data-lic="regalo"]'); await n.waitForTimeout(600);
        exige((await n.$$eval("#cuentas table tbody tr", (l) => l.map((t) => t.innerText))).some((t) => t.includes("cortesia-lic@prueba.mx") && /Regalo/.test(t) && /Curso nov 2026/.test(t) && /vence el/.test(t)), "la fila no dice el grupo del regalo y cuándo vence");
        d = await lista(); const pCo = d.cuentas.find((x) => x.email === cCo) || {};
        exige(pCo.cortesia === false && pCo.plan === "desarrollos" && (pCo.pagos || []).some((x) => x.metodo === "cupon" && x.monto === 0 && x.nota === "Curso nov 2026"), "el regalo a mano no quedó en el historial de la cuenta: " + JSON.stringify(pCo.pagos));
        // … y si el dueño le vuelve a poner el plan a mano, regresa a cortesía (sin vencimiento)
        exige((await api(n, "api/admin/cuentas/" + pCo.uid, J("PUT", { regalo: { plan: "empresa", meses: 12, nota: "x" } }))).s === 400 && (await api(co, "api/admin/cuentas/" + pCo.uid, J("PUT", { regalo: { plan: "pro", meses: 12, nota: "x" } }))).s === 403, "el regalo acepta un plan que no existe, o lo puede poner cualquiera");
        // 6) Quien ya tenía Pro para siempre y recibe Desarrollos por un año, al vencer regresa a su Pro (no a prueba)
        exige(pCo.planAntes === "pro" && planDeLic({ plan: "desarrollos", vence: "2020-01-01T00:00:00Z", planAntes: pCo.planAntes }).id === "pro" && /regresa a Pro/.test(await n.textContent('#cuentas table tbody tr:has-text("' + cCo + '")')), "quien tenía Pro y recibió Desarrollos por un año no regresa a Pro al vencer (o el panel no lo dice)");
        exige(planDe({ plan: "desarrollos", vence: "2020-01-01T00:00:00Z", planAntes: "pro" }).id === "pro" && planDe({ plan: "desarrollos", vence: "2020-01-01T00:00:00Z" }).id === "gratis" && planDe({ plan: "desarrollos", vence: "2099-01-01T00:00:00Z", planAntes: "pro" }).id === "desarrollos", "al vencer un regalo, quien ya tenía licencia la pierde");
        exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      } finally {
        await pr.context().close(); await co.context().close(); await al.context().close(); await n.context().close();
      }
    });
    // Rótulo corto y grande (Amar, 19 nov 2026, con una foto de referencia: «reducir el que diga Lote a nada más que diga L y el número…
    // aumentar el tamaño y el centrado del número, que se lea mejor»).
    await paso("Rótulo corto y grande (Laboratorio, nace Solo yo): cada lote dice «L09» y su manzana, centrado y con letra mucho más grande; en el estudio, publicado y en celular", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const rot = (pg) => pg.evaluate(() => [...document.querySelectorAll(".lt-p.nom")].filter((e) => e.style.display !== "none" && e.style.visibility !== "hidden" && e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); const t = e.innerText.trim().replace(/\s*\n\s*/g, "|"); return { t, h: r.height, w: r.width, letra: r.width / Math.max(...t.split("|").map((x) => x.length)), x: r.x + r.width / 2, y: r.y + r.height / 2, corto: e.classList.contains("corto") }; }));
      // Dónde se ve cada lote en la pantalla (el centro de su figura), para saber si el rótulo cae a la mitad
      const centros = (pg) => pg.evaluate(() => [...document.querySelectorAll(".cp-lote svg path")].filter((x) => !x.classList.contains("cp-camino-toque")).map((x) => { const r = x.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }).filter((r) => r.w > 4));
      const de = (l, re) => l.find((x) => re.test(x.t));
      const fichas = async (p) => { await p.click('#nav button:has-text("Panoramas")'); await p.waitForTimeout(300); await p.click('#subtabs button:has-text("Fichas técnicas")'); await p.waitForTimeout(1200); };
      const correoU = "sin-rotulo@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      let t = null, m = null;
      try {
        await nuevoTour(n, "Rótulo corto"); const id = await idTour(n);
        const d = (await api(n, "api/tours/" + id)).d, esc = d.proyecto.escenaInicial || d.escenas[0].id, v = d.escenas.find((e) => e.id === esc).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.25;
        // lotes como los de una manzana: frente angosto y mucho fondo (ahí el rótulo completo sale con letra chica)
        const lote = (num, dy) => ({ id: "lote-" + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, p], [y + dy, p], [y + dy, p + 0.3], [y - 0.1 + dy, p + 0.3]],
          relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 }, lote: { numero: num, manzana: "3", area: "200", precio: "", lados: [], frente: 0, estado: "disponible" } });
        d.capas[esc] = (d.capas[esc] || []).concat([lote("9", 0), lote("10", 0.12)]);
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudieron poner los lotes de prueba");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
        await irCapas(n); await n.waitForTimeout(1500);
        // 1) De inicio, el rótulo de siempre: «Lote 9 · M3» y su superficie
        const r0 = await rot(n), a0 = de(r0, /^Lote 9 · M3\|200 m²$/);
        exige(a0 && de(r0, /^Lote 10 · M3/) && !r0.some((x) => x.corto), "de inicio el rótulo no es el completo: " + JSON.stringify(r0));
        // 2) La opción vive en Fichas técnicas, junto a «Cómo se dice»
        await fichas(n); await tutoriales(n);
        exige(await n.isVisible("#lt-rotulo-fila") && (await n.getAttribute('[data-lt-rotulo="0"]', "aria-pressed")) === "true" && /Lote 9 · M3/.test(await n.textContent("#lt-rotulo-ejemplo")), "en Fichas técnicas no está «Rótulo en la esfera» (Completo)");
        await n.click('[data-lt-rotulo="1"]'); await n.waitForTimeout(1500);
        exige((await n.getAttribute('[data-lt-rotulo="1"]', "aria-pressed")) === "true" && /L09 \/ M3/.test(await n.textContent("#lt-rotulo-ejemplo")) && (await api(n, "api/tours/" + id)).d.proyecto.rotuloCorto === true, "«Corto y grande» no se guardó o no enseña su ejemplo");
        // 3) En la esfera: «L09» y «M3» en dos renglones, en el mismo centro y con letra mucho más grande
        await irCapas(n); await n.waitForTimeout(1800);
        const r1 = await rot(n), a1 = de(r1, /^L09\|M3$/);
        exige(a1 && a1.corto && de(r1, /^L10\|M3$/) && !r1.some((x) => /m²|Lote/.test(x.t)), "el rótulo no quedó corto («L09» y «M3»): " + JSON.stringify(r1));
        exige(a1.letra > a0.letra * 2.2, "el rótulo corto no se lee mucho más grande: de " + a0.letra.toFixed(1) + " a " + a1.letra.toFixed(1) + " px por letra");
        // centrado en lo que se ve del lote: más cerca de la mitad de su figura que el rótulo completo (que queda cargado al fondo)
        const cs = await centros(n), cl = cs.slice().sort((p, q) => Math.hypot(p.x - a1.x, p.y - a1.y) - Math.hypot(q.x - a1.x, q.y - a1.y))[0];
        exige(cl && Math.abs(a1.x - cl.x) < cl.w * 0.12 && Math.abs(a1.y - cl.y) < cl.h * 0.12 && Math.abs(a1.y - cl.y) < Math.abs(a0.y - cl.y), "el rótulo corto no quedó centrado en su lote: está a " + (cl ? (a1.y - cl.y).toFixed(1) : "?") + " px de la mitad (el completo, a " + (cl ? (a0.y - cl.y).toFixed(1) : "?") + "; el lote mide " + (cl ? cl.h.toFixed(0) : "?") + " px de alto)");
        console.log("    rótulo: de " + a0.letra.toFixed(1) + " px por letra («" + a0.t + "») a " + a1.letra.toFixed(1) + " («" + a1.t + "») · a " + Math.abs(a1.y - cl.y).toFixed(1) + " px del centro del lote (antes " + Math.abs(a0.y - cl.y).toFixed(1) + ")");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "rotulo-corto.png") });
        // 4) Publicado: en compu y en celular
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200 && (await (await fetch(TOURS + "/" + id + "/proyecto.json")).json()).proyecto.rotuloCorto === true, "el rótulo corto no se publicó");
        t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await t.waitForTimeout(4500);
        const rt = await rot(t);
        exige(de(rt, /^L09\|M3$/) && de(rt, /^L10\|M3$/), "el tour publicado no trae el rótulo corto: " + JSON.stringify(rt));
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "rotulo-corto-tour.png") });
        m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); await m.goto(TOURS + "/" + id + "/"); await m.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await m.waitForTimeout(4500);
        const rm = await m.evaluate(() => [...document.querySelectorAll(".lt-ps-p.nom")].filter((g) => g.style.display !== "none").map((g) => [...g.querySelectorAll("tspan")].map((x) => x.textContent).join("|")));
        exige(rm.includes("L09|M3") && rm.includes("L10|M3"), "en celular el rótulo no es el corto: " + JSON.stringify(rm));
        exige(!t.errs.length && !m.errs.length, "errores en el tour: " + t.errs.concat(m.errs).join(" | ").slice(0, 160));
        // 5) «Completo» lo regresa
        await fichas(n); await n.click('[data-lt-rotulo="0"]'); await n.waitForTimeout(1500);
        exige(!(await api(n, "api/tours/" + id)).d.proyecto.rotuloCorto, "«Completo» no quitó el rótulo corto");
        await irCapas(n); await n.waitForTimeout(1500);
        exige(de(await rot(n), /^Lote 9 · M3\|200 m²$/), "al regresar a «Completo» el rótulo no volvió");
        // 6) Nace Solo yo: una cuenta normal no ve la opción ni la publica; a quien se le da, le sale su tutorial
        await nuevoTour(u, "Sin rótulo corto"); const iu = await idTour(u);
        await fichas(u); await tutoriales(u);
        exige(!(await u.isVisible("#lt-rotulo-fila")), "una cuenta normal ya ve «Rótulo en la esfera» (debe nacer Solo yo)");
        const du = (await api(u, "api/tours/" + iu)).d; du.proyecto.rotuloCorto = true;
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200 && !(await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json()).proyecto.rotuloCorto, "una cuenta sin la función publicó el rótulo corto");
        exige((await api(n, "api/admin/laboratorio/rotulo-corto", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        await u.goto(ESTUDIO + "/#t=" + iu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await fichas(u); const vistos = await tutoriales(u);
        exige(vistos.some((x) => /Nuevo: rótulo corto y grande/.test(x)) && await u.isVisible("#lt-rotulo-fila"), "con la función no salió la opción o su tutorial: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/rotulo-corto", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        if (t) await t.context().close(); if (m) await m.context().close();
        await u.context().close(); await n.context().close();
      }
    });
    // Reporte de Obed (Salinas Calicanto, 23 nov 2026): «necesito mostrar únicamente el número (ej. 2) o usar siglas cortas
    // (ej. L-12)… nuevos estilos visuales como diseños circulares o insignias compactas con siglas»
    await paso("Número del lote (Laboratorio, nace Solo yo): siglas «L-12» o solo el número, en texto, círculo o insignia del color de su estado; en el estudio, publicado y en celular", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const fichas = async (p) => { await p.click('#nav button:has-text("Panoramas")'); await p.waitForTimeout(300); await p.click('#subtabs button:has-text("Fichas técnicas")'); await p.waitForTimeout(1200); };
      // rótulos de texto que se ven (compu: planchados; celular: SVG) e insignias (círculo o insignia) con su color
      const planos = (pg) => pg.evaluate(() => [...document.querySelectorAll(".lt-p.nom, .lt-ps-p.nom")].filter((e) => e.style.display !== "none" && e.style.visibility !== "hidden" && e.getClientRects().length && e.getBoundingClientRect().width > 2).map((e) => e.textContent.trim()));
      const insignias = (pg) => pg.evaluate(() => [...document.querySelectorAll(".lote-etq .lt-ins")].map((g) => { const f = g.querySelector("circle, rect"), t = g.querySelector(".lt-ins-t"), a = g.querySelector(".lt-area"), r = f.getBoundingClientRect(); return { forma: f.tagName, color: f.getAttribute("fill"), letra: t.style.fill, texto: t.textContent, area: a ? a.textContent : "", w: r.width, h: r.height }; }));
      const correoU = "sin-estilos@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      let t = null, m = null;
      try {
        await nuevoTour(n, "Rotulos Obed"); const id = await idTour(n);
        const d = (await api(n, "api/tours/" + id)).d, esc = d.proyecto.escenaInicial || d.escenas[0].id, v = d.escenas.find((e) => e.id === esc).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.25;
        const lote = (num, dy, estado) => ({ id: "lote-" + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, p], [y + dy, p], [y + dy, p + 0.3], [y - 0.1 + dy, p + 0.3]],
          relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 }, lote: { numero: num, manzana: "3", area: "200", precio: "", lados: [], frente: 0, estado } });
        d.capas[esc] = (d.capas[esc] || []).concat([lote("11", -0.12, "disponible"), lote("12", 0, "apartado"), lote("13", 0.12, "vendido")]);
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudieron poner los lotes de prueba");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
        // 1) En Fichas técnicas → «Rótulo en la esfera» (el mini tutorial se revisa abajo, con una cuenta a la que se le da la función)
        await fichas(n); await tutoriales(n);
        exige(await n.isVisible('#lt-rotulo-fila [data-lt-rotulo="siglas"]') && await n.isVisible('#lt-rotulo-fila [data-lt-rotulo="numero"]') && await n.isVisible('#lt-rotulo-fila [data-lt-estilo="circulo"]') && await n.isVisible('#lt-rotulo-fila [data-lt-estilo="insignia"]'), "no están Siglas, Solo número, Círculo e Insignia");
        // 2) Siglas: «L-12»
        await n.click('[data-lt-rotulo="siglas"]'); await n.waitForTimeout(1200);
        exige((await api(n, "api/tours/" + id)).d.proyecto.rotuloFormato === "siglas" && /L-9/.test(await n.textContent("#lt-rotulo-ejemplo")), "«Siglas» no se guardó o no enseña su ejemplo");
        await irCapas(n); await n.waitForTimeout(1800);
        let r = await planos(n);
        exige(["L-11", "L-12", "L-13"].every((x) => r.includes(x)) && !r.some((x) => /Lote|m²/.test(x)), "con Siglas los lotes no dicen «L-12»: " + JSON.stringify(r));
        // 3) Solo número
        await fichas(n); await n.click('[data-lt-rotulo="numero"]'); await n.waitForTimeout(1200); await irCapas(n); await n.waitForTimeout(1800);
        r = await planos(n);
        exige(["11", "12", "13"].every((x) => r.includes(x)), "con Solo número los lotes no dicen solo «12»: " + JSON.stringify(r));
        // 4) Círculo del color de su estado (el apartado, amarillo, con letra oscura), sin el texto planchado
        await fichas(n); await n.click('[data-lt-estilo="circulo"]'); await n.waitForTimeout(1200);
        exige((await api(n, "api/tours/" + id)).d.proyecto.rotuloEstilo === "circulo" && await n.isVisible("#lt-rotulo-ejemplo .lt-muestra"), "«Círculo» no se guardó o no enseña su muestra");
        await irCapas(n); await n.waitForTimeout(1800);
        let ins = await insignias(n);
        const de = (tx) => ins.find((x) => x.texto === tx);
        exige(ins.length === 3 && ins.every((x) => x.forma === "circle" && x.w > 14) && de("11").color === "#22B573" && de("12").color === "#F2A900" && de("13").color === "#E5484D" && /11, 11, 11|#0B0B0B/i.test(de("12").letra) && /255, 255, 255|#FFFFFF/i.test(de("11").letra), "los círculos no salen con su número y el color de su estado: " + JSON.stringify(ins));
        exige(!(await planos(n)).length, "con círculo sigue saliendo el texto planchado encima");
        // con círculo la superficie no se pierde: va abajo (reporte de Obed, 25 nov 2026) y se puede quitar
        exige(ins.every((x) => x.area === "200 m²"), "con círculo se perdió la superficie: " + JSON.stringify(ins));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "rotulo-circulo.png") });
        await fichas(n); exige(await n.isVisible('[data-lt-area="0"]') && await n.isVisible('[data-lt-area="1"][aria-pressed="true"]'), "no está «Con superficie / Sin superficie» junto al círculo");
        await n.click('[data-lt-area="0"]'); await n.waitForTimeout(1200);
        exige((await api(n, "api/tours/" + id)).d.proyecto.rotuloArea === false, "«Sin superficie» no se guardó");
        await irCapas(n); await n.waitForTimeout(1800); ins = await insignias(n);
        exige(ins.length === 3 && ins.every((x) => !x.area), "con «Sin superficie» sigue saliendo: " + JSON.stringify(ins));
        await fichas(n); await n.click('[data-lt-area="1"]'); await n.waitForTimeout(1200);
        exige((await api(n, "api/tours/" + id)).d.proyecto.rotuloArea === undefined, "«Con superficie» no regresó");
        // 5) Insignia con siglas
        await fichas(n); await n.click('[data-lt-rotulo="siglas"]'); await n.waitForTimeout(800); await n.click('[data-lt-estilo="insignia"]'); await n.waitForTimeout(1200); await irCapas(n); await n.waitForTimeout(1800);
        ins = await insignias(n);
        exige(ins.length === 3 && ins.every((x) => x.forma === "rect" && x.w > x.h) && ["L-11", "L-12", "L-13"].every((tx) => ins.some((x) => x.texto === tx)), "las insignias no salen con sus siglas: " + JSON.stringify(ins));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "rotulo-insignia.png") });
        // 6) Publicado: en compu y en celular
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pub = (await (await fetch(TOURS + "/" + id + "/proyecto.json")).json()).proyecto;
        exige(pub.rotuloFormato === "siglas" && pub.rotuloEstilo === "insignia", "el tour publicado no lleva el texto y el estilo del rótulo");
        t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await t.waitForTimeout(4500);
        const it = await insignias(t);
        exige(it.length === 3 && ["L-11", "L-12", "L-13"].every((tx) => it.some((x) => x.texto === tx && x.forma === "rect" && x.area === "200 m²")), "el tour publicado no trae las insignias con su superficie: " + JSON.stringify(it));
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "rotulo-insignia-tour.png") });
        m = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); await m.goto(TOURS + "/" + id + "/"); await m.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await m.waitForTimeout(4500);
        const im = await insignias(m);
        exige(im.length === 3 && im.every((x) => x.forma === "rect"), "en celular no salen las insignias: " + JSON.stringify(im));
        if (process.env.CAPTURAS) await m.screenshot({ path: path.join(process.env.CAPTURAS, "rotulo-insignia-cel.png") });
        exige(!t.errs.length && !m.errs.length, "errores en el tour: " + t.errs.concat(m.errs).join(" | ").slice(0, 160));
        // 7) «Completo» y «Texto» lo regresan como siempre
        await fichas(n); await n.click('[data-lt-rotulo="0"]'); await n.waitForTimeout(800); await n.click('[data-lt-estilo="texto"]'); await n.waitForTimeout(1200);
        const dp = (await api(n, "api/tours/" + id)).d.proyecto;
        exige(!dp.rotuloFormato && !dp.rotuloEstilo, "«Completo» y «Texto» no regresaron el rótulo de siempre");
        await irCapas(n); await n.waitForTimeout(1800);
        exige((await planos(n)).some((x) => /^Lote 12 · M3/.test(x)) && !(await insignias(n)).length, "al regresar no volvió «Lote 12 · M3»");
        // 8) Nace Solo yo: una cuenta normal no ve las opciones ni las publica
        await nuevoTour(u, "Sin estilos"); const iu = await idTour(u);
        await fichas(u); await tutoriales(u);
        exige(!(await u.isVisible('#lt-rotulo-fila [data-lt-estilo="circulo"]')), "una cuenta normal ya ve los estilos del rótulo (debe nacer Solo yo)");
        const du = (await api(u, "api/tours/" + iu)).d; du.proyecto.rotuloFormato = "numero"; du.proyecto.rotuloEstilo = "circulo";
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pu = (await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json()).proyecto;
        exige(!pu.rotuloFormato && !pu.rotuloEstilo, "una cuenta sin la función publicó el estilo del rótulo");
        // a quien se le da la función le sale con su mini tutorial
        exige((await api(n, "api/admin/laboratorio/rotulo-estilos", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        await u.goto(ESTUDIO + "/#t=" + iu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await fichas(u); const vistos = await tutoriales(u);
        exige(vistos.some((x) => /cómo se ve el número de cada lote/.test(x)) && await u.isVisible('#lt-rotulo-fila [data-lt-estilo="insignia"]'), "con la función no salió la opción o su mini tutorial: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/rotulo-estilos", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        if (t) await t.context().close(); if (m) await m.context().close();
        await u.context().close(); await n.context().close();
      }
    });
    // Diseños de la landing (Amar, 23 nov 2026: «plantillas exitosas… que tú puedas escoger entre 3 o 4… que las bauticemos»)
    await paso("Diseños de la landing (Laboratorio, nace Solo yo): Hacienda, Nativa, Litoral y Urbano; al elegir uno se ponen sus colores y letras, la vista previa cambia, se publica y se ve bien en celular", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const irLanding = async (p) => { await p.click('#nav button:has-text("Publicar")'); await p.waitForTimeout(500); await p.click('#subtabs button:has-text("Landing")'); await p.waitForTimeout(2000); };
      const correoU = "sin-disenos@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      let c = null;
      try {
        await nuevoTour(n, "Disenos Landing"); const id = await idTour(n); await n.waitForTimeout(1200);
        const d = (await api(n, "api/tours/" + id)).d, e0 = d.escenas[0].id;
        const suelo = (x, z) => [+Math.atan2(x, z).toFixed(5), +Math.asin(1 / Math.hypot(x, 1, z)).toFixed(5)];
        d.capas[e0] = ["disponible", "vendido", "disponible", "apartado"].map((es, i) => { const x0 = -0.6 + i * 0.3; return { id: "dl" + i, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[x0, 1.2], [x0 + 0.25, 1.2], [x0 + 0.25, 1.7], [x0, 1.7]].map(([x, z]) => suelo(x, z)),
          relleno: { color: "#22B573", opacidad: 0.35 }, trazo: { color: "#FFFFFF", grosor: 1.5, opacidad: 1 }, lote: { numero: String(i + 1), manzana: "A", estado: es, area: "200", precio: String(900000 + i * 50000), lados: ["10", "20", "10", "20"] } }; });
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se guardaron los lotes");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n);
        await irLanding(n); await pasarGuias(n);
        // 1) Las cuatro, con su nombre; de inicio, Hacienda (la de siempre)
        const nombres = await n.$$eval("#ld-disenos-grupo .ld-diseno b", (l) => l.map((x) => x.textContent));
        exige(nombres.join(",") === "Hacienda,Nativa,Litoral,Urbano" && await n.isVisible('[data-ld-diseno="hacienda"][aria-pressed="true"]'), "no salen los 4 diseños (o no arranca en Hacienda): " + nombres.join(","));
        await n.check('[data-ld-si="activa"]'); await n.waitForTimeout(400);
        await n.fill('[data-ld="contacto.whatsapp"]', "4771234567"); await n.waitForTimeout(800);
        const fr = n.frameLocator("#ld-iframe");
        const previa = () => fr.locator("html").evaluate((h) => { const cs = (s) => getComputedStyle(document.querySelector(s)), lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]; };
          return { diseno: h.dataset.diseno, oscuro: h.classList.contains("oscuro"), fondo: lum(getComputedStyle(document.body).backgroundColor), h2: lum(cs("section h2").color), centrado: cs(".portada").textAlign, fotoPartida: cs(".portada > img").position, radio: cs(".btn").borderTopLeftRadius }; }, null, { timeout: 8000 });
        // 2) Nativa: sus letras y colores en Marca y la portada partida
        await n.click('[data-ld-diseno="nativa"]'); await n.waitForTimeout(1500);
        let L = (await api(n, "api/tours/" + id)).d.proyecto.landing;
        exige(L.diseno === "nativa" && L.marca.titulo === "Fraunces" && L.marca.primario === "#36452B" && (await n.inputValue('[data-ld-hex="marca.primario"]')).toUpperCase() === "#36452B", "Nativa no puso su diseño, sus letras o sus colores en Marca: " + JSON.stringify(L.marca));
        let v = await previa();
        exige(v.diseno === "nativa" && v.fotoPartida === "relative" && !v.oscuro, "la vista previa no cambió a Nativa: " + JSON.stringify(v));
        // 3) Litoral: portada centrada y esquinas finas
        await n.click('[data-ld-diseno="litoral"]'); await n.waitForTimeout(1500); v = await previa();
        exige(v.diseno === "litoral" && v.centrado === "center" && v.radio === "6px", "la vista previa no cambió a Litoral: " + JSON.stringify(v));
        // 4) Urbano: fondo oscuro con los títulos claros (que se lean)
        await n.click('[data-ld-diseno="urbano"]'); await n.waitForTimeout(1500); v = await previa();
        exige(v.diseno === "urbano" && v.oscuro && v.fondo < 60 && v.h2 > 200, "en Urbano no se leen los títulos sobre el fondo oscuro: " + JSON.stringify(v));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "landing-disenos-editor.png") });
        // 5) Sus colores se cambian después, sin perder el diseño
        await n.fill('[data-ld-hex="marca.acento"]', "#D8B064"); await n.waitForTimeout(1200);
        L = (await api(n, "api/tours/" + id)).d.proyecto.landing;
        exige(L.diseno === "urbano" && L.marca.acento.toUpperCase() === "#D8B064", "al cambiar un color se perdió el diseño (o el color)");
        // 6) Publicada, en compu y en celular, sin salirse de la pantalla
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        for (const dz of ["urbano", "nativa", "litoral"]) {
          if (dz !== "urbano") { await n.click('[data-ld-diseno="' + dz + '"]'); await n.waitForTimeout(1200); exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar " + dz); }
          if (c) await c.context().close();
          c = await pagina(null, Object.assign({}, devices["iPhone 13"])); await c.goto(TOURS + "/" + id + "/landing"); await c.waitForSelector("#sel-lote", { timeout: 15000 }); await c.waitForTimeout(800);
          const pc = await c.evaluate(() => ({ diseno: document.documentElement.dataset.diseno, ancho: document.documentElement.scrollWidth, vista: innerWidth }));
          exige(pc.diseno === dz && pc.ancho <= pc.vista, "la landing publicada en celular no sale con " + dz + " o se sale de la pantalla: " + JSON.stringify(pc));
          if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "landing-" + dz + "-cel.png") });
          exige(!c.errs.length, "errores en la landing: " + c.errs.join(" | ").slice(0, 160));
        }
        // 7) Nace Solo yo: una cuenta normal no ve los diseños y no los publica; a quien se le da, le sale su mini tutorial
        // (la landing en producción es de todos; aquí nace Solo yo: a esta cuenta se le da la landing, sin los diseños)
        const labLanding = (await api(n, "api/admin/laboratorio")).d.funciones.find((f) => f.clave === "landing");
        exige((await api(n, "api/admin/laboratorio/landing", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la landing a la cuenta de prueba");
        await nuevoTour(u, "Sin disenos"); const iu = await idTour(u);
        await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await irLanding(u); await tutoriales(u);
        exige(!(await u.isVisible("#ld-disenos-grupo")), "una cuenta normal ya ve los diseños de la landing");
        const du = (await api(u, "api/tours/" + iu)).d; du.proyecto.landing = Object.assign({}, du.proyecto.landing || {}, { activa: true, diseno: "urbano" });
        exige((await api(u, "api/tours/" + iu, J("PUT", du))).s === 200 && (await api(u, "api/tours/" + iu + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        exige(!(((await (await fetch(TOURS + "/" + iu + "/proyecto.json")).json()).proyecto.landing || {}).diseno), "una cuenta sin la función publicó un diseño de landing");
        exige((await api(n, "api/admin/laboratorio/landing-disenos", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        n.__labLanding = labLanding;
        await u.goto(ESTUDIO + "/#t=" + iu); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await irLanding(u); const vistos = await tutoriales(u);
        exige(vistos.some((x) => /4 diseños para tu landing/.test(x)) && await u.isVisible("#ld-disenos-grupo"), "con la función no salieron los diseños o su mini tutorial: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } catch (e) {
        if (process.env.CAPTURAS) { await n.screenshot({ path: path.join(process.env.CAPTURAS, "landing-disenos-falla-n.png") }).catch(() => {}); await u.screenshot({ path: path.join(process.env.CAPTURAS, "landing-disenos-falla-u.png") }).catch(() => {}); }
        throw e;
      } finally {
        await api(n, "api/admin/laboratorio/landing-disenos", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await api(n, "api/admin/laboratorio/landing", J("PUT", { modo: (n.__labLanding || {}).modo || "yo", probadores: (n.__labLanding || {}).probadores || [] })).catch(() => {});
        if (c) await c.context().close();
        await u.context().close(); await n.context().close();
      }
    });
    // Diseños de la ficha (Amar, 23 nov 2026: «unas 4 o 5 versiones exitosas de fichas técnicas… tomarlas como referencia y sobre esas editarlas»)
    await paso("Diseños de la ficha (Laboratorio, nace Solo yo): Mirador, Hacienda, Nativa, Litoral, Urbano, Plano (la de Obed) y Terreno ponen su acomodo, colores y letra, y después se editan; en el tour se ve la elegida", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const fichas = async (p) => { await p.click('#nav button:has-text("Panoramas")'); await p.waitForTimeout(300); await p.click('#subtabs button:has-text("Fichas técnicas")'); await p.waitForTimeout(1200); };
      const correoU = "sin-fichas-dis@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      let t = null, labFichas = null;
      try {
        await nuevoTour(n, "Fichas disenos"); const id = await idTour(n);
        const d = (await api(n, "api/tours/" + id)).d, esc = d.proyecto.escenaInicial || d.escenas[0].id, v = d.escenas.find((e) => e.id === esc).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.25;
        d.capas[esc] = [{ id: "lote-7", tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.12, p], [y + 0.12, p], [y + 0.12, p + 0.3], [y - 0.12, p + 0.3]], relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 },
          lote: { numero: "7", manzana: "2", area: "240", precio: "1250000", lados: ["12", "20", "12", "20"], frente: 0, estado: "disponible" } }];
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudo poner el lote");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
        await fichas(n); await tutoriales(n);
        const nombres = await n.$$eval("#fe-disenos-grupo .ld-diseno b", (l) => l.map((x) => x.textContent));
        exige(nombres.join(",") === "Mirador,Hacienda,Nativa,Litoral,Urbano,Plano,Terreno" && await n.isVisible('[data-fe-diseno="mirador"][aria-pressed="true"]'), "no salen los 7 diseños de la ficha (o no arranca en Mirador): " + nombres.join(","));
        const lienzo = () => n.$eval("#fe-lienzo .ficha-d", (e) => { const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]; }, cs = getComputedStyle(e), t = e.querySelector(".fd-titulo");
          return { clase: e.className, fondo: lum(cs.backgroundColor), texto: lum(cs.color), titulo: t ? lum(getComputedStyle(t).color) : null, letra: cs.fontFamily }; });
        const esperado = { mirador: ["fd-clasica", "#ECEAE6", "clasica"], hacienda: ["fd-clasica", "#F3EEE4", "clasica"], nativa: ["fd-ubicacion", "#F2EEE3", "ubicacion"], litoral: ["fd-banda", "#FFFFFF", "banda"], urbano: ["fd-clasica", "#16191B", "clasica"], plano: ["fd-plano-f", "#FFFFFF", "plano"], terreno: ["fd-terreno-f", "#EFEFEF", "terreno"] };
        for (const k of ["hacienda", "nativa", "litoral", "urbano", "plano", "terreno", "mirador"]) {
          await n.click('[data-fe-diseno="' + k + '"]'); await n.waitForTimeout(900);
          const f = (await api(n, "api/tours/" + id)).d.proyecto.ficha || {}, l = await lienzo();
          if (k === "plano") { // Área · Frente · Fondo, el lote sobre cuadrícula y el nombre del lote grande
            const dp = await n.$eval("#fe-lienzo .ficha-d", (e) => ({ datos: [...e.querySelectorAll(".fp-datos > div")].map((x) => x.textContent.replace(/\s+/g, " ").trim()), plano: !!e.querySelector(".fp-plano svg.fd-plano"), rejilla: getComputedStyle(e.querySelector(".fp-plano")).backgroundImage.includes("linear-gradient"), titulo: e.querySelector(".fd-titulo").textContent, estado: (e.querySelector(".fp-estado") || {}).textContent, ancho: e.scrollWidth <= e.clientWidth + 1 }));
            exige(dp.datos.join(" | ") === "Área:240 m² | Frente:12 m | Fondo:20 m" && dp.plano && dp.rejilla && dp.titulo === "Lote 7" && dp.estado === "Disponible" && dp.ancho, "la ficha «Plano» no trae Área · Frente · Fondo, el plano con cuadrícula o su título: " + JSON.stringify(dp));
          }
          if (k === "terreno") { // foto arriba (la miniatura de la esfera o el plano), el lugar en grande y el bloque con precio y superficie; con su foto propia
            const ver = () => n.$eval("#fe-lienzo .ficha-d", (e) => ({ foto: !!e.querySelector(".ft-foto img, .ft-foto .fd-plano"), img: (e.querySelector(".ft-foto img") || {}).src || "", precio: (e.querySelector(".ft-precio") || {}).textContent, sup: (e.querySelector(".ft-sup") || {}).textContent, sello: !!e.querySelector(".ft-sello textPath"), titulo: (e.querySelector(".fd-titulo") || {}).textContent, ancho: e.scrollWidth <= e.clientWidth + 1 }));
            let dt = await ver();
            exige(dt.foto && /Venta por:\s*\$1,250,000/.test(dt.precio) && /Superficie:\s*240 m²/.test(dt.sup) && dt.sello && dt.titulo && dt.ancho, "la ficha «Terreno» no trae su foto, el precio, la superficie o el sello: " + JSON.stringify(dt));
            const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEklEQVR4nGPgyt/8Hx9mGBkKACvRisEGqcWiAAAAAElFTkSuQmCC", "base64");
            const fotoT = path.join(__dirname, "..", "estudio", "portada-dron.webp");
            await n.setInputFiles("#fe-foto", fs.existsSync(fotoT) ? { name: "terreno.webp", mimeType: "image/webp", buffer: fs.readFileSync(fotoT) } : { name: "terreno.png", mimeType: "image/png", buffer: png });
            await n.waitForFunction(() => /foto-ficha/.test((document.querySelector("#fe-lienzo .ft-foto img") || {}).src || ""), null, { timeout: 8000 }).catch(() => {});
            dt = await ver();
            let fotoG = ""; for (let i = 0; i < 10 && !/foto-ficha/.test(fotoG); i++) { await n.waitForTimeout(600); fotoG = ((await api(n, "api/tours/" + id)).d.proyecto.ficha || {}).foto || ""; }
            exige(/foto-ficha/.test(dt.img) && /foto-ficha/.test(fotoG), "la foto del terreno no se subió o no sale arriba: " + JSON.stringify([dt, fotoG]));
            if (process.env.CAPTURAS) { await n.waitForTimeout(800); await n.locator("#fe-lienzo .ficha-d").screenshot({ path: path.join(process.env.CAPTURAS, "ficha-terreno-foto.png") }); }
          }
          exige(f.plantilla === esperado[k][2] && String(f.fondo).toUpperCase() === esperado[k][1] && l.clase.includes(esperado[k][0]) && await n.isVisible('[data-fe-diseno="' + k + '"][aria-pressed="true"]'), "el diseño «" + k + "» no puso su acomodo o sus colores: " + JSON.stringify([f.plantilla, f.fondo, l.clase]));
          exige(Math.abs(l.fondo - l.texto) > 110, "en «" + k + "» el texto no se lee sobre el fondo: " + JSON.stringify(l));
          if (process.env.CAPTURAS) await n.$eval("#fe-lienzo", (e) => e.scrollIntoView()).then(() => n.locator("#fe-lienzo .ficha-d").screenshot({ path: path.join(process.env.CAPTURAS, "ficha-" + k + ".png") }));
        }
        // sobre el diseño se edita: un color propio deja de marcar el diseño, pero conserva el acomodo
        await n.click('[data-fe-diseno="urbano"]'); await n.waitForTimeout(900);
        await n.$eval('#ficha-editor input[type="color"][data-fe="acento"]', (e) => { e.value = "#ff6600"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }); await n.waitForTimeout(1200);
        const f2 = (await api(n, "api/tours/" + id)).d.proyecto.ficha;
        exige(f2.acento.toLowerCase() === "#ff6600" && f2.fondo.toUpperCase() === "#16191B" && f2.plantilla === "clasica", "al cambiar el acento se perdió el diseño Urbano: " + JSON.stringify(f2));
        // en el tour: la ficha elegida al tocar el lote
        if (!(await n.isChecked('#ficha-editor [data-fe="activa"]'))) { await n.check('#ficha-editor [data-fe="activa"]'); await n.waitForTimeout(1200); }
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await t.waitForTimeout(4000);
        const caja = await t.evaluate(() => { const p = [...document.querySelectorAll(".cp-lote path.cp-pol")].map((x) => x.getBoundingClientRect()).find((r) => r.width > 10); return p ? [p.x + p.width / 2, p.y + p.height / 2] : null; });
        exige(caja, "no se ve el lote en el tour");
        await t.mouse.click(caja[0], caja[1]); await t.waitForTimeout(1200);
        const ft = await t.evaluate(() => { const e = document.querySelector(".pop .ficha-d"); return e ? { clase: e.className, fondo: e.style.getPropertyValue("--fd-fondo") } : null; });
        exige(ft && ft.clase.includes("fd-clasica") && ft.fondo.toUpperCase() === "#16191B", "en el tour no sale la ficha con el diseño Urbano: " + JSON.stringify(ft));
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "ficha-urbano-tour.png") });
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
        // Nace Solo yo: una cuenta con la ficha pero sin los diseños no los ve; a quien se le dan, le sale su mini tutorial
        labFichas = (await api(n, "api/admin/laboratorio")).d.funciones.find((f) => f.clave === "fichas");
        exige((await api(n, "api/admin/laboratorio/fichas", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la ficha a la cuenta de prueba");
        await nuevoTour(u, "Sin disenos de ficha"); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u);
        await fichas(u); await tutoriales(u);
        exige(await u.isVisible("#ficha-editor") && !(await u.isVisible("#fe-disenos-grupo")), "una cuenta sin la función ya ve los diseños de la ficha (o no ve la ficha)");
        exige((await api(n, "api/admin/laboratorio/ficha-disenos", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await fichas(u); const vistos = await tutoriales(u);
        exige(vistos.some((x) => /7 diseños de ficha/.test(x)) && await u.isVisible("#fe-disenos-grupo"), "con la función no salieron los diseños o su mini tutorial: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        exige(!n.errs.length && !u.errs.length, "errores en el estudio: " + n.errs.concat(u.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/ficha-disenos", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        if (labFichas) await api(n, "api/admin/laboratorio/fichas", J("PUT", { modo: labFichas.modo, probadores: labFichas.probadores || [] })).catch(() => {});
        if (t) await t.context().close();
        await u.context().close(); await n.context().close();
      }
    });
    // Día y noche (Amar, 25 nov 2026: «hace como un efecto de timelapse… creas una misma esfera en la misma posición, pero de
    // noche, de atardecer y así, y va teniendo una transición»). Las otras horas son esferas del tour que se pintan encima
    // de la principal y se funden; en el tour no salen aparte y los lotes se quedan.
    await paso("Día y noche (Laboratorio, nace Solo yo): la misma vista al atardecer y de noche se funde como timelapse, con giro para empatar; en el tour no salen aparte y los lotes se quedan", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const { PNG } = require(LIB.pngjs);
      // El color del cielo en un punto (arriba a la izquierda, lejos de la barra y de los lotes)
      const cielo = async (pg, sel) => {
        const r = await pg.$eval(sel, (el) => { const b = el.getBoundingClientRect(); return [b.x + b.width * 0.3, b.y + b.height * 0.24]; });
        const im = PNG.sync.read(await pg.screenshot({ clip: { x: Math.round(r[0]) - 3, y: Math.round(r[1]) - 3, width: 6, height: 6 } }));
        const s = [0, 0, 0], n = im.data.length / 4; for (let i = 0; i < im.data.length; i += 4) { s[0] += im.data[i]; s[1] += im.data[i + 1]; s[2] += im.data[i + 2]; }
        return s.map((x) => Math.round(x / n));
      };
      const COL = { dia: [119, 170, 187], tarde: [238, 153, 85], noche: [17, 34, 51] }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      const cual = (c) => Object.keys(COL).reduce((m, k) => (dist(c, COL[k]) < dist(c, COL[m]) ? k : m), "dia");
      const es = async (pg, sel, k, msg) => { let c = null; for (let i = 0; i < 12; i++) { c = await cielo(pg, sel); if (dist(c, COL[k]) < 40) return; await pg.waitForTimeout(300); } throw new Error(msg + " (cielo " + c.join(",") + ")"); };
      // La secuencia de horas que se ven durante `ms`
      const secuencia = async (pg, sel, ms) => { const l = []; for (const t0 = Date.now(); Date.now() - t0 < ms;) { const k = cual(await cielo(pg, sel)); if (l[l.length - 1] !== k) l.push(k); await pg.waitForTimeout(250); } return l; };
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]').catch(() => p.keyboard.press("Escape")); } else quieto++; } return vistos; };
      const correoU = "dia-noche@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      const extras = [];
      try {
        await nuevoTour(u, "Mirador dia y noche"); const id = await idTour(u);
        await otraEsfera(u, "Foto tarde", "#e95", "#764"); await otraEsfera(u, "Foto noche", "#123", "#232"); await u.waitForTimeout(1500);
        let d = (await api(u, "api/tours/" + id)).d; const [A, B, C] = d.escenas.map((e) => e.id);
        const v = d.escenas[0].vista || {}, y = v.yaw || 0, pp = (v.pitch || 0) + 0.25;
        d.proyecto.escenaInicial = A;
        d.capas[A] = [{ id: "lote-3", tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.12, pp], [y + 0.12, pp], [y + 0.12, pp + 0.3], [y - 0.12, pp + 0.3]], relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#D5FF40", grosor: 1.5, opacidad: 1 },
          lote: { numero: "3", manzana: "1", area: "200", precio: "", lados: [], frente: 0, estado: "disponible" } }];
        exige((await api(u, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudo poner el lote");
        // Sin la función no sale el grupo
        await u.goto(ESTUDIO + "/#t=" + id); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await irCapas(u); await tutoriales(u);
        exige(!(await u.$("#dn-grupo")), "una cuenta sin la función ya ve «Día y noche»");
        // Con la función (probador): el grupo y su mini tutorial
        exige((await api(n, "api/admin/laboratorio/dia-noche", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función a un probador");
        await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await irCapas(u);
        const vistos = await tutoriales(u);
        exige(vistos.some((x) => /día y noche/i.test(x) && /timelapse/.test(x)), "no salió el mini tutorial de día y noche: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        exige(await u.isVisible("#dn-grupo"), "con la función no sale «Día y noche» en la esfera");
        await es(u, "#ed-stage", "dia", "el estudio no abrió la esfera de día");
        // Agregar las dos horas: Atardecer (Foto tarde) y Noche (Foto noche); al agregarla se ve
        await u.click("[data-dn-agregar]"); await u.waitForTimeout(400);
        await es(u, "#ed-stage", "tarde", "al agregar la hora no se vio el atardecer");
        await u.click("[data-dn-agregar]"); await u.waitForTimeout(400);
        await es(u, "#ed-stage", "noche", "al agregar la segunda hora no se vio la noche");
        const nombres = await u.$$eval("[data-dn-nombre]", (l) => l.map((x) => x.value));
        exige(nombres.join(",") === "Atardecer,Noche", "las horas no se llamaron Atardecer y Noche: " + nombres.join(","));
        exige(await u.isVisible('[data-dn-ver="1"][aria-pressed="true"]'), "el botón Ver no marca la hora que se ve");
        // Ver Día
        await u.click('[data-dn-ver="-1"]'); await es(u, "#ed-stage", "dia", "«Ver» de la esfera principal no regresó al día");
        // Girar: mientras se mueve se ven las dos encimadas; al soltar se queda la noche y se guarda el giro
        await u.$eval('[data-dn-giro="1"]', (el) => { el.value = "12"; el.dispatchEvent(new Event("input", { bubbles: true })); });
        await u.waitForTimeout(700);
        const medio = await cielo(u, "#ed-stage"), mezcla = COL.dia.map((x, i) => (x + COL.noche[i]) / 2);
        exige(dist(medio, mezcla) < 40, "al girar no se ven las dos encimadas a la mitad (cielo " + medio.join(",") + ")");
        await u.$eval('[data-dn-giro="1"]', (el) => el.dispatchEvent(new Event("change", { bubbles: true })));
        await es(u, "#ed-stage", "noche", "al soltar el giro no se quedó la noche");
        exige((await u.$$eval(".dn-giro output", (l) => l.map((x) => x.textContent))).includes("12.0°"), "el giro no dice 12.0°");
        // Ver el paso del día: día → atardecer → noche
        await u.click("[data-dn-probar]");
        const sq = await secuencia(u, "#ed-stage", 11000);
        exige(/^(noche>)?dia>tarde>noche$/.test(sq.join(">")), "«Ver el paso del día» no fue de día a atardecer a noche: " + sq.join(" > "));
        if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "dia-noche-estudio.png") });
        await u.waitForTimeout(2500);
        d = (await api(u, "api/tours/" + id)).d; const e0 = d.escenas.find((e) => e.id === A);
        exige(e0.momentos && e0.momentos.length === 2 && e0.momentos[0].id === B && e0.momentos[1].id === C && e0.momentos[1].giro === 12 && e0.momentoBase === "Día", "no se guardaron las horas: " + JSON.stringify(e0.momentos || null));
        // En la lista: la esfera de la noche dice de quién es
        await u.click('#subtabs button:has-text("Lista")'); await u.waitForTimeout(800);
        const chips = await u.textContent("#pano-lista");
        exige(/Noche de campo/.test(chips) && /Atardecer de campo/.test(chips) && /Día y noche/.test(chips), "en Panoramas no dice qué esfera es de otra hora");
        // La esfera de la noche, abierta en el estudio, dice de quién es
        await u.click('#pano-lista [data-abrir="' + C + '"]'); await u.waitForTimeout(2000); await tutoriales(u);
        exige(/Esta esfera es\s*Noche\s*de\s*campo/.test(await u.textContent("#dn-grupo").catch(() => "")), "la esfera de la noche no dice que es la noche de la principal");
        exige(!u.errs.length, "errores en el estudio: " + u.errs.join(" | ").slice(0, 200));
        // Publicado: con la función, las horas viajan; el tour arranca solo el paso del día y no las muestra como esferas
        exige((await api(u, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pj = await (await fetch(TOURS + "/" + id + "/proyecto.json")).json();
        exige(pj.proyecto.diaNoche === true && pj.escenas[0].momentos.length === 2, "no se publicó con día y noche");
        const t = await pagina(null); extras.push(t);
        await t.goto(TOURS + "/" + id + "/"); await t.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await t.waitForTimeout(800);
        exige(await t.isVisible(".dn-tour"), "en el tour no sale la barra de día y noche");
        const etq = await t.$$eval(".dn-tour .dn-op", (l) => l.map((x) => x.textContent.trim()));
        exige(etq.join(",") === "Día,Atardecer,Noche", "la barra no dice Día, Atardecer y Noche: " + etq.join(","));
        const ui = await t.textContent("#pv-ui");
        exige(!/Foto tarde|Foto noche/.test(ui), "las esferas de otra hora salen como esferas aparte en el tour");
        await es(t, "#pv-stage", "dia", "el tour no abrió de día");
        const sqT = await secuencia(t, "#pv-stage", 13000);
        exige(sqT.join(">") === "dia>tarde>noche", "el paso del día no arrancó solo de día a atardecer a noche: " + sqT.join(" > "));
        exige(await t.isVisible('.dn-tour [data-dn="2"][aria-pressed="true"]') && !(await t.$(".dn-tour.corre")), "al terminar no marca Noche (o sigue corriendo)");
        exige(await t.evaluate(() => [...document.querySelectorAll(".cp-lote path.cp-pol")].some((x) => x.getBoundingClientRect().width > 10)), "de noche ya no se ve el lote");
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "dia-noche-tour.png") });
        await t.click('.dn-tour [data-dn="0"]'); await es(t, "#pv-stage", "dia", "tocar Día no regresó al día");
        await t.click('.dn-tour [data-dn="1"]'); await es(t, "#pv-stage", "tarde", "tocar Atardecer no lo puso");
        exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
        // En celular: la barra cabe y no se encima con la interfaz
        const c = await pagina(null, Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); extras.push(c);
        await c.goto(TOURS + "/" + id + "/"); await c.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await c.waitForTimeout(2500);
        const choca = await c.evaluate(() => {
          const b = document.querySelector(".dn-tour"); if (!b || b.hidden) return "no sale";
          const r = b.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth || r.top < 0) return "se sale: " + JSON.stringify(r);
          const otro = [...document.querySelectorAll("#pv-ui button, #pv-ui a, #pv-ui .sk-nombre, #pv-ui .sk-logo, #pv-ui h1, #pv-ui h2")].filter((x) => !b.contains(x) && x.getClientRects().length && getComputedStyle(x).visibility !== "hidden" && +getComputedStyle(x).opacity > 0.05)
            .find((x) => { const q = x.getBoundingClientRect(); return q.width && q.height && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; });
          return otro ? "se encima con " + (otro.className || otro.tagName) : "";
        });
        exige(!choca, "en celular la barra de día y noche " + choca);
        if (process.env.CAPTURAS) await c.screenshot({ path: path.join(process.env.CAPTURAS, "dia-noche-celular.png") });
        exige(!c.errs.length, "errores en el tour del celular: " + c.errs.join(" | ").slice(0, 160));
        // Sin la función: al publicar, las esferas de otra hora vuelven a ser esferas normales y no hay barra
        exige((await api(n, "api/admin/laboratorio/dia-noche", J("PUT", { modo: "yo", probadores: [] }))).s === 200, "no se pudo quitar la función");
        exige((await api(u, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo volver a publicar");
        const pj2 = await (await fetch(TOURS + "/" + id + "/proyecto.json")).json();
        exige(pj2.proyecto.diaNoche === false && !pj2.escenas[0].momentos, "sin la función se publicaron las horas");
        await t.goto(TOURS + "/" + id + "/"); await t.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await t.waitForTimeout(3500);
        exige(!(await t.isVisible(".dn-tour")), "sin la función sigue saliendo la barra");
        exige(!n.errs.length, "errores en el estudio del dueño: " + n.errs.join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/dia-noche", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        for (const x of extras) await x.context().close().catch(() => {});
        await u.context().close(); await n.context().close();
      }
    });
    // Vendedores (Amar, 25 nov 2026: «un creador de links para la cuenta de… mi vendedora… dale autoridad total»)
    await paso("Vendedores: el dueño agrega el correo de su vendedora; ella crea, ve y apaga links de regalo y descuento (y nada más del panel); el dueño ve quién creó cada uno", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const cV = "vendedora@prueba.mx", cC = "cliente-de-vendedora@prueba.mx", n = await pagina(DUENO), v = await pagina(cV), cl = await pagina(cC);
      try {
        await v.waitForTimeout(1500);
        exige(!(await v.$("#ver-links")) && (await api(v, "api/admin/cupones")).s === 403, "una cuenta normal ya puede ver los links");
        // El dueño la agrega en su panel → Links
        await n.click("#ver-cuentas"); await n.waitForSelector('#cuentas [data-dueno="links"]', { timeout: 30000 }); await n.click('#cuentas [data-dueno="links"]'); await n.waitForSelector("#ln-vend", { timeout: 8000 });
        await n.fill("#ln-vend", cV); await n.click("#ln-vend-agregar");
        await n.waitForSelector('.links-vend:has-text("' + cV + '")', { timeout: 8000 });
        // Ella: botón «Links de regalo y descuento», sin el resto del panel
        await v.reload(); await v.waitForTimeout(2500); await cerrarAnuncio(v);
        exige(await v.isVisible("#ver-links") && !(await v.$("#ver-cuentas")), "la vendedora no ve su botón de links (o ve el panel de dueño)");
        await v.click("#ver-links"); await v.waitForSelector("#ln-crear", { timeout: 10000 });
        exige(!(await v.$("#cuentas .rep-tabs")) && !(await v.$("#ln-vend")), "la vendedora ve otras partes del panel");
        await v.fill("#ln-n", "2"); await v.selectOption("#ln-tipo", "des-100"); await v.fill("#ln-nota", "Cliente Juan"); await v.click("#ln-crear");
        await v.waitForSelector('.links-lote:has-text("Cliente Juan")', { timeout: 10000 });
        await v.selectOption("#ln-tipo", "todo-30"); await v.fill("#ln-n", "1"); await v.fill("#ln-nota", "Cliente Ana"); await v.click("#ln-crear");
        await v.waitForSelector('.links-lote:has-text("Cliente Ana")', { timeout: 10000 });
        const mios = ((await api(v, "api/admin/cupones")).d.cupones || []).filter((c) => /Cliente (Juan|Ana)/.test(c.nota));
        exige(mios.length === 3 && mios.every((c) => c.por === cV), "los links de la vendedora no dicen que los creó ella: " + JSON.stringify(mios.map((c) => c.por)));
        // Los apaga y prende como el dueño
        const ana = mios.find((c) => c.nota === "Cliente Ana");
        exige((await api(v, "api/admin/cupones/" + ana.codigo, J("PUT", { activo: false }))).s === 200, "la vendedora no puede apagar un link");
        await api(v, "api/admin/cupones/" + ana.codigo, J("PUT", { activo: true }));
        // Nada más del panel
        for (const r of ["api/admin/cuentas", "api/admin/laboratorio", "api/admin/vendedores", "api/admin/reportes"]) exige((await api(v, r)).s === 403, "la vendedora entra a " + r);
        exige((await api(v, "api/admin/vendedores", J("PUT", { vendedores: [cV, "otro@prueba.mx"] }))).s === 403, "la vendedora puede agregar vendedores");
        // Su cliente lo canjea
        const juan = mios.find((c) => c.nota === "Cliente Juan");
        const r = await api(cl, "api/pagos/canjear", J("POST", { cupon: juan.codigo, plan: "desarrollos" }));
        exige(r.s === 200 && (await api(cl, "api/yo")).d.plan.id === "desarrollos", "el cliente no pudo usar el link de la vendedora: " + r.s);
        // El dueño ve quién creó cada uno
        await n.click('#cuentas [data-dueno="links"]'); await n.waitForSelector('.links-lote:has-text("Cliente Juan")', { timeout: 10000 });
        exige(/lo creó vendedora@prueba\.mx/.test(await n.textContent('.links-lote:has-text("Cliente Juan")')) && /1 de 2 usados/.test(await n.textContent('.links-lote:has-text("Cliente Juan")')), "el dueño no ve que el link lo creó la vendedora (o que ya se usó)");
        if (process.env.CAPTURAS) { await v.click("#ver-links"); await v.click("#ver-links"); await v.waitForSelector('.links-lote:has-text("Cliente Juan")', { timeout: 10000 }); await v.screenshot({ path: path.join(process.env.CAPTURAS, "vendedora-links.png") }); }
        // Quitarla le quita el acceso
        await n.click('[data-ln-vend-quitar="' + cV + '"]'); await n.waitForTimeout(1200);
        exige((await api(v, "api/admin/cupones")).s === 403, "al quitarla sigue entrando a los links");
        exige(!n.errs.length && !v.errs.length, "errores: " + n.errs.concat(v.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/vendedores", J("PUT", { vendedores: [] })).catch(() => {});
        await cl.context().close(); await v.context().close(); await n.context().close();
      }
    });
    // Hotspot de regreso (Amar, 26 nov 2026: «crear un hotspot de retorno… te abre tu imagen equirectangular con un punto…
    // quisiera que este punto también tenga una lupa»). Vidrio líquido, nada que se parezca a 3DVista.
    // Pedido de Amar (27 nov 2026): «meter un candado en las capas para que no se muevan por error como en Photoshop y
    // Affinity». En la lista de Capas, junto al ojo. Con candado la capa se elige, pero no se arrastra, no salen sus
    // esquinas y no se borra con la tecla. Sin la función no sale. Nace Solo yo con su mini tutorial.
    await paso("Candado en las capas (Laboratorio, nace Solo yo): con candado la capa no se mueve ni se borra por error; sin candado sí", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const correoU = "candado@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      try {
        await nuevoTour(u, "Candado"); const id = await idTour(u);
        let d = (await api(u, "api/tours/" + id)).d; const esc = d.proyecto.escenaInicial || d.escenas[0].id, v = (d.escenas.find((e) => e.id === esc) || {}).vista || {}, y = v.yaw || 0, p = (v.pitch || 0) + 0.05;
        d.capas[esc] = [{ id: "pol-candado", tipo: "poligono", nombre: "Área común", visible: true, puntos: [[y - 0.22, p - 0.12], [y + 0.22, p - 0.12], [y + 0.22, p + 0.12], [y - 0.22, p + 0.12]],
          relleno: { color: "#D5FF40", opacidad: 0.35 }, trazo: { color: "#FFFFFF", grosor: 2, opacidad: 1 }, rollover: { activo: false, relleno: { color: "#D5FF40", opacidad: 0.6 }, trazo: { color: "#FFFFFF", grosor: 3, opacidad: 1 } } }];
        exige((await api(u, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudo poner el polígono de prueba");
        const puntos = async () => JSON.stringify((((await api(u, "api/tours/" + id)).d.capas[esc] || []).find((c) => c.id === "pol-candado") || {}).puntos);
        const capa = async () => (((await api(u, "api/tours/" + id)).d.capas[esc] || []).find((c) => c.id === "pol-candado")) || null;
        const arrastrar = async () => {
          await u.click('#lista li[data-id="pol-candado"]'); await u.waitForTimeout(500);
          const b = await u.$$eval("#ed-stage path.cp-pol", (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width * r.height]; }).sort((a, c) => c[2] - a[2])[0]);
          exige(b && b[2] > 400, "no se ve el polígono en la esfera");
          await u.mouse.move(b[0], b[1]); await u.mouse.down();
          for (let i = 1; i <= 10; i++) { await u.mouse.move(b[0] + i * 9, b[1] + i * 4); await u.waitForTimeout(16); }
          await u.mouse.up(); await u.waitForTimeout(2500);
        };
        await u.goto(ESTUDIO + "/#t=" + id); await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await irCapas(u); await pasarGuias(u);
        exige(!(await u.$("#lista .candado")), "sin la función ya sale el candado");
        exige((await api(n, "api/admin/laboratorio/candado", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función");
        await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await irCapas(u);
        // El mini tutorial sale la primera vez
        let guia = "";
        for (let i = 0; i < 12 && !/candado/i.test(guia); i++) { await u.waitForTimeout(700); if (await u.isVisible(".guia-tarjeta").catch(() => false)) { guia = await u.textContent(".guia-tarjeta"); if (!/candado/i.test(guia)) { await u.click('.guia-tarjeta [data-guia="seguir"]').catch(() => {}); guia = ""; } } }
        exige(/Nuevo: candado en las capas/.test(guia), "no salió el mini tutorial del candado: " + guia.slice(0, 80));
        await pasarGuias(u);
        exige(await u.$('#lista [data-candado="pol-candado"]'), "no sale el candado junto al ojo de la capa");
        await u.click('#lista [data-candado="pol-candado"]'); await u.waitForTimeout(2500);
        exige((await capa()).bloqueada === true, "el candado no se guardó en la capa");
        exige(await u.$eval('#lista [data-candado="pol-candado"]', (b) => b.classList.contains("puesto") && b.getAttribute("aria-pressed") === "true"), "el candado no se ve puesto en la lista");
        const antes = await puntos();
        await arrastrar();
        const esquinas = await u.$$eval("#ed-stage .cp-vert", (l) => l.length);
        if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "candado.png") });
        exige((await puntos()) === antes, "con candado el polígono se movió al arrastrarlo");
        exige(esquinas === 0, "con candado siguen saliendo las esquinas para deformarlo: " + esquinas);
        exige(/tiene candado/.test(await u.textContent("body")), "no avisa que la capa tiene candado");
        await u.keyboard.press("Delete"); await u.waitForTimeout(2000);
        exige(await capa(), "con candado la capa se borró con la tecla");
        // Sin candado vuelve a moverse
        await u.click('#lista [data-candado="pol-candado"]'); await u.waitForTimeout(2500);
        exige(!(await capa()).bloqueada, "el candado no se quitó");
        await arrastrar();
        exige((await puntos()) !== antes, "sin candado el polígono ya no se mueve");
        exige(!u.errs.length && !n.errs.length, "errores: " + u.errs.concat(n.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/candado", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await u.context().close(); await n.context().close();
      }
    });
    await paso("Hotspot de regreso (Laboratorio, nace Solo yo): al soltar una esfera sale la ventanita de vidrio; el regreso se pone en la otra esfera 2:1 con lupa; sin marcar, no hay regreso", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]').catch(() => p.keyboard.press("Escape")); } else quieto++; } return vistos; };
      // Arrastrar una esfera de la tira y soltarla en la esfera abierta (x, y: fracción del lienzo)
      const soltar = (p, id, fx, fy) => p.evaluate(([id, fx, fy]) => {
        const li = document.querySelector('#panos-tira li[data-id="' + id + '"]'), st = document.querySelector("#ed-lienzo"), r = st.getBoundingClientRect(), dt = new DataTransfer();
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        li.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
        st.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt }));
        st.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt }));
        li.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
      }, [id, fx, fy]);
      const hs = (d, de, a) => (d.capas[de] || []).find((c) => c.tipo === "hotspot" && c.destino === a);
      const correoU = "regreso@prueba.mx", n = await pagina(DUENO), u = await pagina(correoU);
      try {
        await nuevoTour(u, "Regreso"); const id = await idTour(u);
        await otraEsfera(u, "Calle", "#e95", "#764"); await otraEsfera(u, "Patio", "#bcd", "#876"); await u.waitForTimeout(1500);
        let d = (await api(u, "api/tours/" + id)).d; const [A, B, C] = d.escenas.map((e) => e.id);
        // Sin la función: como siempre (ida y vuelta sin preguntar)
        await irCapas(u); await tutoriales(u); await u.click('#panos-tira li[data-id="' + A + '"]').catch(() => {}); await u.waitForTimeout(1500);
        await soltar(u, B, 0.6, 0.55); await u.waitForTimeout(2500);
        exige(!(await u.$(".rt-pop")), "sin la función ya sale la ventanita de regreso");
        d = (await api(u, "api/tours/" + id)).d;
        exige(hs(d, A, B) && hs(d, B, A), "sin la función ya no se conecta de ida y vuelta");
        // Con la función (probador): su mini tutorial y la ventanita
        exige((await api(n, "api/admin/laboratorio/hotspot-regreso", J("PUT", { modo: "probadores", probadores: [correoU] }))).s === 200, "no se pudo dar la función");
        await u.reload(); await u.waitForTimeout(2500); await cerrarAnuncio(u); await irCapas(u);
        const vistos = await tutoriales(u);
        exige(vistos.some((x) => /hotspot de regreso/i.test(x) && /lupa/.test(x)), "no salió el mini tutorial del hotspot de regreso: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        await soltar(u, B, 0.62, 0.55); await u.waitForTimeout(800);
        exige(await u.isVisible(".rt-pop"), "al soltar la esfera no sale la ventanita");
        exige(/campo\s*→\s*Calle/.test(await u.textContent(".rt-pop")) && (await u.$$(".rt-pop [data-rt-op]")).length >= 4 && await u.isChecked("[data-rt-regreso]"), "la ventanita no trae los hotspots o «Crear hotspot de regreso» marcado");
        const vidrio = await u.$eval(".rt-pop", (e) => getComputedStyle(e).backdropFilter || getComputedStyle(e).webkitBackdropFilter);
        exige(/blur/.test(vidrio), "la ventanita no es de vidrio (sin desenfoque)");
        await u.click('.rt-pop [data-rt-op="2"]'); // Puerta
        if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "regreso-ventanita.png") });
        await u.click(".rt-pop [data-rt-sigue]");
        await u.waitForSelector(".rt-fondo.lista", { timeout: 20000 });
        exige(/Hotspot de regreso/.test(await u.textContent(".rt-modal")) && /Calle/.test(await u.textContent(".rt-modal")), "no se abrió la otra esfera para poner el regreso");
        // La foto 2:1 de la otra esfera trae su color (cielo naranja de «Calle»)
        const cielo = await u.$eval("#rt-canvas", (c) => { const x = c.getContext("2d").getImageData(Math.round(c.width * 0.3), Math.round(c.height * 0.2), 1, 1).data; return [x[0], x[1], x[2]]; });
        exige(cielo[0] > 190 && cielo[2] < 140, "la vista 2:1 no es la esfera de destino (cielo " + cielo.join(",") + ")");
        // Arrastrar el punto: la lupa sale mientras se mueve
        const caja = await u.$eval("#rt-foto", (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
        await u.mouse.move(caja.x + caja.w * 0.25, caja.y + caja.h * 0.45); await u.mouse.down();
        await u.mouse.move(caja.x + caja.w * 0.28, caja.y + caja.h * 0.42, { steps: 4 }); await u.mouse.move(caja.x + caja.w * 0.3, caja.y + caja.h * 0.4, { steps: 4 });
        exige(await u.isVisible("#rt-lupa"), "al arrastrar el punto no sale la lupa");
        const lupaPinta = await u.$eval("#rt-lupa canvas", (c) => { const x = c.getContext("2d").getImageData(60, 60, 1, 1).data; return x[0] + x[1] + x[2] > 60; });
        exige(lupaPinta, "la lupa no muestra la esfera");
        if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "regreso-lupa.png") });
        await u.mouse.up();
        await u.click(".rt-modal [data-rt-anadir]"); await u.waitForTimeout(2500);
        exige(!(await u.$(".rt-fondo")), "al añadir no se cerró la ventana");
        d = (await api(u, "api/tours/" + id)).d;
        const v = hs(d, B, A), ida = hs(d, A, B);
        exige(v && Math.abs(v.yaw - (0.3 - 0.5) * 2 * Math.PI) < 0.03 && Math.abs(v.pitch - (0.4 - 0.5) * Math.PI) < 0.03, "el regreso no quedó donde se soltó el punto: " + JSON.stringify(v && [v.yaw, v.pitch]));
        exige(v.estilo === "puerta" && ida.estilo === "puerta" && v.par === ida.id && ida.par === v.id && (d.capas[B] || []).filter((c) => c.tipo === "hotspot" && c.destino === A).length === 1, "el regreso no quedó con el hotspot elegido (o se duplicó)");
        // Sin marcar: solo la ida
        await soltar(u, C, 0.3, 0.5); await u.waitForTimeout(800);
        await u.click(".rt-check"); await u.waitForTimeout(300);
        exige(/Conectar/.test(await u.textContent(".rt-pop [data-rt-sigue]")), "sin regreso el botón no dice Conectar");
        await u.click(".rt-pop [data-rt-sigue]"); await u.waitForTimeout(2500);
        d = (await api(u, "api/tours/" + id)).d;
        exige(hs(d, A, C) && !hs(d, C, A), "sin marcar el regreso igual se creó");
        // Esc cancela sin tocar nada
        const antes = JSON.stringify(d.capas);
        await soltar(u, B, 0.5, 0.5); await u.waitForTimeout(600); await u.keyboard.press("Escape"); await u.waitForTimeout(2000);
        exige(!(await u.$(".rt-pop")) && JSON.stringify((await api(u, "api/tours/" + id)).d.capas) === antes, "Esc no canceló la conexión");
        exige(!u.errs.length && !n.errs.length, "errores: " + u.errs.concat(n.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/hotspot-regreso", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        await u.context().close(); await n.context().close();
      }
    });
    // Vendedores en el tour (Amar, 27 nov 2026): «tengo 6 vendedores, a cada uno le vamos a hacer publicidad de Meta Ads y
    // queremos ponerle a cada uno su tour con sus datos para que atiendan a los leads y cada quien tenga sus leads».
    // Un solo tour y un link por vendedor (…/?v=lucero). «Únicamente para el plan de Desarrollos».
    await paso("Vendedores en el tour (Laboratorio, nace Solo yo, únicamente Desarrollos): un link por vendedor; con su link el botón de contacto y las fichas le escriben por WhatsApp con su nombre, el celular lo recuerda, la landing también y Estadísticas cuenta por vendedor", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const aWeb = async (p) => { await p.click('#nav button:has-text("Publicar")'); await p.waitForTimeout(600); await p.click('#subtabs button:has-text("Web")'); await p.waitForTimeout(1500); };
      const fila = (i) => '#pub-vend [data-vend-i="' + i + '"]';
      const linkDe = (p, i) => p.textContent(fila(i) + " .vend-link code").catch(() => "");
      const publicado = async (id) => (await (await fetch(TOURS + "/" + id + "/proyecto.json?x=" + Date.now())).json()).proyecto;
      // El botón de contacto del tour (sin el de PDF): su texto y a dónde manda
      const cta = (p) => p.evaluate(() => { const a = document.querySelector(".sk-cta:not(.sk-pdf)"); return a ? { t: a.textContent.trim(), href: a.getAttribute("href") || "" } : null; });
      const abrirTour = async (p, ruta) => { await p.goto(TOURS + ruta); await p.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await p.waitForTimeout(3500); };
      const tocarLote = async (p) => {
        const c = await p.$$eval("path.cp-pol.con-accion", (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width * r.height]; }).filter((x) => x[2] > 200).sort((a, b) => b[2] - a[2])[0]);
        exige(c, "no hay lote que tocar en el tour"); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(800);
      };
      // Una visita: toca contacto (sin abrir WhatsApp) y manda su resumen al salir
      const visitaConContacto = (p) => p.evaluate(() => { const a = document.querySelector(".sk-cta:not(.sk-pdf)"); a.addEventListener("click", (e) => e.preventDefault()); a.click(); window.dispatchEvent(new Event("pagehide")); });
      const sello = Date.now(), cDes = "des-vend-" + sello + "@prueba.mx", cPro = "pro-vend-" + sello + "@prueba.mx";
      const n = await pagina(DUENO), abiertos = [];
      const nueva = async (op) => { const p = await pagina(null, op); abiertos.push(p); return p; };
      try {
        await nuevoTour(n, "Vendedores Tezal"); const id = await idTour(n);
        // un lote, el contacto de siempre del dueño y una landing con su WhatsApp
        let d = (await api(n, "api/tours/" + id)).d;
        const esc = d.proyecto.escenaInicial || d.escenas[0].id, v0 = d.escenas.find((e) => e.id === esc).vista || {}, y = v0.yaw || 0, pt = (v0.pitch || 0) + 0.2;
        d.capas[esc] = (d.capas[esc] || []).concat([{ id: "lote-9", tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.25, pt], [y + 0.25, pt], [y + 0.25, pt + 0.3], [y - 0.25, pt + 0.3]],
          relleno: { color: "#22B573", opacidad: 0.4 }, trazo: { color: "#fff", grosor: 1.5, opacidad: 1 }, lote: { numero: "9", manzana: "3", area: "200", precio: "", lados: [], frente: 0, estado: "disponible" } }]);
        exige(d.skin && d.skin.cta, "el tour nuevo no trae su botón de contacto");
        Object.assign(d.skin.cta, { mostrar: true, texto: "Contactar", enlace: "https://wa.me/524770000000" });
        d.proyecto.landing = Object.assign({}, d.proyecto.landing || {}, { activa: true, contacto: { whatsapp: "4771112233", pais: "52", telefono: "", correo: "", mensaje: "", texto: "" } });
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudo preparar el tour");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
        await aWeb(n); await pasarGuias(n);
        // 1) La tarjeta en Publicar → Web
        exige(await n.isVisible("#pub-vend") && /Vendedores del tour/.test(await n.textContent("#pub-vend")), "en Publicar → Web no está «Vendedores del tour»");
        await n.click('#pub-vend [data-vend="agregar"]'); await n.waitForTimeout(400);
        exige(/Escribe su nombre/.test(await n.textContent(fila(0))), "sin nombre no pide el nombre para dar su link");
        await n.fill(fila(0) + ' [data-vend-k="nombre"]', "Lucero Ruiz"); await n.keyboard.press("Tab"); await n.waitForTimeout(500);
        exige((await linkDe(n, 0)).endsWith("/" + id + "/?v=lucero"), "el link de Lucero no es …/?v=lucero: " + (await linkDe(n, 0)));
        exige(/Falta su WhatsApp/.test(await n.textContent(fila(0))), "sin WhatsApp no avisa que falta");
        await n.fill(fila(0) + ' [data-vend-k="whatsapp"]', "477 123 4567"); await n.waitForTimeout(500);
        exige(!/Falta su WhatsApp/.test(await n.textContent(fila(0))) && /wa\.me\/524771234567\?text=/.test(await n.getAttribute(fila(0) + ' [data-vend="mandar"]', "href")), "con su WhatsApp no sale «Mandárselo» a su número");
        exige(decodeURIComponent(await n.getAttribute(fila(0) + ' [data-vend="mandar"]', "href")).includes("/" + id + "/?v=lucero"), "«Mandárselo» no lleva su link");
        // escribir no saca el cursor del campo
        const foco = await n.evaluate(() => { const a = document.activeElement; return a ? a.tagName + "." + a.className + " " + (a.dataset ? a.dataset.vendK || "" : "") : "nada"; });
        exige(/whatsapp$/.test(foco), "al escribir el WhatsApp el cursor se salió del campo: " + foco);
        await n.click('#pub-vend [data-vend="agregar"]'); await n.waitForTimeout(400);
        await n.fill(fila(1) + ' [data-vend-k="nombre"]', "Juan Pérez"); await n.keyboard.press("Tab"); await n.waitForTimeout(500);
        await n.selectOption(fila(1) + ' [data-vend-k="pais"]', "57"); await n.waitForTimeout(400);
        await n.fill(fila(1) + ' [data-vend-k="whatsapp"]', "310 555 1234"); await n.waitForTimeout(500);
        exige((await linkDe(n, 1)).endsWith("?v=juan") && /wa\.me\/573105551234\?/.test(await n.getAttribute(fila(1) + ' [data-vend="mandar"]', "href")), "Juan (Colombia) no quedó con su link y su +57");
        // un nombre que se repite no pisa el link del otro, y se puede quitar
        await n.click('#pub-vend [data-vend="agregar"]'); await n.waitForTimeout(400);
        await n.fill(fila(2) + ' [data-vend-k="nombre"]', "Lucero Gómez"); await n.keyboard.press("Tab"); await n.waitForTimeout(500);
        exige((await linkDe(n, 2)).endsWith("?v=lucero2"), "otra Lucero no tiene su propio link: " + (await linkDe(n, 2)));
        await n.click(fila(2) + ' [data-vend="quitar"]'); await n.waitForTimeout(600);
        exige((await n.$$("#pub-vend .vend-fila")).length === 2, "no se quitó el vendedor");
        // corregir el nombre no cambia su link
        await n.fill(fila(0) + ' [data-vend-k="nombre"]', "Lucero Ruiz Cruz"); await n.keyboard.press("Tab"); await n.waitForTimeout(500);
        exige((await linkDe(n, 0)).endsWith("?v=lucero"), "al corregir el nombre cambió su link");
        // con la landing publicada, sus links pueden abrir la landing
        await n.click('#pub-vend [data-vend-dest="landing"]'); await n.waitForTimeout(400);
        exige((await linkDe(n, 0)).endsWith("/" + id + "/landing?v=lucero"), "«La landing» no cambió sus links a la landing");
        await n.click('#pub-vend [data-vend-dest="tour"]'); await n.waitForTimeout(400);
        exige(/Publica el tour para que sus links funcionen/.test(await n.textContent("#pub-vend")), "no avisa que hay que publicar");
        await n.waitForTimeout(1500);
        const dv = (await api(n, "api/tours/" + id)).d.proyecto.vendedores;
        exige(dv && dv.lista.map((x) => x.id).join() === "lucero,juan" && dv.lista[1].pais === "57", "los vendedores no se guardaron en el tour: " + JSON.stringify(dv).slice(0, 160));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "vendedores-tarjeta.png") });
        // 2) Publicar: el tour lleva solo lo que se ve (nombre y WhatsApp)
        await n.click("#pub-publicar"); await n.waitForTimeout(3500);
        exige(!(await n.isVisible("#pub-vend .vend-publica")), "después de publicar sigue el aviso de publicar");
        let pv = (await publicado(id)).vendedores;
        exige(pv && pv.lista.map((x) => x.id + ":" + x.whatsapp).join() === "lucero:477 123 4567,juan:310 555 1234" && !("cambio" in pv), "el tour publicado no trae a los vendedores como deben ir: " + JSON.stringify(pv).slice(0, 200));
        // 3) Con el link de Lucero: el botón dice su nombre y le escribe a ella; la ficha del lote también, con el lote escrito
        const t = await nueva(); await abrirTour(t, "/" + id + "/?v=lucero");
        let c = await cta(t);
        exige(c && c.t === "Contactar · Lucero" && c.href.startsWith("https://wa.me/524771234567?text="), "con el link de Lucero el botón no es suyo: " + JSON.stringify(c));
        exige(decodeURIComponent(c.href).endsWith("Hola Lucero, vi el recorrido de Vendedores Tezal y quiero información."), "el primer mensaje no saluda a Lucero: " + decodeURIComponent(c.href));
        await tocarLote(t);
        const fh = await t.getAttribute(".pop .ficha-cta, .pop .fd-cta, .pop a.ft-estado", "href").catch(() => "");
        exige(/^https:\/\/wa\.me\/524771234567\?text=/.test(fh) && decodeURIComponent(fh).includes("Hola Lucero, me interesa el Lote 9"), "la ficha del lote no le escribe a Lucero con el lote: " + decodeURIComponent(fh || ""));
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "vendedores-tour.png") });
        await t.keyboard.press("Escape"); await t.waitForTimeout(300);
        await visitaConContacto(t); await t.waitForTimeout(1200);
        // el mismo celular vuelve con el link normal: le sigue escribiendo a Lucero
        await abrirTour(t, "/" + id + "/"); c = await cta(t);
        exige(c && /Lucero/.test(c.t) && /wa\.me\/524771234567/.test(c.href), "al volver con el link normal ya no le escribe a Lucero: " + JSON.stringify(c));
        // y con el link de Juan, es de Juan (+57)
        await abrirTour(t, "/" + id + "/?v=juan"); c = await cta(t);
        exige(c && c.t === "Contactar · Juan" && /^https:\/\/wa\.me\/573105551234\?/.test(c.href), "con el link de Juan el botón no es suyo: " + JSON.stringify(c));
        await t.evaluate(() => window.dispatchEvent(new Event("pagehide"))); await t.waitForTimeout(1000);
        // 4) Otro celular con el link normal, o con un vendedor que no existe: el contacto de siempre
        const o = await nueva(); await abrirTour(o, "/" + id + "/"); c = await cta(o);
        exige(c && c.t === "Contactar" && c.href === "https://wa.me/524770000000", "con el link normal el botón no es el del dueño: " + JSON.stringify(c));
        await o.evaluate(() => window.dispatchEvent(new Event("pagehide"))); await o.waitForTimeout(800);
        const o2 = await nueva(); await abrirTour(o2, "/" + id + "/?v=nadie"); c = await cta(o2);
        exige(c && c.href === "https://wa.me/524770000000", "con un vendedor que no existe el botón no es el del dueño: " + JSON.stringify(c));
        // 5) En el celular: el botón de Lucero cabe en la pantalla
        const m = await nueva(Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); await abrirTour(m, "/" + id + "/?v=lucero");
        const cm = await m.evaluate(() => { const a = document.querySelector(".sk-cta:not(.sk-pdf)"); if (!a) return null; const r = a.getBoundingClientRect(); return { href: a.getAttribute("href"), ve: r.width > 0, izq: r.left, der: r.right, ancho: innerWidth }; });
        exige(cm && /wa\.me\/524771234567/.test(cm.href) && (!cm.ve || (cm.izq >= 0 && cm.der <= cm.ancho + 0.5)), "en el celular el botón de Lucero no es suyo o se sale de la pantalla: " + JSON.stringify(cm));
        // 6) La landing con el link de Juan: su WhatsApp, «Escríbele a Juan» y el recorrido se abre con su link
        const l = await nueva(); await l.goto(TOURS + "/" + id + "/landing?v=juan"); await l.waitForSelector("[data-wa]", { state: "attached", timeout: 15000 }); await l.waitForTimeout(800);
        const was = await l.$$eval("[data-wa]", (x) => x.map((a) => decodeURIComponent(a.getAttribute("href"))));
        exige(was.length && was.every((h) => h.startsWith("https://wa.me/573105551234?text=Hola Juan, ")), "la landing con el link de Juan no le escribe a Juan: " + was.slice(0, 2).join(" | "));
        exige((await l.textContent("#wa-fija-txt")).trim() === "Escríbele a Juan", "el botón fijo de la landing no dice «Escríbele a Juan»");
        await l.click("#iniciar-360").catch(() => {}); await l.waitForTimeout(600);
        exige((await l.getAttribute("#visor iframe", "src").catch(() => "")) === "./?v=juan", "el recorrido de la landing no se abre con el link de Juan");
        const l2 = await nueva(); await l2.goto(TOURS + "/" + id + "/landing"); await l2.waitForSelector("[data-wa]", { state: "attached", timeout: 15000 });
        exige(/^https:\/\/wa\.me\/524771112233\?/.test(await l2.getAttribute("[data-wa]", "href")), "la landing sin vendedor no usa el WhatsApp de la landing");
        // 7) Estadísticas por vendedor
        await n.waitForTimeout(1500);
        const st = (await api(n, "api/tours/" + id + "/estadisticas?dias=7")).d;
        exige(st.vendedores && st.vendedores.lucero && st.vendedores.lucero.visitas >= 1 && st.vendedores.lucero.contacto >= 1 && st.vendedores.juan && st.vendedores.juan.visitas >= 1 && st.vendedores._ && st.vendedores._.visitas >= 1, "las estadísticas no cuentan por vendedor: " + JSON.stringify(st.vendedores));
        await n.click('#subtabs button:has-text("Estadísticas")'); await n.waitForTimeout(2000);
        const ev = await n.textContent("#est-vend").catch(() => "");
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "vendedores-estadisticas.png") });
        exige(/Lucero Ruiz Cruz\s*\d+\s*1/.test(ev) && /Juan Pérez\s*\d+\s*0/.test(ev) && /Link normal/.test(ev), "Estadísticas no muestra «Por vendedor»: " + ev.slice(0, 160));
        // 8) Un cambio después de publicar pide «Publicar cambios»
        await aWeb(n);
        await n.fill(fila(1) + ' [data-vend-k="whatsapp"]', "310 555 9999"); await n.waitForTimeout(500);
        exige(/Publicar cambios/.test(await n.textContent("#pub-vend .vend-publica").catch(() => "")), "un cambio después de publicar no pide «Publicar cambios»");
        exige(!n.errs.length && !abiertos.some((p) => p.errs.length), "errores: " + n.errs.concat(...abiertos.map((p) => p.errs)).join(" | ").slice(0, 200));
        // 9) Únicamente Desarrollos: aunque la función se abra a Pro y Desarrollos, en Pro no sale ni se publica
        exige((await api(n, "api/admin/laboratorio/vendedores-tour", J("PUT", { modo: "pago" }))).s === 200, "no se pudo abrir la función");
        const pDes = await pagina(cDes), pPro = await pagina(cPro); abiertos.push(pDes, pPro);
        const cuentas = (await api(n, "api/admin/cuentas")).d.cuentas || [], uidDe = (x) => (cuentas.find((k) => k.email === x) || {}).uid;
        for (const [k, plan] of [[cDes, "desarrollos"], [cPro, "pro"]]) exige((await api(n, "api/admin/cuentas/" + uidDe(k), J("PUT", { plan }))).s === 200, "no se pudo poner la cuenta en " + plan);
        const conVend = { lista: [{ id: "ana", nombre: "Ana", pais: "52", whatsapp: "4779998877" }], destino: "tour" };
        for (const [p, nom, sale] of [[pPro, "Vend Pro", false], [pDes, "Vend Des", true]]) {
          await p.reload(); await p.waitForTimeout(2000); await cerrarAnuncio(p);
          await nuevoTour(p, nom); const ip = await idTour(p);
          await aWeb(p);
          if (sale && process.env.CAPTURAS) { await p.waitForSelector(".guia-tarjeta", { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(3200); await p.screenshot({ path: path.join(process.env.CAPTURAS, "vendedores-tutorial.png") }); }
          const vistos = await tutoriales(p);
          exige((await p.isVisible("#pub-vend")) === sale, (sale ? "en Desarrollos no sale" : "en Pro ya sale") + " «Vendedores del tour»");
          if (sale) exige(vistos.some((x) => /Nuevo: vendedores en el tour/.test(x)), "en Desarrollos no salió su mini tutorial: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
          const dp = (await api(p, "api/tours/" + ip)).d; dp.proyecto.vendedores = conVend;
          exige((await api(p, "api/tours/" + ip, J("PUT", dp))).s === 200 && (await api(p, "api/tours/" + ip + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar en " + nom);
          exige(!!(await publicado(ip)).vendedores === sale, sale ? "Desarrollos no publicó a sus vendedores" : "Pro publicó vendedores (es solo de Desarrollos)");
        }
        exige(!pDes.errs.length && !pPro.errs.length, "errores: " + pDes.errs.concat(pPro.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/vendedores-tour", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        for (const p of abiertos) await p.context().close().catch(() => {});
        await n.context().close();
      }
    });
    // Créditos de IA (Amar, 27 nov 2026): «necesito que yo no pague nada nunca, sino que tengan un límite de uso y si
    // quieren usar más, que paguen más». Lo de la licencia del mes se ve en créditos; lo que pasa se paga con un paquete.
    await paso("Créditos de IA (Laboratorio, nace Solo yo): cada licencia trae sus créditos del mes; al acabarse, o al llegar a las 3 voces del tour, se compra un paquete de 300 que no vence y paga solo lo que pasa; la cuenta de prueba no compra", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]'); } else quieto++; } return vistos; };
      const sello = Date.now(), cPro = "pro-cred-" + sello + "@prueba.mx", cGr = "gr-cred-" + sello + "@prueba.mx";
      const n = await pagina(DUENO), abiertos = [];
      const fun = async (k) => (((await api(n, "api/admin/laboratorio")).d.funciones || []).find((f) => f.clave === k) || {});
      const antes = { "voz-ia": await fun("voz-ia"), "creditos-ia": await fun("creditos-ia") };
      const texto = (letras) => ("Este es el recorrido de Lomas del Encino, con casa club y lago. ".repeat(30)).slice(0, letras);
      const voz = (pg, t, letras) => api(pg, "api/tours/" + t + "/voz/audio", J("POST", { texto: texto(letras), voz: "prueba-ana" }));
      try {
        const p = await pagina(cPro, { sonido: true }), g = await pagina(cGr, { sonido: true }); abiertos.push(p, g);
        const cuentas = (await api(n, "api/admin/cuentas")).d.cuentas || [], uidDe = (c) => (cuentas.find((x) => x.email === c) || {}).uid;
        exige((await api(n, "api/admin/cuentas/" + uidDe(cPro), J("PUT", { plan: "pro" }))).s === 200, "no se pudo poner la cuenta en Pro");
        for (const k of ["voz-ia", "creditos-ia"]) exige((await api(n, "api/admin/laboratorio/" + k, J("PUT", { modo: "probadores", probadores: [cPro, cGr] }))).s === 200, "no se pudo dar " + k + " a las cuentas de prueba");
        await p.reload(); await p.waitForTimeout(2000); await cerrarAnuncio(p);
        const nuevo = async (pg, nombre) => (await api(pg, "api/tours", J("POST", { nombre }))).d.id;
        await nuevoTour(p, "Creditos A"); const t1 = await idTour(p), t2 = await nuevo(p, "Creditos B"), t3 = await nuevo(p, "Creditos C"); // Interfaz pide una esfera
        let e = (await api(p, "api/voz?tour=" + t1)).d;
        exige(e.comprar === true && e.comprados === 0 && e.credito === 100 && e.paquete === 300 && e.tope === 5000, "la licencia Pro no ve sus créditos o no puede comprar: " + JSON.stringify(e).slice(0, 200));
        // 1) Las 3 voces del tour salen de lo del mes; la cuarta pide créditos comprados
        let r = await voz(p, t1, 200); exige(r.s === 200 && r.d.pagados === 0, "la primera voz no salió de lo del mes: " + r.s);
        r = await voz(p, t1, 200); exige(r.s === 200 && r.d.pagados === 0, "la segunda voz no salió de lo del mes: " + r.s);
        r = await voz(p, t1, 200); exige(r.s === 200 && r.d.pagados === 0, "la tercera voz no salió de lo del mes: " + r.s);
        r = await voz(p, t1, 250);
        exige(r.s === 429 && r.d.limite === "creditos" && /ya creó sus 3 voces/.test(r.d.error) && /compra créditos de IA/i.test(r.d.error), "la cuarta voz del tour sin créditos comprados no pide comprar: " + r.s + " " + JSON.stringify(r.d).slice(0, 160));
        // 2) En la ventana: el saldo en créditos, el botón para comprar y su mini tutorial en Interfaz
        await p.goto(ESTUDIO + "/#t=" + t1); await p.reload(); await p.waitForTimeout(2500); await cerrarAnuncio(p);
        await p.click('#nav button:has-text("Interfaz")'); await p.waitForTimeout(1800);
        const vistos = await tutoriales(p);
        exige(vistos.some((x) => /Nuevo: créditos de IA/.test(x)), "no salió el mini tutorial de los créditos: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        await p.click("#sk-voz-crear"); await p.waitForSelector("#dlg-voz[open] .vz-voz", { timeout: 8000 });
        await p.fill('#dlg-voz [data-vz-campo="texto"]', texto(250)); await p.waitForTimeout(300);
        exige(/ya creó sus 3 voces/.test(await p.textContent("#vz-saldo")) && /compra créditos/i.test(await p.textContent("#vz-saldo")) && await p.isVisible("#vz-comprar") && await p.isDisabled('#dlg-voz [data-vz="audio"]'), "la ventana no dice que hace falta comprar créditos: " + (await p.textContent("#vz-saldo")));
        if (process.env.CAPTURAS) await p.screenshot({ path: path.join(process.env.CAPTURAS, "creditos-ventana.png") });
        // 3) Comprar: el paquete de 300 por $299, se paga y queda en la cuenta
        await p.click("#vz-comprar"); await p.waitForSelector("#dlg-pago[open]", { timeout: 5000 }); await p.waitForTimeout(800);
        exige(/Créditos de IA/.test(await p.textContent("#dlg-pago")) && /300 créditos/.test(await p.textContent("#dlg-pago")) && /Pagar (\$299 con|\$17 USD con)/.test(await p.textContent("#dlg-pago [data-dp-pagar]")), "la ventana de pago no ofrece los 300 créditos por $299 (o 17 USD fuera de México): " + (await p.textContent("#dlg-pago")).slice(-160));
        if (process.env.CAPTURAS) await p.screenshot({ path: path.join(process.env.CAPTURAS, "creditos-pago.png") });
        await p.click("#dlg-pago [data-dp-pagar]");
        await p.waitForFunction(() => /Tienes 300 créditos de IA más/.test((document.querySelector("#dlg-pago[open]") || {}).textContent || ""), null, { timeout: 20000 });
        e = (await api(p, "api/voz?tour=" + t1)).d;
        exige(e.comprados === 300, "el paquete no quedó en la cuenta: " + e.comprados);
        // 4) Con créditos comprados la cuarta voz sí sale y paga solo lo suyo (250 letras = 3 créditos)
        r = await voz(p, t1, 250);
        exige(r.s === 200 && r.d.pagados === 3 && r.d.comprados === 297, "la cuarta voz no se pagó con 3 créditos comprados: " + r.s + " " + JSON.stringify(r.d).slice(0, 160));
        // 5) Al acabarse lo del mes (5,000 letras), solo lo que pasa sale de lo comprado
        for (const [t, l] of [[t2, 1200], [t2, 1200], [t3, 1000]]) { r = await voz(p, t, l); exige(r.s === 200 && r.d.pagados === 0, "una voz dentro de lo del mes gastó créditos comprados: " + JSON.stringify(r.d).slice(0, 120)); } // con las 600 de t1 llegan a 4,000 del mes
        r = await voz(p, t3, 1200);
        exige(r.s === 200 && r.d.pagados === 2 && r.d.usadas === 5000 && r.d.comprados === 295, "al pasar de lo del mes no pagó solo lo que sobra (1,000 del mes + 2 créditos): " + JSON.stringify(r.d).slice(0, 200));
        e = (await api(p, "api/voz?tour=" + t2)).d;
        exige(e.comprados === 295 && e.usadas === 5000, "el saldo no quedó: " + JSON.stringify(e).slice(0, 160));
        // 6) La cuenta de prueba no tiene voces ni compra créditos
        e = (await api(g, "api/voz")).d;
        exige(e.comprar === false && e.tope === 0, "la cuenta de prueba puede comprar créditos: " + JSON.stringify(e).slice(0, 160));
        r = await api(g, "api/pagos/checkout", J("POST", { plan: "creditos", metodo: "mercadopago" }));
        exige(r.s === 400 && /licencias Pro y Desarrollos/.test(r.d.error), "la cuenta de prueba pudo comprar créditos: " + r.s);
        exige(!n.errs.length && !p.errs.length && !g.errs.length, "errores: " + n.errs.concat(p.errs, g.errs).join(" | ").slice(0, 200));
      } finally {
        for (const k of ["voz-ia", "creditos-ia"]) await api(n, "api/admin/laboratorio/" + k, J("PUT", { modo: antes[k].modo || "yo", probadores: antes[k].probadores || [] })).catch(() => {});
        for (const p of abiertos) await p.context().close().catch(() => {});
        await n.context().close();
      }
    });
    // Asesor con IA en el tour (Amar, 27 nov 2026): «un chat en el tour que le contesta al cliente a cualquier hora:
    // precios, qué lotes siguen disponibles… y cuando se interesa, se lo pasa al vendedor». Lo paga el dueño con créditos.
    await paso("Asesor con IA (Laboratorio, nace Solo yo): se prende en Interfaz con lo que debe saber; en el tour contesta con los lotes de verdad y pasa al WhatsApp (el del vendedor de su link); cada conversación usa 1 crédito y sin créditos ofrece el WhatsApp; sin la función no sale", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const charla = (pg, id, s, m) => api(pg, "a/" + id, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ s, m }) });
      const sello = Date.now(), cPro = "pro-asesor-" + sello + "@prueba.mx";
      const n = await pagina(DUENO), abiertos = [];
      const nueva = async (op) => { const p = await pagina(null, op); abiertos.push(p); return p; };
      const fun = async (k) => (((await api(n, "api/admin/laboratorio")).d.funciones || []).find((f) => f.clave === k) || {});
      const LABS = ["asesor-ia", "voz-ia", "creditos-ia"], antes = {};
      for (const k of LABS) antes[k] = await fun(k);
      const esperarRespuesta = async (pg, k) => { await pg.waitForFunction((k) => document.querySelectorAll("#as-lista .as-m.a").length >= k && !document.querySelector("#as-lista .as-escribe"), k, { timeout: 15000 }); return pg.evaluate(() => { const l = [...document.querySelectorAll("#as-lista .as-m.a")]; return l[l.length - 1].textContent; }); };
      try {
        await nuevoTour(n, "Asesor Lomas"); const id = await idTour(n);
        let d = (await api(n, "api/tours/" + id)).d;
        const esc = d.proyecto.escenaInicial || d.escenas[0].id, v0 = d.escenas.find((e) => e.id === esc).vista || {}, y = v0.yaw || 0, pt = (v0.pitch || 0) + 0.2;
        const lote = (num, estado, precio, dy) => ({ id: "lote-" + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, pt], [y + dy, pt], [y + dy, pt + 0.3], [y - 0.1 + dy, pt + 0.3]], relleno: { color: "#22B573", opacidad: 0.4 }, trazo: { color: "#fff", grosor: 1.5, opacidad: 1 }, lote: { numero: num, manzana: "3", area: "200", precio, lados: [], frente: 0, estado } });
        d.capas[esc] = (d.capas[esc] || []).concat([lote("9", "disponible", "350000", 0), lote("10", "apartado", "360000", 0.12), lote("11", "vendido", "370000", 0.24)]);
        Object.assign(d.skin.cta, { mostrar: true, texto: "Contactar", enlace: "https://wa.me/524770000000" });
        d.proyecto.vendedores = { lista: [{ id: "lucero", nombre: "Lucero Ruiz", pais: "52", whatsapp: "4771234567" }], destino: "tour" };
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudo preparar el tour");
        // 1) En Interfaz: se prende y se le escribe lo que debe saber
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
        await n.click('#nav button:has-text("Interfaz")'); await n.waitForTimeout(1500); await pasarGuias(n);
        exige(await n.isVisible("#sk-asesor-grupo") && !(await n.$('#sk-asesor-grupo [data-sk-k="asesor.info"]')), "en Interfaz no está «Asesor con IA» (apagado de inicio)");
        await n.click('#sk-asesor-grupo .interruptor'); await n.waitForTimeout(600);
        await n.fill('#sk-asesor-grupo [data-sk-k="asesor.nombre"]', "Sofía");
        await n.fill('#sk-asesor-grupo [data-sk-k="asesor.info"]', "Enganche desde 10% y mensualidades a 24 meses. Visitas los sábados de 10 a 2.");
        await n.waitForTimeout(1500);
        exige(await n.$("#sk-lienzo .sk-asesor, .sk-asesor"), "la vista previa del tour no trae «Pregunta al asesor»");
        d = (await api(n, "api/tours/" + id)).d;
        exige(d.skin.asesor && d.skin.asesor.mostrar === true && d.skin.asesor.nombre === "Sofía" && /Enganche desde 10%/.test(d.skin.asesor.info), "lo del asesor no se guardó: " + JSON.stringify(d.skin.asesor));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "asesor-interfaz.png") });
        exige((await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar");
        const pub = await (await fetch(TOURS + "/" + id + "/proyecto.json?x=" + Date.now())).json();
        exige(pub.proyecto.asesorIA === true && pub.skin.asesor.nombre === "Sofía", "el tour publicado no trae al asesor");
        // 2) En el tour: «Pregunta al asesor», contesta con los lotes de verdad y lo que escribió el dueño, y pasa al WhatsApp
        const t = await nueva(); await t.goto(TOURS + "/" + id + "/"); await t.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await t.waitForTimeout(3500);
        exige(await t.isVisible(".sk-asesor"), "el tour no trae el botón «Pregunta al asesor»");
        await t.click(".sk-asesor"); await t.waitForSelector("#asesor:not([hidden]) .as-caja", { timeout: 5000 });
        exige(/Hola, soy Sofía de Asesor Lomas/.test(await t.textContent("#as-lista")), "el asesor no saluda con su nombre: " + (await t.textContent("#as-lista")));
        await t.click('#as-sug button:has-text("disponibles")');
        let resp = await esperarRespuesta(t, 2);
        exige(/hay 1 lote disponible/.test(resp) && /lote 9 de la manzana 3/.test(resp), "el asesor no contestó con los lotes del tour: " + resp);
        await t.fill("#as-txt", "¿Cuánto es el enganche y las mensualidades?"); await t.press("#as-txt", "Enter");
        resp = await esperarRespuesta(t, 3);
        exige(/Enganche desde 10%/.test(resp), "el asesor no usó lo que escribió el dueño: " + resp);
        await t.fill("#as-txt", "Quiero agendar una visita"); await t.press("#as-txt", "Enter");
        await esperarRespuesta(t, 4);
        const wa = await t.getAttribute("#as-lista .as-wa", "href").catch(() => "");
        exige(/^https:\/\/wa\.me\/524770000000\?text=/.test(wa) && decodeURIComponent(wa).includes("vengo del asesor del tour de Asesor Lomas. Quiero agendar una visita."), "el asesor no pasa al WhatsApp del tour con lo que quiere: " + decodeURIComponent(wa || ""));
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "asesor-tour.png") });
        // con el link de un vendedor, pasa al WhatsApp de ese vendedor
        const tv = await nueva(); await tv.goto(TOURS + "/" + id + "/?v=lucero"); await tv.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await tv.waitForTimeout(3000);
        await tv.click(".sk-asesor"); await tv.waitForSelector("#asesor .as-caja"); await tv.click('#as-sug button:has-text("visita")'); await esperarRespuesta(tv, 2);
        const wv = await tv.getAttribute("#as-lista .as-wa", "href").catch(() => "");
        exige(/^https:\/\/wa\.me\/524771234567\?text=/.test(wv) && decodeURIComponent(wv).startsWith("https://wa.me/524771234567?text=Hola Lucero, vengo del asesor del tour"), "con el link de Lucero no pasa a su WhatsApp: " + decodeURIComponent(wv || ""));
        // en el celular, en las 5 plantillas: el botón se ve, cabe y no se encima con nada; el chat sale como hoja desde abajo
        const choques = (pg) => pg.evaluate(() => {
          const W = innerWidth, H = innerHeight, ve = (e) => { const st = getComputedStyle(e); if (st.display === "none" || st.visibility === "hidden") return null; for (let x = e; x && x !== document.body; x = x.parentElement) if (+getComputedStyle(x).opacity < 0.05 || getComputedStyle(x).display === "none") return null; const r = e.getBoundingClientRect(); return r.width >= 4 && r.height >= 4 ? r : null; };
          const a = [...document.querySelectorAll("#pv-ui .sk-asesor")].map((e) => [e, ve(e)]).find(([, r]) => r);
          if (!a) return { sin: true };
          const [ae, ar] = a, nom = (e) => (typeof e.className === "string" && e.className ? e.className.split(" ")[0] : e.tagName.toLowerCase()) + "«" + (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 16) + "»";
          const otros = [...document.querySelectorAll("#pv-ui *")].filter((e) => e !== ae && !ae.contains(e) && !e.contains(ae) && (e.matches("button, a, .sk-btn, .sk-leyenda, .sk-pil, .nr, .b-brujula, h2, [data-txt]") || [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()))).map((e) => [e, ve(e)]).filter(([, r]) => r && r.width * r.height < W * H * 0.3);
          const malos = otros.filter(([, r]) => Math.min(r.right, ar.right) - Math.max(r.left, ar.left) > 3 && Math.min(r.bottom, ar.bottom) - Math.max(r.top, ar.top) > 3).map(([e]) => nom(e));
          return { fuera: ar.left < -1 || ar.top < -1 || ar.right > W + 1 || ar.bottom > H + 1, malos };
        });
        const malCel = [];
        for (const pl of ["cine", "desarrollo", "dock", "brujula", "interior"]) {
          d = (await api(n, "api/tours/" + id)).d; d.skin.plantilla = pl;
          exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200 && (await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar con la plantilla " + pl);
          const m = await nueva(Object.assign({}, devices["iPhone 13"], { acceptDownloads: false })); await m.goto(TOURS + "/" + id + "/"); await m.waitForSelector("#pv-stage canvas", { timeout: 30000 }); await m.waitForTimeout(3500);
          const c = await choques(m);
          if (c.sin) malCel.push(pl + ": no se ve el botón"); else if (c.fuera || c.malos.length) malCel.push(pl + ": " + (c.fuera ? "se sale de la pantalla " : "") + c.malos.join(", "));
          if (process.env.CAPTURAS) await m.screenshot({ path: path.join(process.env.CAPTURAS, "asesor-cel-" + pl + ".png") });
          if (pl === "cine") {
            await m.locator(".sk-asesor >> visible=true").first().tap(); await m.waitForSelector("#asesor .as-caja");
            const cm = await m.evaluate(() => { const r = document.querySelector(".as-caja").getBoundingClientRect(); return { w: r.width, abajo: r.bottom, iw: innerWidth, ih: innerHeight }; });
            exige(Math.abs(cm.w - cm.iw) < 1 && Math.abs(cm.abajo - cm.ih) < 1, "en el celular el chat no sale como hoja desde abajo: " + JSON.stringify(cm));
            if (process.env.CAPTURAS) await m.screenshot({ path: path.join(process.env.CAPTURAS, "asesor-celular.png") });
          }
          await m.context().close(); abiertos.splice(abiertos.indexOf(m), 1);
        }
        exige(!malCel.length, "en el celular el botón del asesor falla: " + malCel.join(" | "));
        // 3) Una conversación tiene tope de mensajes
        const s16 = "tope" + sello.toString(36);
        for (let i = 0; i < 16; i++) { const r = await charla(n, id, s16, [{ r: "u", t: "Pregunta " + i }]); exige(r.s === 200 && r.d.r && !r.d.fin, "el mensaje " + (i + 1) + " de la conversación no se contestó: " + r.s); }
        let r = await charla(n, id, s16, [{ r: "u", t: "Una más" }]);
        exige(r.s === 200 && r.d.fin === true, "la conversación pasó de 16 mensajes: " + JSON.stringify(r.d).slice(0, 120));
        exige(!n.errs.length && !abiertos.some((p) => p.errs.length), "errores: " + n.errs.concat(...abiertos.map((p) => p.errs)).join(" | ").slice(0, 200));
        // 4) Pro: sin la función no sale; con ella, cada conversación usa 1 crédito y sin créditos ofrece el WhatsApp
        const p = await pagina(cPro); abiertos.push(p);
        const cuentas = (await api(n, "api/admin/cuentas")).d.cuentas || [], uidDe = (c) => (cuentas.find((x) => x.email === c) || {}).uid;
        exige((await api(n, "api/admin/cuentas/" + uidDe(cPro), J("PUT", { plan: "pro" }))).s === 200, "no se pudo poner la cuenta en Pro");
        const nuevo = async (nombre) => (await api(p, "api/tours", J("POST", { nombre }))).d.id;
        const ta = await nuevo("Asesor Pro"), tb = await nuevo("Voces 1"), tc = await nuevo("Voces 2");
        d = (await api(p, "api/tours/" + ta)).d; d.skin = Object.assign({}, d.skin || {}, { asesor: { mostrar: true, nombre: "", info: "" } });
        exige((await api(p, "api/tours/" + ta, J("PUT", d))).s === 200 && (await api(p, "api/tours/" + ta + "/publicar", { method: "POST" })).s === 200, "no se pudo publicar el tour Pro");
        r = await charla(n, ta, "sinfuncion" + sello.toString(36), [{ r: "u", t: "Hola" }]);
        exige(r.s === 404 && (await (await fetch(TOURS + "/" + ta + "/proyecto.json?x=" + Date.now())).json()).proyecto.asesorIA === false, "sin la función el tour publicó al asesor: " + r.s);
        for (const k of LABS) exige((await api(n, "api/admin/laboratorio/" + k, J("PUT", { modo: "probadores", probadores: [cPro] }))).s === 200, "no se pudo dar " + k);
        exige((await api(p, "api/tours/" + ta + "/publicar", { method: "POST" })).s === 200 && (await (await fetch(TOURS + "/" + ta + "/proyecto.json?x=" + Date.now())).json()).proyecto.asesorIA === true, "con la función el tour Pro no publicó al asesor");
        const usadas = async () => (await api(p, "api/voz")).d.usadas;
        const u0 = await usadas();
        r = await charla(n, ta, "pro1" + sello.toString(36), [{ r: "u", t: "Hola" }]); exige(r.s === 200 && r.d.r, "la primera conversación no se contestó: " + r.s);
        exige((await usadas()) === u0 + 100, "la conversación no usó 1 crédito (100 letras): " + u0 + " → " + (await usadas()));
        r = await charla(n, ta, "pro1" + sello.toString(36), [{ r: "u", t: "Hola" }, { r: "a", t: r.d.r }, { r: "u", t: "¿Y precios?" }]);
        exige(r.s === 200 && (await usadas()) === u0 + 100, "el segundo mensaje de la misma conversación volvió a cobrar");
        const vozDe = (t, l) => api(p, "api/tours/" + t + "/voz/audio", J("POST", { texto: ("Este es el recorrido del desarrollo con casa club. ".repeat(30)).slice(0, l), voz: "prueba-ana" }));
        for (const [t, l] of [[tb, 1200], [tb, 1200], [tc, 1200], [tc, 1200]]) { const v = await vozDe(t, l); exige(v.s === 200, "no se pudo crear una voz para gastar los créditos: " + v.s + " " + JSON.stringify(v.d).slice(0, 120)); }
        exige((await usadas()) === u0 + 100 + 4800, "las voces no se contaron: " + (await usadas()));
        r = await charla(n, ta, "pro2" + sello.toString(36), [{ r: "u", t: "Hola" }]); exige(r.s === 200 && r.d.r, "con 1 crédito del mes la conversación no salió: " + JSON.stringify(r.d).slice(0, 120));
        r = await charla(n, ta, "pro3" + sello.toString(36), [{ r: "u", t: "Hola" }]);
        exige(r.s === 200 && r.d.sinCreditos === true, "sin créditos el asesor siguió contestando: " + JSON.stringify(r.d).slice(0, 120));
        exige(!n.errs.length && !p.errs.length, "errores: " + n.errs.concat(p.errs).join(" | ").slice(0, 200));
      } finally {
        for (const k of LABS) await api(n, "api/admin/laboratorio/" + k, J("PUT", { modo: antes[k].modo || "yo", probadores: antes[k].probadores || [] })).catch(() => {});
        for (const p of abiertos) await p.context().close().catch(() => {});
        await n.context().close();
      }
    });
    // Reel del tour (Amar, 28 nov 2026): «lo más importante es lo del reel». Un video vertical para Instagram, Facebook y
    // TikTok que sale del tour mismo, hecho en la compu del usuario: no gasta créditos ni servidor.
    await paso("Reel del tour (Laboratorio, nace Solo yo): Publicar → Reel graba un video vertical 1080×1920 que gira por las esferas con los lotes, la música y la voz con subtítulos, y lo deja descargar; sin la función no sale", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const cR = "reel-" + Date.now() + "@prueba.mx";
      const n = await pagina(DUENO), abiertos = [];
      const antes = (((await api(n, "api/admin/laboratorio")).d.funciones || []).find((f) => f.clave === "reel-tour") || {});
      try {
        exige(antes.clave === "reel-tour" && (antes.modo || "yo") === "yo", "«Reel del tour» no está en el Laboratorio o no nace «Solo yo»: " + JSON.stringify(antes).slice(0, 120));
        await nuevoTour(n, "Reel Tezal"); const id = await idTour(n);
        await otraEsfera(n, "Casa club", "#d9a066", "#7a9a55");
        await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(700);
        await n.setInputFiles("#m-archivo", { name: "fondo.wav", mimeType: "audio/wav", buffer: wavPrueba(20) }); await n.waitForTimeout(3500);
        const texto = "Bienvenido a Reel Tezal. Recorre los lotes con vista al campo. Agenda tu visita hoy mismo.";
        const vz = await api(n, "api/tours/" + id + "/voz/audio", J("POST", { texto, voz: "prueba-ana" }));
        exige(vz.s === 200 && vz.d && vz.d.ruta, "no se pudo crear la voz del tour: " + vz.s + " " + JSON.stringify(vz.d).slice(0, 120));
        let d = (await api(n, "api/tours/" + id)).d;
        exige(d.proyecto.musica && d.proyecto.musica.archivo, "la música no quedó en el tour");
        d.proyecto.vozTour = { archivo: vz.d.ruta, nombre: "Ana", peso: vz.d.peso, texto };
        const esc = d.proyecto.escenaInicial || d.escenas[0].id, v0 = d.escenas.find((e) => e.id === esc).vista || {}, y = v0.yaw || 0, pt = (v0.pitch || 0) + 0.25;
        const lote = (num, dy) => ({ id: "lote-" + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, pt], [y + dy, pt], [y + dy, pt + 0.3], [y - 0.1 + dy, pt + 0.3]], relleno: { color: "#22B573", opacidad: 0.5 }, trazo: { color: "#fff", grosor: 2, opacidad: 1 }, lote: { numero: num, manzana: "3", estado: "disponible", precio: "350000" } });
        d.capas[esc] = (d.capas[esc] || []).concat([lote("9", 0), lote("10", 0.12)]);
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200 && (await api(n, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "no se pudo preparar y publicar el tour");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
        await n.evaluate(() => localStorage.setItem("mz-reel-ancho", "2048")); // la nube de pruebas dibuja sin tarjeta de video: fotos más chicas
        // 1) Publicar → Reel: las esferas (las dos marcadas), los textos, el sonido y la vista previa
        await n.click('#nav button:has-text("Publicar")'); await n.waitForTimeout(900);
        exige(await n.isVisible('#subtabs button:has-text("Reel")'), "en Publicar no está «Reel»");
        await n.click('#subtabs button:has-text("Reel")'); await n.waitForTimeout(1500); await pasarGuias(n);
        const f0 = await n.evaluate(() => ({ esf: document.querySelectorAll("#rl-form [data-rl-esf]").length, marcadas: document.querySelectorAll("#rl-form [data-rl-esf]:checked").length, titulo: (document.getElementById("rl-titulo") || {}).value,
          musica: !!document.querySelector('[data-rl-op="musica"]:checked'), voz: !!document.querySelector('[data-rl-op="voz"]:checked'), subt: !!document.querySelector('[data-rl-op="subtitulos"]:checked'), link: (document.querySelector("#rl-form .comp-tarjeta:nth-of-type(2) .nota b") || {}).textContent || "" }));
        exige(f0.esf === 2 && f0.marcadas === 2 && f0.titulo === "Reel Tezal" && f0.musica && f0.voz && f0.subt && new RegExp(id).test(f0.link), "Reel no trae las esferas, el nombre, la música, la voz o el link: " + JSON.stringify(f0));
        const colores = () => n.evaluate(() => { const c = document.getElementById("rl-lienzo"), x = c.getContext("2d"), px = x.getImageData(0, 0, 1080, 1920).data, vistos = new Set(); let luz = 0;
          for (let i = 0; i < px.length; i += 4 * 997) { vistos.add((px[i] >> 4) + "," + (px[i + 1] >> 4) + "," + (px[i + 2] >> 4)); luz += px[i] + px[i + 1] + px[i + 2]; } return { distintos: vistos.size, luz: luz / (px.length / (4 * 997)) }; });
        const prev = await colores();
        exige(prev.distintos > 8 && prev.luz > 60, "la vista previa del reel está vacía: " + JSON.stringify(prev));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "reel-antes.png") });
        // 2) Crear: arma las esferas, graba (se ve mientras) y deja el video
        await n.click('[data-rl="crear"]');
        await n.waitForFunction(() => /Creando tu reel/.test((document.querySelector("#rl-accion h3") || {}).textContent || "") && /\d+%/.test((document.getElementById("rl-paso") || {}).textContent || "") && parseInt(document.getElementById("rl-paso").textContent) >= 15, null, { timeout: 120000 });
        const durante = await colores();
        exige(durante.distintos > 8 && durante.luz > 60, "mientras graba, el reel no muestra las esferas: " + JSON.stringify(durante));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "reel-grabando.png") });
        await n.waitForFunction(() => /Tu reel está listo/.test((document.querySelector("#rl-accion h3") || {}).textContent || ""), null, { timeout: 120000 });
        const hecho = await n.evaluate(async () => {
          const a = document.getElementById("rl-descargar"), v = document.getElementById("rl-video");
          if (!a || v.hidden) return { sin: true };
          if (v.readyState < 1) await new Promise((ok) => { v.onloadedmetadata = ok; setTimeout(ok, 5000); });
          const b = await (await fetch(a.href)).arrayBuffer(); let rms = -1;
          try { const ac = new OfflineAudioContext(1, 16000, 16000), au = await ac.decodeAudioData(b.slice(0)), ch = au.getChannelData(0), i0 = Math.floor(au.sampleRate * 1.5), i1 = Math.min(ch.length, Math.floor(au.sampleRate * 7)); let s2 = 0; for (let i = i0; i < i1; i++) s2 += ch[i] * ch[i]; rms = Math.sqrt(s2 / Math.max(1, i1 - i0)); } catch (e) { rms = -2; }
          return { nombre: a.getAttribute("download"), peso: b.byteLength, w: v.videoWidth, h: v.videoHeight, rms, texto: document.querySelector("#rl-accion p").textContent };
        });
        exige(!hecho.sin && /^reel-tezal-reel\.mp4$/.test(hecho.nombre) && /MP4/.test(hecho.texto) && hecho.peso > 40000 && hecho.w === 1080 && hecho.h === 1920, "el reel no quedó como video vertical 1080×1920 para descargar: " + JSON.stringify(hecho));
        exige(hecho.rms > 0.003, "el reel no trae el sonido (música y voz): " + JSON.stringify(hecho));
        // La regla de montaje (Amar: «si va todo para la derecha, que la siguiente no vaya hacia la izquierda»): el reel
        // solo cambia de lado después de una toma neutra (se acerca o se abre sin moverse de lado)
        const regla = await n.evaluate(() => { const C = window.__reelClaves || []; let ant = 0, neutra = true, faltas = 0, mov = 0; C.forEach((K) => { for (let k = 1; k < K.length; k++) { const d = K[k].yaw - K[k - 1].yaw, sg = Math.abs(d) < 0.02 ? 0 : Math.sign(d); if (!sg) { neutra = true; continue; } mov++; if (ant && sg !== ant && !neutra) faltas++; ant = sg; neutra = false; } }); return { esferas: C.length, mov, faltas }; });
        exige(regla.esferas === 2 && regla.mov >= 2 && regla.faltas === 0, "el reel cambia de lado sin una toma neutra en medio (regla de montaje): " + JSON.stringify(regla));
        const [dl] = await Promise.all([n.waitForEvent("download", { timeout: 10000 }), n.click("#rl-descargar")]);
        exige(/^reel-tezal-reel\.(mp4|webm)$/.test(dl.suggestedFilename()), "la descarga no es el reel: " + dl.suggestedFilename());
        if (process.env.CAPTURAS) { await n.screenshot({ path: path.join(process.env.CAPTURAS, "reel-listo.png") }); await dl.saveAs(path.join(process.env.CAPTURAS, dl.suggestedFilename())); }
        // Donde el navegador no tiene WebCodecs se graba en tiempo real (MediaRecorder): también sale el video
        await n.evaluate(() => localStorage.setItem("mz-reel-modo", "tiempo-real"));
        await n.evaluate(() => { const i = document.querySelectorAll("#rl-form [data-rl-esf]")[1]; i.checked = false; i.dispatchEvent(new Event("change", { bubbles: true })); }); await n.waitForTimeout(400); // una sola esfera
        await n.click('[data-rl="crear"]');
        await n.waitForFunction(() => /Tu reel está listo/.test((document.querySelector("#rl-accion h3") || {}).textContent || "") || /rl-error/.test(document.getElementById("rl-accion").innerHTML), null, { timeout: 120000 });
        const tr = await n.evaluate(async () => { const a = document.getElementById("rl-descargar"); return a ? { peso: (await (await fetch(a.href)).arrayBuffer()).byteLength, nombre: a.getAttribute("download") } : { error: document.getElementById("rl-accion").textContent }; });
        exige(tr.peso > 20000 && /^reel-tezal-reel\.(mp4|webm)$/.test(tr.nombre), "grabando en tiempo real no salió el video: " + JSON.stringify(tr));
        await n.evaluate(() => localStorage.removeItem("mz-reel-modo"));
        // Reporte de vlady hdz (2 dic 2026, Safari en Mac): «se queda atorado en el 1%». El codificador de Safari se guarda los
        // cuadros y su fila no baja hasta que suelta. Aquí se imita ese codificador: el reel tiene que terminar igual.
        await n.evaluate(() => {
          const Real = window.VideoEncoder; window.__veReal = Real;
          window.VideoEncoder = class {
            constructor(i) { this._out = i.output; this._guardados = []; this._r = new Real({ output: (c, m) => this._guardados.push([c, m]), error: i.error }); }
            static isConfigSupported(c) { return Real.isConfigSupported(c); }
            configure(c) { this._r.configure(c); } get state() { return this._r.state; }
            get encodeQueueSize() { return this._r.encodeQueueSize + this._guardados.length; }
            encode(f, o) { this._r.encode(f, o); }
            async flush() { await this._r.flush(); const g = this._guardados; this._guardados = []; g.forEach(([c, m]) => this._out(c, m)); }
            close() { this._r.close(); }
          };
        });
        await n.click('[data-rl="crear"]');
        await n.waitForFunction(() => /Tu reel está listo/.test((document.querySelector("#rl-accion h3") || {}).textContent || "") || /rl-error/.test(document.getElementById("rl-accion").innerHTML), null, { timeout: 150000 }).catch(() => {});
        const sf = await n.evaluate(async () => { const a = document.getElementById("rl-descargar"), v = document.getElementById("rl-video"); if (!a) return { error: document.getElementById("rl-accion").textContent.slice(0, 200) }; if (v.readyState < 1) await new Promise((ok) => { v.onloadedmetadata = ok; setTimeout(ok, 5000); }); return { peso: (await (await fetch(a.href)).arrayBuffer()).byteLength, w: v.videoWidth, h: v.videoHeight, dur: v.duration }; });
        await n.evaluate(() => { window.VideoEncoder = window.__veReal; });
        exige(sf.peso > 20000 && sf.w === 1080 && sf.h === 1920 && sf.dur > 8, "con un codificador como el de Safari (se guarda los cuadros) el reel se atoró: " + JSON.stringify(sf));
        exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 200));
        // 3) Sin la función no sale; con ella, su mini tutorial
        const p = await pagina(cR); abiertos.push(p);
        await nuevoTour(p, "Reel de otro");
        await p.click('#nav button:has-text("Publicar")'); await p.waitForTimeout(900);
        exige(!(await p.isVisible('#subtabs button:has-text("Reel")')), "sin la función, Publicar trae «Reel»");
        exige((await api(n, "api/admin/laboratorio/reel-tour", J("PUT", { modo: "probadores", probadores: [cR] }))).s === 200, "no se pudo dar el reel a la cuenta de prueba");
        await p.reload(); await p.waitForTimeout(2500); await cerrarAnuncio(p); await cerrarGuia(p);
        await p.click('#nav button:has-text("Publicar")'); await p.waitForTimeout(700); await p.click('#subtabs button:has-text("Reel")'); await p.waitForTimeout(1500);
        exige(/Nuevo: el reel de tu tour/.test(await p.textContent(".guia-tarjeta").catch(() => "")), "no salió el mini tutorial del reel");
        if (process.env.CAPTURAS) { await p.waitForTimeout(4200); await p.screenshot({ path: path.join(process.env.CAPTURAS, "reel-guia.png") }); }
        await pasarGuias(p);
        exige(!p.errs.length, "errores: " + p.errs.join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/reel-tour", J("PUT", { modo: antes.modo || "yo", probadores: antes.probadores || [] })).catch(() => {});
        for (const p of abiertos) await p.context().close().catch(() => {});
        await n.context().close();
      }
    });
    // Reencuadrar y animar (Amar, 28 nov 2026, con su video de referencia): «quiero que hagamos esta herramienta en Mejora…
    // lo que más me interesa es Animate: un paneo que se convierte en tiny world y regresa, con fotogramas clave, y que lo
    // puedas exportar en video para redes». También la foto reencuadrada en 9:16, 4:5, 1:1 o 16:9.
    await paso("Reencuadrar y animar (Laboratorio, nace Solo yo): en Mejora la esfera se gira, se vuelve planeta y cambia de formato; exporta la foto y, con fotogramas clave, el video; sin la función no sale", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const cA = "animar-" + Date.now() + "@prueba.mx";
      const n = await pagina(DUENO), abiertos = [];
      const fun = async (k) => (((await api(n, "api/admin/laboratorio")).d.funciones || []).find((f) => f.clave === k) || {});
      const antes = { "animar-esfera": await fun("animar-esfera"), mejora: await fun("mejora") };
      try {
        exige(antes["animar-esfera"].clave === "animar-esfera" && (antes["animar-esfera"].modo || "yo") === "yo", "«Reencuadrar y animar» no está en el Laboratorio o no nace «Solo yo»");
        await nuevoTour(n, "Animar Campo"); const id = await idTour(n);
        const d = (await api(n, "api/tours/" + id)).d, esc = d.escenas[0].id, v0 = d.escenas[0].vista || {}, y = v0.yaw || 0, pt = (v0.pitch || 0) + 0.25;
        const lote = (num, dy) => ({ id: "lote-" + num, tipo: "poligono", nombre: "Lote", visible: true, puntos: [[y - 0.1 + dy, pt], [y + dy, pt], [y + dy, pt + 0.3], [y - 0.1 + dy, pt + 0.3]], relleno: { color: "#E84848", opacidad: 0.9 }, trazo: { color: "#fff", grosor: 2, opacidad: 1 }, lote: { numero: num, manzana: "1", estado: "vendido", opacidad: 0.9 } }); // vendidos y casi sin transparencia: en rojo, para verlos sobre el pasto
        d.capas[esc] = (d.capas[esc] || []).concat([lote("9", 0), lote("10", 0.12)]);
        exige((await api(n, "api/tours/" + id, J("PUT", d))).s === 200, "no se pudo preparar el tour");
        await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
        await n.evaluate(() => localStorage.setItem("mz-reel-ancho", "2048")); // la nube de pruebas dibuja sin tarjeta de video: fotos más chicas
        await n.click('#nav button:has-text("Mejora")'); await n.waitForTimeout(2500); await pasarGuias(n);
        exige(await n.isVisible("#mj-animar-abrir"), "en Mejora no está «Reencuadrar y animar»");
        await n.click("#mj-animar-abrir"); await n.waitForSelector("#dlg-animar[open] #an-lienzo", { timeout: 8000 });
        await n.waitForFunction(() => { const a = document.getElementById("an-aviso"); return a && a.hidden; }, null, { timeout: 90000 });
        // El cuadro: cuántas esquinas son cielo (2 de frente, 4 en planeta), si se ve el rojo de los lotes y su proporción
        const cuadro = () => n.evaluate(() => { const c = document.getElementById("an-lienzo"), k = document.createElement("canvas"); k.width = 96; k.height = 96; const x = k.getContext("2d"); x.drawImage(c, 0, 0, 96, 96); const px = x.getImageData(0, 0, 96, 96).data; let cielo = 0, rojo = 0;
          for (let i = 0; i < px.length; i += 4) { if (px[i + 2] > px[i + 1] && px[i + 2] > px[i]) cielo++; if (px[i] > 150 && px[i] > px[i + 1] * 1.5 && px[i] > px[i + 2] * 1.5) rojo++; }
          const esCielo = (xx, yy) => { const i = (yy * 96 + xx) * 4; return px[i + 2] > px[i + 1] && px[i + 2] > px[i]; }; return { esquinas: [[2, 2], [93, 2], [2, 93], [93, 93]].filter(([a, b]) => esCielo(a, b)).length, cielo: +(cielo / 9216).toFixed(2), rojo, ar: +(c.width / c.height).toFixed(3) }; });
        const frente = await cuadro();
        exige(frente.esquinas === 2 && frente.rojo > 5 && Math.abs(frente.ar - 9 / 16) < 0.02, "la esfera no abre de frente, con sus lotes, en 9:16: " + JSON.stringify(frente));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "animar-abierta.png") });
        // 1) Planeta con el botón, y de regreso; sin «Lotes y rótulos» se quita el rojo
        await n.click('[data-an-vista="planeta"]'); await n.waitForTimeout(400);
        const planeta = await cuadro();
        exige(planeta.esquinas === 4 && planeta.cielo > frente.cielo, "con «Planeta» la esfera no se vuelve planeta: " + JSON.stringify(planeta));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "animar-planeta.png") });
        await n.click('[data-an-vista="normal"]'); await n.waitForTimeout(300);
        await n.uncheck('[data-an-op="lotes"]'); await n.waitForFunction(() => { const a = document.getElementById("an-aviso"); return a && a.hidden; }, null, { timeout: 90000 }); await n.waitForTimeout(300);
        exige((await cuadro()).rojo === 0, "sin «Lotes y rótulos» la esfera sigue con sus lotes");
        await n.check('[data-an-op="lotes"]'); await n.waitForFunction(() => { const a = document.getElementById("an-aviso"); return a && a.hidden; }, null, { timeout: 90000 }); await n.waitForTimeout(300);
        // 2) Formato 1:1 y la foto de la vista
        await n.click('[data-an-formato="1:1"]'); await n.waitForTimeout(400);
        exige(Math.abs((await cuadro()).ar - 1) < 0.02, "el formato 1:1 no cambia la proporción del cuadro");
        const [foto] = await Promise.all([n.waitForEvent("download", { timeout: 30000 }), n.click('[data-an="foto"]')]);
        exige(/^campo-1x1\.jpg$/.test(foto.suggestedFilename()) && fs.statSync(await foto.path()).size > 15000, "la foto reencuadrada no se descargó bien: " + foto.suggestedFilename());
        // 3) Una animación lista pone sus fotogramas clave y corre; al mover la vista en otro segundo nace uno más
        await n.click('[data-an-formato="9:16"]'); await n.waitForTimeout(300);
        await n.click('[data-an-lista="2"]'); await n.waitForTimeout(900);
        const corre = await n.evaluate(() => ({ claves: document.querySelectorAll(".an-clave").length, reloj: document.getElementById("an-reloj").textContent }));
        exige(corre.claves === 4 && / \/ 8 s/.test(corre.reloj) && parseFloat(corre.reloj) > 0.2, "«Planeta que se abre» no puso sus 4 fotogramas clave o no corre: " + JSON.stringify(corre));
        exige((await cuadro()).esquinas === 4, "la animación «Planeta que se abre» no empieza en planeta");
        await n.selectOption("#an-dur", "5"); await n.waitForTimeout(300);
        exige((await n.$$(".an-clave")).length === 3, "al acortar a 5 s no se quitaron los fotogramas clave de después");
        const pista = await n.$eval("#an-pista", (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
        await n.mouse.click(pista[0] + pista[2] * 0.6, pista[1] + pista[3] / 2); await n.waitForTimeout(300); // segundo 3: sin fotograma clave
        const marco = await n.$eval("#an-marco", (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
        await n.mouse.move(marco[0], marco[1]); await n.mouse.down(); await n.mouse.move(marco[0] - 60, marco[1] + 10, { steps: 4 }); await n.mouse.up(); await n.waitForTimeout(300);
        exige((await n.$$(".an-clave")).length === 4, "al mover la vista en otro segundo no nació su fotograma clave");
        await n.click('[data-an="quitar"]'); await n.waitForTimeout(200);
        exige((await n.$$(".an-clave")).length === 3, "«Quitar» no quitó el fotograma clave de ese segundo");
        // 4) El video: MP4 vertical de 5 s
        const [video] = await Promise.all([n.waitForEvent("download", { timeout: 300000 }), n.click('[data-an="video"]')]);
        exige(/^campo-9x16\.mp4$/.test(video.suggestedFilename()), "el video no se descargó con su nombre: " + video.suggestedFilename());
        const v = await n.evaluate(async () => { const a = document.getElementById("an-descargar"); if (!a) return { sin: true }; const el = document.createElement("video"); el.muted = true; el.src = a.href; await new Promise((ok) => { el.onloadedmetadata = ok; el.onerror = ok; setTimeout(ok, 8000); }); return { w: el.videoWidth, h: el.videoHeight, dur: +el.duration.toFixed(1), peso: (await (await fetch(a.href)).arrayBuffer()).byteLength }; });
        exige(!v.sin && v.w === 1080 && v.h === 1920 && Math.abs(v.dur - 5) < 0.4 && v.peso > 30000, "el video animado no quedó como MP4 vertical de 5 s: " + JSON.stringify(v));
        if (process.env.CAPTURAS) { await n.screenshot({ path: path.join(process.env.CAPTURAS, "animar-listo.png") }); await video.saveAs(path.join(process.env.CAPTURAS, video.suggestedFilename())); }
        await n.click('[data-an="cerrar"]'); await n.waitForTimeout(300);
        exige(!(await n.$("#dlg-animar[open]")) && !n.errs.length, "la ventana no cerró o hubo errores: " + n.errs.join(" | ").slice(0, 200));
        // 5) Sin la función no sale; con ella, su mini tutorial
        const p = await pagina(cA); abiertos.push(p);
        exige((await api(n, "api/admin/laboratorio/mejora", J("PUT", { modo: "probadores", probadores: [cA] }))).s === 200, "no se pudo dar Mejora a la cuenta de prueba");
        await p.reload(); await p.waitForTimeout(2500); await cerrarAnuncio(p); await cerrarGuia(p);
        await nuevoTour(p, "Animar de otro");
        await p.click('#nav button:has-text("Mejora")'); await p.waitForTimeout(2500); await pasarGuias(p);
        exige(await p.isVisible("#mj-ajustes") && !(await p.$("#mj-animar-abrir")), "sin la función, Mejora trae «Reencuadrar y animar»");
        exige((await api(n, "api/admin/laboratorio/animar-esfera", J("PUT", { modo: "probadores", probadores: [cA] }))).s === 200, "no se pudo dar la función a la cuenta de prueba");
        await p.reload(); await p.waitForTimeout(2500); await cerrarAnuncio(p); await cerrarGuia(p);
        await p.click('#nav button:has-text("Mejora")'); await p.waitForTimeout(2500);
        exige(/Nuevo: reencuadra y anima tu esfera/.test(await p.textContent(".guia-tarjeta").catch(() => "")), "no salió el mini tutorial de «Reencuadrar y animar»");
        if (process.env.CAPTURAS) { await p.waitForTimeout(3600); await p.screenshot({ path: path.join(process.env.CAPTURAS, "animar-guia.png") }); }
        await pasarGuias(p);
        exige(await p.isVisible("#mj-animar-abrir") && !p.errs.length, "con la función no sale el botón o hubo errores: " + p.errs.join(" | ").slice(0, 200));
      } finally {
        for (const k of ["animar-esfera", "mejora"]) await api(n, "api/admin/laboratorio/" + k, J("PUT", { modo: antes[k].modo || "yo", probadores: antes[k].probadores || [] })).catch(() => {});
        for (const p of abiertos) await p.context().close().catch(() => {});
        await n.context().close();
      }
    });
    // Cuenta de prueba con todo (Amar, 28 nov 2026): «necesito que todas las herramientas las puedan usar las cuentas
    // gratuitas, pero que tenga literalmente un color distinto tal vez o… una estrellita para que sepan».
    await paso("Cuenta de prueba con todo, con estrellita (Laboratorio, nace Solo yo): la cuenta de prueba usa las herramientas de licencia (Reel, Animar, Equipo, Vendedores, rótulos y disponibilidad en celular) con su estrellita azul (Pro) o dorada (Desarrollos) y su mini tutorial; el asesor con IA no entra; el dueño las ve mientras está en su Laboratorio y una cuenta Pro queda igual", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const tutoriales = async (p) => { const vistos = []; for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) { await p.waitForTimeout(700); if (await p.isVisible(".guia-tarjeta").catch(() => false)) { quieto = 0; vistos.push(await p.textContent(".guia-tarjeta")); await p.click('.guia-tarjeta [data-guia="seguir"]').catch(() => {}); } else quieto++; } return vistos; };
      const publicado = async (id) => (await (await fetch(TOURS + "/" + id + "/proyecto.json?x=" + Date.now())).json()).proyecto;
      const sello = Date.now(), cGr = "gr-estr-" + sello + "@prueba.mx", cPro = "pro-estr-" + sello + "@prueba.mx";
      const n = await pagina(DUENO), abiertos = [];
      // Como en producción: unas herramientas son de Pro y Desarrollos y otras solo de Desarrollos
      const MODOS = { mejora: "todos", "reel-tour": "pago", "animar-esfera": "pago", "lotes-movil": "pago", "asesor-ia": "pago", equipo: "desarrollos", "vendedores-tour": "desarrollos", "rotulo-estilos": "desarrollos" };
      const antes = Object.fromEntries((((await api(n, "api/admin/laboratorio")).d.funciones) || []).map((f) => [f.clave, f.modo]));
      const poner = async (k, modo) => exige((await api(n, "api/admin/laboratorio/" + k, J("PUT", { modo, probadores: [] }))).s === 200, "no se pudo poner «" + k + "» en " + modo);
      const yo = async (p) => (await api(p, "api/yo")).d;
      const cuantas = (y) => Object.keys((y && y.estrellas) || {}).length;
      try {
        exige(antes["prueba-todo"] === "yo", "«Cuenta de prueba con todo» no nace Solo yo: " + antes["prueba-todo"]);
        for (const [k, m] of Object.entries(MODOS)) await poner(k, m);
        // 1) En el Laboratorio (Solo yo): la cuenta de prueba sigue igual, sin herramientas de licencia ni estrellitas…
        const g = await pagina(cGr); abiertos.push(g);
        let y = await yo(g);
        exige(!y.lab.includes("reel-tour") && !y.lab.includes("equipo") && !cuantas(y), "en Solo yo, la cuenta de prueba ya trae herramientas de licencia o estrellitas: " + JSON.stringify(y.estrellas));
        await nuevoTour(g, "Prueba con todo"); await irCapas(g); await tutoriales(g);
        exige(!(await g.$(".estr")), "en Solo yo, la cuenta de prueba ya ve estrellitas");
        //    …y el dueño sí las ve, para revisar cómo quedan
        y = await yo(n);
        exige(y.estrellas && y.estrellas["reel-tour"] === "pro" && y.estrellas.equipo === "desarrollos" && y.estrellas.lotificacion === "desarrollos" && !y.estrellas["asesor-ia"], "el dueño no ve las estrellitas en su Laboratorio: " + JSON.stringify(y.estrellas));
        // 2) Abierta a todos: la cuenta de prueba recibe las de licencia, cada una con su estrella; el dueño deja de verlas
        await poner("prueba-todo", "todos");
        exige(!cuantas(await yo(n)), "abierta a todos, el dueño sigue viendo estrellitas");
        y = await yo(g);
        const faltan = ["reel-tour", "animar-esfera", "lotes-movil", "equipo", "vendedores-tour", "rotulo-estilos"].filter((k) => !y.lab.includes(k));
        exige(!faltan.length, "a la cuenta de prueba le faltan: " + faltan.join(", "));
        exige(y.estrellas["reel-tour"] === "pro" && y.estrellas["animar-esfera"] === "pro" && y.estrellas["lotes-movil"] === "pro" && y.estrellas["vendedores-tour"] === "desarrollos" && y.estrellas.equipo === "desarrollos" && y.estrellas["rotulo-estilos"] === "desarrollos" && y.estrellas.lotificacion === "desarrollos", "las estrellitas no dicen de qué licencia viene cada herramienta: " + JSON.stringify(y.estrellas));
        exige(!y.lab.includes("asesor-ia") && !y.estrellas["asesor-ia"] && !y.estrellas["prueba-todo"] && !y.estrellas.mejora, "entró lo que no debía (el asesor cuesta cada vez que se usa): " + JSON.stringify({ asesor: y.lab.includes("asesor-ia"), e: Object.keys(y.estrellas) }));
        // 3) En el estudio: Lote y Manzana con su estrellita dorada y el mini tutorial
        await g.reload(); await g.waitForTimeout(2500); await cerrarAnuncio(g);
        const id = await idTour(g); // sigue en su tour
        // el mini tutorial sale en la primera estrellita que tenga a la vista, esté en la pantalla que esté
        if (process.env.CAPTURAS) { await g.waitForSelector(".guia-tarjeta", { timeout: 8000 }).catch(() => {}); await g.waitForTimeout(5400); await g.screenshot({ path: path.join(process.env.CAPTURAS, "estrella-tutorial.png") }); }
        const vistos = await tutoriales(g);
        await irCapas(g); vistos.push(...(await tutoriales(g)));
        exige(vistos.some((x) => /La estrellita: herramientas de licencia/.test(x)), "no salió el mini tutorial de la estrellita: " + vistos.map((x) => x.slice(0, 40)).join(" | "));
        const estr = (sel) => g.$eval(sel + " .estr", (e) => ({ clase: e.className, titulo: e.title, ancho: Math.round(e.getBoundingClientRect().width), color: getComputedStyle(e).color })).catch(() => null);
        const dorada = (e) => !!e && /estr-desarrollos/.test(e.clase) && e.titulo === "Viene con Desarrollos" && e.ancho >= 12 && e.color === "rgb(245, 190, 78)";
        const azul = (e) => !!e && /estr-pro/.test(e.clase) && e.titulo === "Viene con Pro" && e.ancho >= 12 && e.color === "rgb(109, 180, 255)";
        let e = await estr("#add-lote"); exige(dorada(e), "«Lote» no trae su estrellita dorada: " + JSON.stringify(e));
        e = await estr("#add-manzana"); exige(dorada(e), "«Manzana» no trae su estrellita dorada: " + JSON.stringify(e));
        if (process.env.CAPTURAS) await g.screenshot({ path: path.join(process.env.CAPTURAS, "estrella-capas.png") });
        //    Publicar → Reel: la pestaña con su estrellita azul y, adentro, de qué licencia viene y el botón para obtenerla
        await g.click('#nav button:has-text("Publicar")'); await g.waitForTimeout(700);
        e = await estr('#subtabs [data-sub="reel"]'); exige(azul(e), "la pestaña «Reel» no trae su estrellita azul: " + JSON.stringify(e));
        await g.click('#subtabs [data-sub="reel"]'); await g.waitForTimeout(1500); await tutoriales(g);
        const nota = (await g.textContent('[data-estr-nota="reel-tour"]').catch(() => "")) || "";
        exige(/Viene con Pro/.test(nota) && /Hecho con Mozari/.test(nota) && await g.isVisible('[data-estr-nota="reel-tour"] [data-comprar="pro"]'), "el Reel no dice que viene con Pro ni cómo obtenerlo: " + nota.slice(0, 120));
        exige(await g.isEnabled('#rl-form [data-rl="crear"]'), "la cuenta de prueba no puede crear su reel");
        if (process.env.CAPTURAS) await g.screenshot({ path: path.join(process.env.CAPTURAS, "estrella-reel.png") });
        //    Publicar → Web: «Vendedores del tour», de Desarrollos
        await g.click('#subtabs button:has-text("Web")'); await g.waitForTimeout(1500); await tutoriales(g);
        exige(await g.isVisible("#pub-vend"), "la cuenta de prueba no ve «Vendedores del tour»");
        e = await estr("#pub-vend b"); exige(dorada(e), "«Vendedores del tour» no trae su estrellita dorada: " + JSON.stringify(e));
        //    Proyecto → General: «Equipo», de Desarrollos, y puede invitar
        await g.click('#nav button:has-text("Proyecto")'); await g.waitForTimeout(1500); await tutoriales(g);
        exige(await g.isVisible("#p-equipo #eq-invitar"), "la cuenta de prueba no puede invitar a su equipo");
        e = await estr("#p-equipo h2"); exige(dorada(e), "«Equipo» no trae su estrellita dorada: " + JSON.stringify(e));
        exige(/Viene con Desarrollos/.test((await g.textContent('[data-estr-nota="equipo"]').catch(() => "")) || ""), "«Equipo» no dice que viene con Desarrollos");
        //    Mejora → «Reencuadrar y animar», de Pro
        await g.click('#nav button:has-text("Mejora")'); await g.waitForTimeout(2500); await tutoriales(g);
        e = await estr("#mj-animar"); exige(azul(e), "«Reencuadrar y animar» no trae su estrellita azul: " + JSON.stringify(e));
        if (process.env.CAPTURAS) await g.screenshot({ path: path.join(process.env.CAPTURAS, "estrella-mejora.png") });
        // 4) El servidor también la deja: publica a sus vendedores (con marca de agua) y cambia la disponibilidad desde el celular
        const dp = (await api(g, "api/tours/" + id)).d; dp.proyecto.vendedores = { lista: [{ id: "ana", nombre: "Ana", pais: "52", whatsapp: "4779998877" }], destino: "tour" };
        exige((await api(g, "api/tours/" + id, J("PUT", dp))).s === 200 && (await api(g, "api/tours/" + id + "/publicar", { method: "POST" })).s === 200, "la cuenta de prueba no pudo publicar");
        const pub = await publicado(id);
        exige(!!pub.vendedores, "el tour de la cuenta de prueba no publicó a sus vendedores");
        exige(pub.marcaMozari === true, "el tour de la cuenta de prueba salió sin marca de agua");
        const patch = (await api(g, "api/tours/" + id + "/estados", J("PATCH", { cambios: [{ mz: "A", num: "1", estado: "apartado" }] }))).s;
        exige(patch !== 403, "la cuenta de prueba no puede cambiar la disponibilidad desde el celular: " + patch);
        //    En su celular la tarjeta «Disponibilidad» no tapa la bienvenida mientras su tour no tenga lotes
        const cel = await pagina(cGr, Object.assign({}, devices["iPhone 13"])); abiertos.push(cel); await cel.waitForTimeout(3500);
        exige(!(await cel.isVisible("#mv-lotes")), "en el celular de la cuenta de prueba sale «Disponibilidad» sin tener lotes");
        exige(!cel.errs.length, "errores en el celular: " + cel.errs.join(" | ").slice(0, 200));
        // 5) Una cuenta Pro queda igual: sin estrellitas y sin lo que es solo de Desarrollos
        const pp = await pagina(cPro); abiertos.push(pp);
        const cta = ((await api(n, "api/admin/cuentas")).d.cuentas || []).find((x) => x.email === cPro);
        exige(cta && (await api(n, "api/admin/cuentas/" + cta.uid, J("PUT", { plan: "pro" }))).s === 200, "no se pudo poner la cuenta en Pro");
        await pp.reload(); await pp.waitForTimeout(2000); await cerrarAnuncio(pp);
        y = await yo(pp);
        exige(!cuantas(y) && y.lab.includes("reel-tour") && !y.lab.includes("equipo") && !y.lab.includes("vendedores-tour"), "la cuenta Pro cambió: " + JSON.stringify({ e: y.estrellas, equipo: y.lab.includes("equipo") }));
        await nuevoTour(pp, "Pro sin estrella"); await irCapas(pp); await tutoriales(pp);
        exige(!(await pp.$(".estr")), "una cuenta Pro ve estrellitas");
        // 6) De regreso a Solo yo: la cuenta de prueba deja de tenerlas
        await poner("prueba-todo", "yo");
        y = await yo(g);
        exige(!y.lab.includes("reel-tour") && !cuantas(y), "al regresar a Solo yo, la cuenta de prueba conserva las herramientas");
        exige(!g.errs.length && !pp.errs.length && !n.errs.length, "errores: " + g.errs.concat(pp.errs, n.errs).join(" | ").slice(0, 200));
      } finally {
        await api(n, "api/admin/laboratorio/prueba-todo", J("PUT", { modo: "yo", probadores: [] })).catch(() => {});
        for (const k of Object.keys(MODOS)) await api(n, "api/admin/laboratorio/" + k, J("PUT", { modo: antes[k] || "yo", probadores: [] })).catch(() => {});
        for (const p of abiertos) await p.context().close().catch(() => {});
        await n.context().close();
      }
    });
    // Panel de dueño → Pagos (Amar, 29 nov 2026): «que juntes todos los pagos y que me puedas ayudar a identificar,
    // independientemente si es domingo o no es domingo, si sí o no cayó. Ya sea con nuestro panel».
    await paso("Panel de dueño → Pagos: todos los pagos juntos (Stripe, PayPal y Mercado Pago), cada uno confirmado con quien lo cobró; se distingue el cobrado del que solo abrió el pago, se busca por correo y solo el dueño lo ve", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const sello = Date.now(), cSi = "pago-si-" + sello + "@prueba.mx", cNo = "pago-no-" + sello + "@prueba.mx";
      const n = await pagina(DUENO), u = await pagina(cSi), v = await pagina(cNo); let cel = null;
      try {
        // 1) Una persona paga Pro con tarjeta; otra abre el pago de Desarrollos por PayPal y no lo termina
        const si = await api(u, "api/pagos/checkout", J("POST", { plan: "pro", metodo: "stripe" }));
        exige(si.s === 200 && si.d.ref, "no se pudo abrir el pago con tarjeta: " + si.s);
        await u.goto(si.d.url); await u.waitForTimeout(2500);
        exige(JSON.stringify(await u.evaluate(() => fetch("api/yo").then((r) => r.json()))).includes('"pro"'), "el pago de prueba no activó Pro");
        // Amar (3 dic 2026): «no me llegan notificaciones de cuando alguien paga». A su correo le llega «Nueva venta», una vez
        const avisos = (ref) => fs.readFileSync(path.join(DATOS, "worker-estudio.log"), "utf8").split("\n").filter((x) => x.includes("[aviso-venta]") && x.includes(ref));
        for (let i = 0; i < 20 && !avisos(si.d.ref).length; i++) await espera(300);
        let av = avisos(si.d.ref);
        exige(av.length === 1 && av[0].includes("Para: " + DUENO) && /Mozari · Nueva venta: Pro · \$[\d,.]+ (MXN|USD) · /.test(av[0]), "al dueño no le llegó el aviso de la venta (o le llegó más de una vez): " + JSON.stringify(av).slice(0, 240));
        const no = await api(v, "api/pagos/checkout", J("POST", { plan: "desarrollos", metodo: "paypal" }));
        exige(no.s === 200 && no.d.ref, "no se pudo abrir el pago con PayPal: " + no.s);
        // 2) Solo el dueño lo ve
        exige((await api(u, "api/pagos/admin")).s === 403 && (await api(u, "api/pagos/admin/" + si.d.ref, { method: "POST" })).s === 403, "una cuenta que no es el dueño puede ver los pagos");
        // 3) La lista trae los dos, con quién, qué, cuánto y por dónde
        let l = (await api(n, "api/pagos/admin?dias=7")).d;
        const de = (ref) => (l.pagos || []).find((x) => x.ref === ref);
        exige(de(si.d.ref) && de(si.d.ref).estado === "aprobado" && de(si.d.ref).email === cSi && de(si.d.ref).plan === "pro" && de(si.d.ref).metodo === "stripe" && de(si.d.ref).monto > 0, "el pago cobrado no sale bien en la lista: " + JSON.stringify(de(si.d.ref)));
        exige(de(no.d.ref) && de(no.d.ref).estado === "creado" && de(no.d.ref).email === cNo && de(no.d.ref).metodo === "paypal" && de(no.d.ref).moneda === "USD", "el intento sin pagar no sale bien en la lista: " + JSON.stringify(de(no.d.ref)));
        // 4) Al revisarlos con quien cobra: uno cobrado, el otro no; revisar no cambia la licencia de nadie
        let r = await api(n, "api/pagos/admin/" + si.d.ref, { method: "POST" });
        exige(r.s === 200 && r.d.pago.cobro && r.d.pago.cobro.estado === "cobrado" && r.d.pago.aplicado && !r.d.activada, "el cobrado no se confirma: " + JSON.stringify(r.d).slice(0, 200));
        r = await api(n, "api/pagos/admin/" + no.d.ref, { method: "POST" });
        exige(r.s === 200 && r.d.pago.cobro && r.d.pago.cobro.estado === "no" && !r.d.pago.aplicado, "el intento sin pagar no sale como no cobrado: " + JSON.stringify(r.d).slice(0, 200));
        exige(!JSON.stringify(await v.evaluate(() => fetch("api/yo").then((x) => x.json()))).includes('"desarrollos"'), "revisar un pago sin cobrar activó la licencia");
        exige((await api(n, "api/pagos/admin/mz-noexiste123", { method: "POST" })).s === 404, "revisar una orden que no existe no avisa");
        await espera(800);
        exige(avisos(si.d.ref).length === 1 && !avisos(no.d.ref).length, "revisar los pagos volvió a avisar la venta, o avisó un pago que no se hizo: " + avisos(si.d.ref).length + " " + avisos(no.d.ref).length);
        // 5) En el panel: la pestaña Pagos con el resumen y cada pago con su estado en claro
        await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n);
        await n.click("#ver-cuentas"); await n.waitForTimeout(1500);
        await n.click('[data-dueno="pagos"]'); await n.waitForSelector("#pg-lista .pg-fila", { timeout: 15000 });
        await n.waitForFunction(() => !document.getElementById("pg-revisando").textContent, null, { timeout: 60000 });
        const fila = (ref) => n.$eval('[data-pg="' + ref + '"]', (e) => ({ clase: e.className, txt: e.innerText.replace(/\s+/g, " ") })).catch(() => null);
        let f = await fila(si.d.ref);
        exige(f && /pg-si/.test(f.clase) && /Cobrado/.test(f.txt) && f.txt.includes(cSi) && /Pro/.test(f.txt) && /Stripe/.test(f.txt), "el pago cobrado no se ve como Cobrado: " + JSON.stringify(f));
        f = await fila(no.d.ref);
        exige(f && /pg-no/.test(f.clase) && /No se cobró/.test(f.txt) && /no lo terminó/.test(f.txt) && f.txt.includes(cNo) && /Desarrollos/.test(f.txt) && /PayPal/.test(f.txt) && /USD/.test(f.txt), "el intento sin pagar no se ve como No se cobró: " + JSON.stringify(f));
        const res = (await n.textContent("#pg-resumen")).replace(/\s+/g, " ");
        exige(/Cobrados/.test(res) && /Sin cobrar/.test(res) && /MXN/.test(res), "el resumen no trae cobrados y sin cobrar: " + res.slice(0, 160));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "pagos-panel.png") });
        // filtros y búsqueda
        await n.click('[data-pg-filtro="no"]'); await n.waitForTimeout(300);
        exige(!(await n.$('[data-pg="' + si.d.ref + '"]')) && await n.$('[data-pg="' + no.d.ref + '"]'), "«Sin cobrar» no deja solo los que no se cobraron");
        await n.click('[data-pg-filtro="si"]'); await n.waitForTimeout(300);
        exige(await n.$('[data-pg="' + si.d.ref + '"]') && !(await n.$('[data-pg="' + no.d.ref + '"]')), "«Cobrados» no deja solo los cobrados");
        await n.click('[data-pg-filtro="todos"]'); await n.waitForTimeout(300);
        await n.fill("#pg-buscar", cNo.slice(0, 14)); await n.waitForTimeout(300);
        exige((await n.$$("#pg-lista .pg-fila")).length === 1 && await n.$('[data-pg="' + no.d.ref + '"]'), "buscar por correo no deja solo a esa persona");
        // «Revisar» vuelve a preguntar y la fila queda igual
        await n.click('[data-pg-revisar="' + no.d.ref + '"]');
        await n.waitForFunction((ref) => { const b = document.querySelector('[data-pg-revisar="' + ref + '"]'); return b && !b.disabled && !document.getElementById("pg-revisando").textContent; }, no.d.ref, { timeout: 20000 });
        f = await fila(no.d.ref); exige(f && /No se cobró/.test(f.txt), "después de Revisar la fila cambió: " + JSON.stringify(f));
        // En el celular (Amar sin su compu): la misma pestaña, sin salirse de la pantalla
        cel = await pagina(DUENO, Object.assign({}, devices["iPhone 13"])); await cel.waitForTimeout(2500);
        await pasarGuias(cel); await cel.waitForTimeout(400); await pasarGuias(cel);
        await cel.click('[data-dueno="pagos"]'); await cel.waitForSelector("#pg-lista .pg-fila", { timeout: 15000 });
        await cel.waitForFunction(() => !document.getElementById("pg-revisando").textContent, null, { timeout: 60000 });
        const mv = await cel.evaluate((ref) => ({ sobra: Math.round(Math.max(...[...document.querySelectorAll("#pg-lista .pg-fila, #pg-resumen, .pg-barra, .pg-fila *")].map((e) => e.getBoundingClientRect().right)) - document.documentElement.clientWidth), txt: (document.querySelector('[data-pg="' + ref + '"]') || {}).innerText || "" }), si.d.ref);
        exige(mv.sobra <= 1, "en el celular Pagos se sale " + mv.sobra + " px de la pantalla");
        exige(/Cobrado/.test(mv.txt) && mv.txt.includes(cSi), "en el celular no se lee el pago cobrado: " + mv.txt.replace(/\s+/g, " ").slice(0, 160));
        if (process.env.CAPTURAS) { await cel.evaluate(() => document.getElementById("pg-lista").scrollIntoView()); await cel.waitForTimeout(300); await cel.screenshot({ path: path.join(process.env.CAPTURAS, "pagos-panel-celular.png") }); }
        exige(!n.errs.length && !u.errs.length && !v.errs.length && !cel.errs.length, "errores: " + n.errs.concat(u.errs, v.errs, cel.errs).join(" | ").slice(0, 200));
      } finally {
        for (const p of [n, u, v, cel]) if (p) await p.context().close().catch(() => {});
      }
    });
    // Pedido de Amar (30 nov 2026, su video de Loom «Integración de video en hotspots»): el «vendedor virtual». Un video normal
    // (la persona hablando, grabada desde el mismo punto que la esfera) pegado a la esfera por sus 4 esquinas, con los bordes
    // difuminados; arranca al llegar a la esfera o al tocarlo. Nace en el Laboratorio «Solo yo».
    await paso("Vendedor virtual (Laboratorio, nace Solo yo): un video pegado a la esfera por sus 4 esquinas, con los bordes difuminados; arranca al llegar o al tocarlo (editor, vista previa y publicado)", async () => {
      // Un MP4 de prueba: 20 s (que no se acabe a media prueba), 640×360, con imagen que se mueve y un tono
      const mp4 = path.join(os.tmpdir(), "mz-vendedor-" + Date.now() + ".mp4");
      require("child_process").execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=12:duration=20", "-f", "lavfi", "-i", "sine=frequency=440:duration=20", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "30", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", mp4]);
      const video = fs.readFileSync(mp4); fs.unlinkSync(mp4);
      const n = await pagina(DUENO); await nuevoTour(n, "Casa con vendedor virtual");
      await n.click('#subtabs button:has-text("Capas")'); await n.waitForTimeout(1800); await cerrarGuia(n);
      exige(await n.isVisible("#add-vv"), "no sale el botón «Vendedor virtual» en Capas");
      await n.click("#add-vv"); await n.waitForTimeout(500);
      exige(/vendedor virtual/i.test(await n.textContent(".guia-tarjeta").catch(() => "")), "la primera vez no sale el mini tutorial del vendedor virtual");
      if (process.env.CAPTURAS) { await n.waitForTimeout(5200); await n.screenshot({ path: path.join(process.env.CAPTURAS, "tutorial-vendedor.png") }); }
      await pasarGuias(n);
      await n.setInputFiles("#add-vv-archivo", { name: "vendedor.mp4", mimeType: "video/mp4", buffer: video });
      for (let i = 0; i < 40; i++) { await n.waitForTimeout(500); if (/Vendedor virtual/.test(await n.textContent("#props-titulo"))) break; }
      exige(/Vendedor virtual/.test(await n.textContent("#props-titulo")), "no se creó la capa del vendedor virtual");
      await n.waitForTimeout(600);
      // Dónde cae en pantalla cada esquina del video (su transformación real) y dónde están sus 4 puntos
      const medir = (pg, raiz) => pg.evaluate((raiz) => {
        const k = document.querySelector(raiz + " .cp-vv"), v = k && k.querySelector("video"); if (!v) return null;
        const r0 = k.closest(".capas").getBoundingClientRect(), M = new DOMMatrix(getComputedStyle(k).transform), w = k.offsetWidth, h = k.offsetHeight;
        const P = (x, y) => { const q = M.transformPoint(new DOMPoint(x, y, 0, 1)); return [q.x / q.w, q.y / q.w]; };
        const verts = [...document.querySelectorAll(raiz + " .cp-vert")].map((c) => [+c.getAttribute("cx"), +c.getAttribute("cy")]);
        return { esq: [P(0, 0), P(w, 0), P(w, h), P(0, h)], verts, visible: getComputedStyle(k).display !== "none", w, h, mascara: k.style.maskImage || k.style.webkitMaskImage || "", pausado: v.paused, mudo: v.muted, t: v.currentTime, caja: [r0.x, r0.y] };
      }, raiz);
      const cerca = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5;
      let m = await medir(n, "#ed-stage");
      exige(m && m.visible && m.verts.length === 4 && m.esq.every((e, i) => cerca(e, m.verts[i])), "el video no cae dentro de sus 4 puntos: " + JSON.stringify(m));
      const ancho = Math.hypot(m.verts[1][0] - m.verts[0][0], m.verts[1][1] - m.verts[0][1]), alto = Math.hypot(m.verts[3][0] - m.verts[0][0], m.verts[3][1] - m.verts[0][1]);
      exige(Math.abs(ancho / alto - 640 / 360) < 0.03 && Math.abs(m.w / m.h - 640 / 360) < 0.01, "la capa no nace con la proporción del video: " + ancho.toFixed(0) + "×" + alto.toFixed(0));
      exige(/linear-gradient/.test(m.mascara) && / 12%/.test(m.mascara), "el video no nace con los bordes difuminados: " + m.mascara);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "vendedor-editor.png") });
      // Se jala una esquina: el video se deforma con ella y las otras 3 no se mueven
      const v1 = m.verts[1];
      await n.mouse.move(m.caja[0] + v1[0], m.caja[1] + v1[1]); await n.mouse.down(); await n.mouse.move(m.caja[0] + v1[0] + 40, m.caja[1] + v1[1] - 30, { steps: 6 }); await n.mouse.up(); await n.waitForTimeout(700);
      const m2 = await medir(n, "#ed-stage");
      exige(m2.verts.length === 4 && Math.hypot(m2.verts[1][0] - v1[0] - 40, m2.verts[1][1] - v1[1] + 30) < 3 && [0, 2, 3].every((i) => cerca(m2.verts[i], m.verts[i])), "al jalar una esquina no se movió solo esa: " + JSON.stringify(m2.verts));
      exige(m2.visible && m2.esq.every((e, i) => cerca(e, m2.verts[i])), "al jalar una esquina el video no la siguió: " + JSON.stringify(m2));
      // Doble clic en un punto no lo quita: el video siempre lleva sus 4 esquinas
      await n.mouse.dblclick(m.caja[0] + m2.verts[2][0], m.caja[1] + m2.verts[2][1]); await n.waitForTimeout(500);
      exige((await medir(n, "#ed-stage")).verts.length === 4, "el doble clic le quitó una esquina al video");
      // Difuminar bordes: se ve al momento y el video no se vuelve a cargar
      await n.evaluate(() => { document.querySelector("#ed-stage .cp-vv video").__mismo = true; });
      await n.$eval('#props input[data-k="vv.difuminado"]', (e) => { e.value = "0.3"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }); await n.waitForTimeout(600);
      m = await medir(n, "#ed-stage");
      exige(/ 30%/.test(m.mascara) && (await n.evaluate(() => document.querySelector("#ed-stage .cp-vv video").__mismo === true)), "el difuminado no cambió al momento o el video se volvió a cargar: " + m.mascara);
      // Probar: se reproduce ahí mismo y se pausa
      await n.click('#props [data-vv="probar"]'); await n.waitForTimeout(1300);
      m = await medir(n, "#ed-stage");
      exige(!m.pausado && m.t > 0.3 && /Pausar/.test(await n.textContent('#props [data-vv="probar"]')), "«Probar» no reproduce el video en el editor: " + JSON.stringify([m.pausado, m.t]));
      await n.click('#props [data-vv="probar"]'); await n.waitForTimeout(300);
      exige((await medir(n, "#ed-stage")).pausado, "«Pausar» no detuvo el video");
      // No es un polígono cualquiera: sin relleno, sin acción y sin «convertir en lote»
      exige(!(await n.$('#props [data-acc="a-lote"]')) && !(await n.$('#props [data-k="relleno.color"]')) && !(await n.$('#props [data-k="accion"]')), "al vendedor virtual le salen los controles de un polígono");
      const id = await idTour(n), leer = () => n.evaluate((id) => fetch("api/tours/" + id).then((x) => x.json()), id);
      await n.waitForTimeout(1500);
      const d = await leer(), c = Object.values(d.capas).flat().find((x) => x.vv);
      exige(c && c.puntos.length === 4 && c.vv.difuminado === 0.3 && c.vv.inicio === "llegar" && d.media.videos.some((v) => v.id === c.video && v.tipo === "archivo" && v.ancho === 640 && v.poster), "el vendedor virtual no se guardó completo: " + JSON.stringify(c));
      // Vista previa: arranca solo al llegar a la esfera; un toque lo pausa y su botón lo sigue; gira con la esfera
      await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(4500);
      let t = await medir(n, "#previa");
      exige(t && t.visible && !t.pausado && t.t > 0.2, "en la vista previa el vendedor no arranca solo al llegar a la esfera: " + JSON.stringify(t));
      if (t.mudo) { exige(await n.isVisible("#previa .vv-bt.son"), "arrancó callado y no sale «Activar sonido»"); await n.click("#previa .vv-bt.son"); await n.waitForTimeout(600); t = await medir(n, "#previa"); }
      exige(!t.mudo && !(await n.isVisible("#previa .vv-bt")), "el vendedor no quedó con sonido o le quedó un botón encima: " + JSON.stringify(t));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "vendedor-previa.png") });
      await n.mouse.click(t.caja[0] + (t.esq[0][0] + t.esq[2][0]) / 2, t.caja[1] + (t.esq[0][1] + t.esq[2][1]) / 2); await n.waitForTimeout(500);
      t = await medir(n, "#previa");
      exige(t.pausado && (await n.isVisible("#previa .vv-bt:not(.son)")), "un toque sobre el vendedor no lo pausa (o no sale el botón de reproducir)");
      await n.click("#previa .vv-bt"); await n.waitForTimeout(700);
      t = await medir(n, "#previa");
      exige(!t.pausado, "el botón de reproducir no lo sigue");
      await n.mouse.move(t.caja[0] + 160, t.caja[1] + 520); await n.mouse.down(); await n.mouse.move(t.caja[0] + 400, t.caja[1] + 540, { steps: 8 }); await n.mouse.up(); await n.waitForTimeout(700);
      const girado = await medir(n, "#previa");
      exige(girado.visible && Math.abs(girado.esq[0][0] - t.esq[0][0]) > 100, "al girar la esfera el video no gira con ella: " + JSON.stringify([t.esq[0], girado.esq[0]]));
      await n.keyboard.press("Escape"); await n.waitForTimeout(600);
      exige(await n.evaluate(() => [...document.querySelectorAll("video")].every((v) => v.paused)), "al cerrar la vista previa el video sigue sonando");
      // «Al tocarlo», publicado: espera el toque con su botón y entonces habla con sonido
      await n.click('#props [data-k="vv.inicio"][data-v="clic"]'); await n.waitForTimeout(1500);
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const p = await pagina(null); await p.goto(TOURS + "/" + id + "/"); await p.waitForSelector("#previa .cp-vv video", { state: "attached", timeout: 15000 }); await p.waitForTimeout(3500);
      let q = await medir(p, "#previa");
      exige(q.visible && q.pausado && q.t === 0 && (await p.isVisible("#previa .vv-bt:not(.son)")), "publicado con «Al tocarlo»: el video no espera el toque: " + JSON.stringify(q));
      await p.click("#previa .vv-bt"); await p.waitForTimeout(1500);
      q = await medir(p, "#previa");
      exige(!q.pausado && !q.mudo && q.t > 0.4 && !(await p.isVisible("#previa .vv-bt")), "publicado: al tocarlo no se reproduce con sonido: " + JSON.stringify(q));
      if (process.env.CAPTURAS) await p.screenshot({ path: path.join(process.env.CAPTURAS, "vendedor-publicado.png") });
      // En el celular: el botón de reproducir sale sobre el vendedor y con un toque habla
      const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"])), cel = await ctx.newPage(); cel.errs = []; cel.on("pageerror", (e) => cel.errs.push(e.message));
      await cel.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
      await cel.goto(TOURS + "/" + id + "/"); await cel.waitForSelector("#previa .cp-vv video", { state: "attached", timeout: 15000 }); await cel.waitForTimeout(3500);
      exige(await cel.isVisible("#previa .vv-bt:not(.son)"), "en el celular no sale el botón de reproducir sobre el vendedor");
      await cel.tap("#previa .vv-bt"); await cel.waitForTimeout(1500);
      const qc = await medir(cel, "#previa");
      exige(qc.visible && !qc.pausado && !qc.mudo && qc.t > 0.4, "en el celular, al tocarlo no se reproduce con sonido: " + JSON.stringify(qc));
      if (process.env.CAPTURAS) await cel.screenshot({ path: path.join(process.env.CAPTURAS, "vendedor-celular.png") });
      exige(!cel.errs.length, "errores en el celular: " + cel.errs.join(" | ").slice(0, 160));
      await ctx.close();
      // Nace «Solo yo»: otra cuenta no ve la herramienta
      const u = await pagina("sin-vendedor-" + Date.now() + "@prueba.mx"); await u.waitForTimeout(1200);
      exige(await u.evaluate(() => { const b = document.querySelector("#add-vv"); return !!b && b.hidden; }), "una cuenta sin el Laboratorio ve el botón «Vendedor virtual»");
      exige(!p.errs.length, "errores en el tour: " + p.errs.join(" | ").slice(0, 160));
      exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      await u.context().close(); await p.context().close(); await n.context().close();
    });
    // Reporte de Jesús Mayorga (1 dic 2026, licencia Desarrollos): en un punto de interés, la línea guía en «Guiones» o «Punteada»
    // se veía continua. La animación de entrada (que «traza» la línea) tapaba el estilo; ahora con guiones o puntos entra con un fundido.
    await paso("Punto de interés: la línea guía en guiones o punteada se ve así en el tour (la animación de entrada no la vuelve continua)", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Línea guía");
      const id = await idTour(n), d = await n.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), id), esc = d.escenas[0].id, yaw = (d.escenas[0].vista || {}).yaw || 0;
      const pi = (cid, linea, dy) => ({ id: cid, tipo: "interes", nombre: linea, visible: true, en3d: false, yaw: yaw + dy, pitch: 0.1,
        pi: { dato: "800 m", nombre: linea, detalle: "", color: "#FFFFFF", grosor: 2, linea, punto: "anillo", lado: "der", alto: 90, angulo: 45, horiz: 60, tam: 1, contraste: "sombra", animar: true, latido: false } });
      d.capas[esc] = (d.capas[esc] || []).concat([pi("pi-guiones", "guiones", -0.35), pi("pi-puntos", "puntos", 0), pi("pi-continua", "continua", 0.35)]);
      exige((await n.evaluate(([id, d]) => fetch("api/tours/" + id, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), [id, d])) === 200, "no se pudo guardar el tour");
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const t = await pagina(null); await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(5000);
      const r = await t.evaluate(() => Object.fromEntries([...document.querySelectorAll(".cp-interes")].map((el) => {
        const l = el.querySelector(".pi-linea:not(.sombra)"), cs = getComputedStyle(l);
        return [el.textContent.includes("guiones") ? "guiones" : el.textContent.includes("puntos") ? "puntos" : "continua", { dash: cs.strokeDasharray, op: +cs.opacity, entra: el.classList.contains("pi-entra") }];
      })));
      console.log("    líneas en el tour: " + JSON.stringify(r));
      const nums = (x) => (x.dash.match(/[\d.]+/g) || []).map(Number);
      exige(r.guiones && r.guiones.entra && nums(r.guiones).length === 2 && Math.abs(nums(r.guiones)[0] - 10) < 0.1 && Math.abs(nums(r.guiones)[1] - 6) < 0.1 && r.guiones.op > 0.9, "la línea en guiones no se ve en guiones: " + JSON.stringify(r.guiones));
      exige(r.puntos && nums(r.puntos).length === 2 && nums(r.puntos)[0] === 0 && Math.abs(nums(r.puntos)[1] - 6) < 0.1 && r.puntos.op > 0.9, "la línea punteada no se ve punteada: " + JSON.stringify(r.puntos));
      exige(r.continua && r.continua.op > 0.9, "la línea continua no se ve: " + JSON.stringify(r.continua));
      if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "linea-guia.png") });
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 160));
      await t.context().close(); await n.context().close();
    });
    // Pedido de Amar (dic 2026): las «maquetas digitales» de su curso (hoy las arma en 3DVista). Se sube el modelo 3D del proyecto
    // (.glb de fotogrametría), cada esfera se pone en él con un clic y en el tour el botón «Maqueta» abre el modelo: un toque en un
    // punto entra a esa esfera. Nace en el Laboratorio («Solo yo»).
    await paso("Maquetas digitales (Laboratorio, nace Solo yo): se sube el .glb, cada esfera se pone con un clic y en el tour se entra a ella desde la maqueta", async () => {
      const glb = glbPrueba({ textura: 3000 }); // textura de más de 2048: se guarda además una copia ligera para celular
      const n = await pagina(DUENO); await nuevoTour(n, "Fraccionamiento con maqueta"); await otraEsfera(n, "acceso", "#9bc", "#875");
      const id = await idTour(n), leer0 = () => n.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), id);
      // El estudio guarda unos segundos después del cambio: se espera a que llegue al servidor
      const leer = async (listo) => { let d; for (let i = 0; i < 20; i++) { d = await leer0(); if (!listo || listo(d)) return d; await n.waitForTimeout(500); } return d; };
      // Pedido de Amar (1 dic): «crea un botón para eso porque no se entiende». En Panoramas → Lista, junto a «Subir esferas»,
      // «Subir maqueta 3D» lleva a Media → Maqueta y abre el selector del archivo en el mismo clic
      exige(await n.isVisible('#pano-lista [data-mq-abrir="subir"]') && /Subir maqueta 3D/.test(await n.textContent('#pano-lista [data-mq-abrir="subir"]')), "no sale «Subir maqueta 3D» en Panoramas → Lista");
      const [selector] = await Promise.all([n.waitForEvent("filechooser", { timeout: 6000 }), n.click('#pano-lista [data-mq-abrir="subir"]')]);
      await n.waitForTimeout(800);
      exige(await n.isVisible('#subtabs button[aria-selected="true"]:has-text("Maqueta")') && await n.isVisible("#v-maqueta"), "«Subir maqueta 3D» no lleva a Media → Maqueta");
      exige(selector && !selector.isMultiple(), "«Subir maqueta 3D» no abre el selector del archivo");
      await n.waitForSelector(".guia-tarjeta", { timeout: 6000 }).catch(() => {});
      exige(/maquetas digitales/i.test(await n.textContent(".guia-tarjeta").catch(() => "")), "la primera vez no sale el mini tutorial de la maqueta");
      exige(await n.$(".guia-tarjeta .guia-anim"), "el tutorial de la maqueta no trae su animación");
      if (process.env.CAPTURAS) { await n.waitForTimeout(3600); await n.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-tutorial.png") }); }
      await pasarGuias(n);
      // Un archivo que no es .glb se rechaza con su aviso (elegido en el selector que abrió el botón)
      await selector.setFiles({ name: "modelo.obj", mimeType: "text/plain", buffer: Buffer.from("v 0 0 0") }); await n.waitForTimeout(800);
      exige(/\.glb/.test(await n.textContent("#toast").catch(() => "")), "un archivo que no es .glb no avisa: " + (await n.textContent("#toast").catch(() => "")));
      // El .glb: se prepara (copia para celular), se sube y queda girando
      await n.setInputFiles("#mq-archivo", { name: "fraccionamiento.glb", mimeType: "model/gltf-binary", buffer: glb });
      for (let i = 0; i < 60; i++) { await n.waitForTimeout(500); if (/Esferas en la maqueta/.test(await n.textContent("#mq-panel"))) break; }
      exige(/Esferas en la maqueta · 0 de 2/.test(await n.textContent("#mq-panel")), "no quedó lista la maqueta: " + (await n.textContent("#mq-panel")).slice(0, 200));
      let d = await leer((x) => x.proyecto.maqueta), M = d.proyecto.maqueta || {};
      exige(/^archivos\/maqueta-[a-z0-9]+\.glb$/.test(M.archivo || "") && /-m\.glb$/.test(M.movil || "") && M.stats && M.stats.triangulos === 3200 && M.stats.ladoTextura === 3000, "no se guardó la maqueta (o su copia para celular): " + JSON.stringify(M).slice(0, 300));
      const cel = await n.evaluate((r) => fetch(r).then(async (x) => ({ s: x.status, t: x.headers.get("content-type"), b: (await x.arrayBuffer()).byteLength })), "t/" + id + "/" + M.movil);
      exige(cel.s === 200 && /gltf-binary/.test(cel.t) && cel.b < glb.length, "la copia para celular no se subió o no es más ligera: " + JSON.stringify(cel) + " de " + glb.length);
      await n.waitForFunction(() => { const c = document.getElementById("mq-ed-carga"); return document.querySelector("#mq-lienzo canvas.mq-lienzo") && (!c || c.hidden); }, null, { timeout: 15000 });
      exige(/1 de 2|0 de 2/.test(await n.textContent("#mq-panel")) && await n.isVisible('#mq-tira [aria-pressed="true"]'), "no queda elegida la primera esfera para ponerla");
      // Un clic en el modelo: ahí queda la primera esfera y pasa sola a la siguiente; otro clic pone la segunda
      const caja = await n.locator("#mq-lienzo").boundingBox();
      await n.mouse.click(caja.x + caja.width * 0.5, caja.y + caja.height * 0.5); await n.waitForTimeout(700);
      exige(/1 de 2/.test(await n.textContent("#mq-panel")), "el clic en el modelo no puso el punto de la esfera");
      await n.mouse.click(caja.x + caja.width * 0.62, caja.y + caja.height * 0.56); await n.waitForTimeout(700);
      exige(/2 de 2/.test(await n.textContent("#mq-panel")) && (await n.$$("#mq-lienzo .mq-pin")).length === 2, "no quedaron las 2 esferas en la maqueta");
      // Un clic fuera del modelo no pone nada
      await n.click('#mq-tira [data-mq-esf]'); await n.waitForTimeout(300);
      await n.mouse.click(caja.x + 12, caja.y + 12); await n.waitForTimeout(600);
      exige(/no en el fondo/.test(await n.textContent("#toast").catch(() => "")), "un clic en el fondo no avisa");
      // Vista de inicio: se guarda después de mover el modelo
      exige(await n.$eval('#mq-panel [data-mq-ed="vista"]', (b) => b.disabled), "«Guardar esta vista» se puede usar sin haber movido el modelo");
      await n.mouse.move(caja.x + caja.width * 0.3, caja.y + caja.height * 0.4); await n.mouse.down();
      for (let k = 1; k <= 8; k++) await n.mouse.move(caja.x + caja.width * 0.3 + k * 18, caja.y + caja.height * 0.4 + k * 4);
      await n.mouse.up(); await n.waitForTimeout(500);
      await n.click('#mq-panel [data-mq-ed="vista"]'); await n.waitForTimeout(300);
      await n.click('#mq-panel [data-mq-ed="inicio"]'); await n.waitForTimeout(1800);
      d = await leer((x) => x.proyecto.maqueta && x.proyecto.maqueta.inicio && x.proyecto.maqueta.vista && Object.keys(x.proyecto.maqueta.pins || {}).length === 2); M = d.proyecto.maqueta;
      const esc = d.escenas.map((e) => e.id);
      exige(esc.every((e) => Array.isArray(M.pins[e]) && M.pins[e].length === 3 && M.pins[e].every(isFinite)) && M.vista && M.vista.dist > 0 && M.inicio === true, "no se guardaron los puntos, la vista o «Empezar en la maqueta»: " + JSON.stringify(M).slice(0, 300));
      // Los puntos quedan sobre el modelo (en sus coordenadas grandes de fotogrametría)
      exige(esc.every((e) => Math.abs(M.pins[e][0] - 250000) < 60 && Math.abs(M.pins[e][2] - 2300000) < 60 && M.pins[e][1] >= 1799 && M.pins[e][1] <= 1807), "los puntos no quedaron sobre el modelo: " + JSON.stringify(M.pins));
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-editor.png") });
      // Reporte de GEOINGENIEROS MEXICO (4 dic 2026): «los botones de las esferas se ven en pantalla cuando deberían cubrirse
      // por el modelo». Un punto debajo del terreno (visto desde arriba, lo tapa el modelo): en el estudio se atenúa y en el
      // tour se esconde; el que está sobre el modelo se sigue viendo.
      {
        const guardarT = (x) => n.evaluate(([t, x]) => fetch("api/tours/" + t, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(x) }).then((r) => r.status), [id, x]);
        const original = JSON.parse(JSON.stringify(d)), abajo = JSON.parse(JSON.stringify(d));
        abajo.proyecto.maqueta.pins[esc[0]] = [M.pins[esc[0]][0], M.pins[esc[0]][1] - 40, M.pins[esc[0]][2]];
        abajo.proyecto.maqueta.inicio = false;
        exige((await guardarT(abajo)) === 200, "no se pudo poner el punto debajo del terreno");
        const abrirMq = async () => { await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await pasarGuias(n); await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(400); await n.click('#subtabs button:has-text("Maqueta")'); await n.waitForTimeout(400); await n.waitForSelector("#mq-lienzo .mq-pin", { timeout: 20000 }); await n.waitForTimeout(1500); };
        await abrirMq();
        const clases = () => n.$$eval("#mq-lienzo .mq-pin", (l) => Object.fromEntries(l.map((b) => [b.dataset.mq, b.className])));
        let c = await clases();
        exige(/\btapado\b/.test(c[esc[0]] || "") && /\batenuar\b/.test(c[esc[0]] || "") && !/\btapado\b/.test(c[esc[1]] || ""), "en el estudio el punto que tapa el modelo no se atenúa (o se atenúa el que se ve): " + JSON.stringify(c));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-punto-tapado.png") });
        await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(1500);
        await n.click("#pv-ui .mq-boton").catch(() => {}); await n.waitForSelector("#pv-ui .mq-capa .mq-pin", { timeout: 20000 }); await n.waitForTimeout(1500);
        const ct = await n.$$eval("#pv-ui .mq-capa .mq-pin", (l) => Object.fromEntries(l.map((b) => [b.dataset.mq, b.className + " " + getComputedStyle(b).opacity])));
        exige(/\btapado\b/.test(ct[esc[0]] || "") && !/atenuar/.test(ct[esc[0]] || "") && !/\btapado\b/.test(ct[esc[1]] || ""), "en el tour el punto que tapa el modelo no se esconde: " + JSON.stringify(ct));
        await n.keyboard.press("Escape"); await n.waitForTimeout(500);
        exige((await guardarT(original)) === 200, "no se pudo regresar el punto");
        await abrirMq();
        c = await clases();
        exige(!/\btapado\b/.test(c[esc[0]] || "") && !/\btapado\b/.test(c[esc[1]] || ""), "los puntos sobre el modelo salen como tapados: " + JSON.stringify(c));
      }
      // De regreso en Panoramas, la tarjeta dice cuántas esferas van y abre la Maqueta
      await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(300); await n.click('#subtabs button:has-text("Lista")'); await n.waitForTimeout(600);
      exige(/Maqueta 3D/.test(await n.textContent('#pano-lista [data-mq-abrir="abrir"]').catch(() => "")) && /2 de 2 esferas/.test(await n.textContent('#pano-lista [data-mq-abrir="abrir"]')), "en Panoramas la tarjeta no dice que la maqueta ya tiene sus 2 esferas");
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-boton.png") });
      await n.click('#pano-lista [data-mq-abrir="abrir"]'); await n.waitForTimeout(1500);
      exige(await n.isVisible('#subtabs button[aria-selected="true"]:has-text("Maqueta")') && (await n.$$("#mq-lienzo .mq-pin")).length === 2, "la tarjeta «Maqueta 3D» no abre la maqueta");
      // Vista previa: empieza en la maqueta; un toque en el punto de «acceso» entra a esa esfera; el botón vuelve a la maqueta
      const entrar = async (t, raiz, nombre) => {
        await t.waitForSelector(raiz + " .mq-capa .mq-pin", { timeout: 20000 });
        exige(await t.evaluate(() => { const c = document.getElementById("pv-carga"); return !c || c.hidden; }), nombre + ": la maqueta se abrió debajo de la pantalla de carga");
        exige(/Entrar al recorrido/.test(await t.textContent(raiz + " .mq-cerrar")), nombre + ": al empezar en la maqueta no dice «Entrar al recorrido»");
        exige((await t.$$(raiz + " .mq-capa .mq-pin")).length === 2, nombre + ": no salen los 2 puntos en la maqueta");
        if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-" + nombre + ".png") });
        // La maqueta gira sola (sus puntos se mueven): el toque se manda directo al punto
        await vigilarSalida(t, raiz);
        await t.$eval(raiz + ' .mq-capa .mq-pin[data-mq="' + esc[1] + '"]', (b) => b.click()); await t.waitForTimeout(2800);
        exige(!(await t.$(raiz + " .mq-capa")) && (await t.isVisible(raiz + " .mq-boton")), nombre + ": tocar el punto no entró a la esfera (o no quedó el botón «Maqueta»)");
        exige(await t.evaluate(() => window.__mqSale && !window.__mqSale.cortina), nombre + ": al irse la maqueta se ve primero la esfera de antes: " + JSON.stringify(await t.evaluate(() => window.__mqSale)));
        await t.click(raiz + " .mq-boton"); await t.waitForSelector(raiz + " .mq-capa .mq-pin", { timeout: 15000 }); await t.waitForTimeout(400);
        exige(/Cerrar/.test(await t.textContent(raiz + " .mq-cerrar")) && (await t.$eval(raiz + ' .mq-capa .mq-pin[data-mq="' + esc[1] + '"]', (b) => b.classList.contains("elegido"))), nombre + ": la maqueta no marca la esfera donde estás");
        await t.click(raiz + " .mq-cerrar"); await t.waitForTimeout(800);
        exige(!(await t.$(raiz + " .mq-capa")), nombre + ": «Cerrar» no regresa a la esfera");
      };
      await n.click('button:has-text("Vista previa")'); await n.waitForTimeout(1500);
      await entrar(n, "#pv-ui", "previa");
      await n.keyboard.press("Escape"); await n.waitForTimeout(500);
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      // Publicado, en celular: pide la copia ligera, no la grande
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const ctx = await navegador.newContext(Object.assign({}, devices["iPhone 13"])), t = await ctx.newPage(); t.errs = []; t.on("pageerror", (e) => t.errs.push(e.message));
      const pedidos = []; t.on("request", (r) => { if (/\.glb(\?|$)/.test(r.url())) pedidos.push(r.url()); });
      await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(2500);
      await entrar(t, "#pv-ui", "celular");
      exige(pedidos.length && pedidos.every((u) => /-m\.glb/.test(u)), "en el celular no pidió la copia ligera: " + pedidos.join(" "));
      for (const lib of ["lib/maqueta.js", "lib/draco/draco_wasm_wrapper.js", "lib/draco/draco_decoder.wasm"]) exige((await t.evaluate((u) => fetch(u).then((r) => r.status), "/" + lib)) === 200, "el servidor de tours no entrega " + lib);
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 200));
      await ctx.close();
      // El .zip para otro hosting lleva el visor de la maqueta
      const dz = await n.evaluate((id) => fetch("api/tours/" + id + "/descargar").then((r) => r.json()), id);
      exige(["lib/maqueta.js", "lib/draco/draco_decoder.wasm"].every((l) => (dz.librerias || []).includes(l)), "el .zip no lleva el visor de la maqueta: " + JSON.stringify(dz.librerias));
      // Quitar la maqueta borra su archivo y el botón ya no sale
      await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(300); await n.click('#subtabs button:has-text("Maqueta")'); await n.waitForTimeout(1500);
      await n.click('#mq-panel [data-mq-ed="quitar"]'); await n.waitForTimeout(200); await n.click('#mq-panel [data-mq-ed="quitar"]'); await n.waitForTimeout(1800);
      d = await leer((x) => !x.proyecto.maqueta);
      exige(!d.proyecto.maqueta, "«Quitar» no quitó la maqueta");
      exige((await n.evaluate((r) => fetch(r).then((x) => x.status), "t/" + id + "/" + M.archivo)) === 404, "al quitar la maqueta su archivo se quedó guardado");
      await n.context().close();
      // Es del Laboratorio («Solo yo» al nacer)
      const u = await pagina("maqueta-" + Date.now() + "@prueba.mx"); await nuevoTour(u, "Sin maqueta");
      await u.click('#nav button:has-text("Media")'); await u.waitForTimeout(500);
      exige(!(await u.isVisible('#subtabs button:has-text("Maqueta")')), "una cuenta normal ya ve «Maqueta» (debe nacer en el Laboratorio)");
      await u.context().close();
    });
    // Pedido de Amar (2 dic 2026), como en 3DVista: «ubicar 3 puntos de tu esfera y 3 puntos del modelo… se genera un hotspot
    // conectado con referencia de dirección… cuando piques ese hotspot sientas la inmersión, que te vas del 3D a la realidad»
    await paso("Maquetas: conectar una esfera con 3 puntos (como en 3DVista) calcula desde dónde se tomó; en el tour se entra volando a ella", async () => {
      const n = await pagina(DUENO); await nuevoTour(n, "Maqueta con 3 puntos"); await otraEsfera(n, "jardin", "#9bc", "#875");
      const id = await idTour(n), leer0 = () => n.evaluate((id) => fetch("api/tours/" + id).then((r) => r.json()), id);
      const leer = async (listo) => { let d; for (let i = 0; i < 20; i++) { d = await leer0(); if (!listo || listo(d)) return d; await n.waitForTimeout(500); } return d; };
      const irMaqueta = async () => { await n.click('#nav button:has-text("Media")'); await n.waitForTimeout(300); await n.click('#subtabs button:has-text("Maqueta")'); await n.waitForTimeout(1300); await pasarGuias(n); };
      const listoModelo = () => n.waitForFunction(() => { const c = document.getElementById("mq-ed-carga"); return document.querySelector("#mq-lienzo canvas.mq-lienzo") && (!c || c.hidden); }, null, { timeout: 15000 });
      const cuenta = () => n.textContent("#mq-al-cuenta").catch(() => "");
      await irMaqueta();
      await n.setInputFiles("#mq-archivo", { name: "terreno.glb", mimeType: "model/gltf-binary", buffer: glbPrueba() });
      for (let i = 0; i < 60; i++) { await n.waitForTimeout(500); if (/Esferas en la maqueta/.test(await n.textContent("#mq-panel"))) break; }
      await listoModelo(); await pasarGuias(n);
      let d = await leer((x) => x.proyecto.maqueta && x.proyecto.maqueta.archivo), M = d.proyecto.maqueta;
      const esc = d.escenas.map((e) => e.id);
      // 1) Las cuentas. Con 3 puntos exactos sale la misma posición y el mismo giro (30 casos al azar); y con el visor de verdad y el
      // modelo de prueba (coordenadas grandes de fotogrametría), también con el modelo enderezado 90°, la posición vuelve en las del archivo
      const mate = await n.evaluate(async (url) => {
        const V = window.VisorMaqueta; let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        const angulos = (C, th, P, rot) => P.map((p) => { let v = [p[0] - C[0], p[1] - C[1], p[2] - C[2]]; if (rot) v = rot(v); const L = Math.hypot(v[0], v[1], v[2]), w = V.rotY(v.map((x) => x / L), -th); return [Math.atan2(w[0], -w[2]), -Math.asin(w[1])]; });
        let malos = 0, peor = 0;
        for (let k = 0; k < 30; k++) {
          const C = [R() * 400 - 200, 20 + R() * 150, R() * 400 - 200], th = R() * 6.2 - 3.1, e = 20 + R() * 150;
          const P = [0, 1, 2].map(() => [C[0] + (R() - 0.5) * 4 * e, R() * 0.3 * e, C[2] + (R() - 0.5) * 4 * e]);
          const r = V.resolver3(angulos(C, th, P), P);
          const dC = r ? Math.hypot(r.C[0] - C[0], r.C[1] - C[1], r.C[2] - C[2]) / C[1] : 1, dth = r ? Math.abs(Math.atan2(Math.sin(r.th - th), Math.cos(r.th - th))) : 1;
          if (!(dC < 1e-3 && dth < 1e-3 && r.error < 0.01)) malos++; peor = Math.max(peor, dC);
        }
        const caja = document.createElement("div"); caja.style.cssText = "position:fixed;left:0;top:0;width:400px;height:300px;opacity:0;pointer-events:none"; document.body.appendChild(caja);
        const res = [], C = [250010, 1830, 2300015], P = [[249980, 1802, 2299970], [250040, 1805, 2299990], [250005, 1803, 2300045]];
        for (const giro of [0, 90]) {
          const v = V.crear(caja, { url, giro }); await v.listo;
          const r = v.resolver(angulos(C, 0.8, P, giro ? (w) => [w[0], -w[2], w[1]] : null), P); // girado 90° sobre x: (x, y, z) → (x, −z, y)
          res.push({ giro, pos: r && r.pos, th: r && r.th, error: r && r.error }); v.destruir();
        }
        caja.remove();
        return { malos, peor, res };
      }, "t/" + id + "/" + M.archivo);
      exige(mate.malos === 0, "el cálculo de los 3 puntos falló en " + mate.malos + " de 30 casos (peor: " + mate.peor + ")");
      exige(mate.res.every((x) => x.pos && Math.hypot(x.pos[0] - 250010, x.pos[1] - 1830, x.pos[2] - 2300015) < 0.05 && Math.abs(x.th - 0.8) < 1e-3 && x.error < 0.01), "con el modelo de verdad no salió dónde se tomó la esfera: " + JSON.stringify(mate.res));
      // 2) En el estudio: con una esfera elegida, «Conectar con 3 puntos» la abre a la derecha del modelo, con su mini tutorial
      await n.click('#mq-tira [data-mq-esf="' + esc[1] + '"]'); await n.waitForTimeout(400);
      exige(await n.isVisible('#mq-tira [data-mq-esf="' + esc[1] + '"][aria-pressed="true"]') && /Conectar con 3 puntos/.test(await n.textContent('#mq-panel [data-mq-ed="alinear"]').catch(() => "")), "con una esfera elegida no sale «Conectar con 3 puntos»");
      await n.click('#mq-panel [data-mq-ed="alinear"]');
      await n.waitForSelector("#mq-esf:not([hidden]) #mq-stage canvas", { timeout: 10000 });
      await n.waitForSelector(".guia-tarjeta", { timeout: 6000 }).catch(() => {});
      exige(/conectar con 3 puntos/i.test(await n.textContent(".guia-tarjeta").catch(() => "")) && await n.$(".guia-tarjeta .guia-anim"), "la primera vez no sale el mini tutorial de los 3 puntos (con su animación)");
      if (process.env.CAPTURAS) { await n.waitForTimeout(5200); await n.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-3p-tutorial.png") }); }
      await pasarGuias(n);
      exige(/Esfera: 0 de 3 · Modelo: 0 de 3/.test(await cuenta()), "al entrar no dice cuántos puntos van: " + (await cuenta()));
      const ce = await n.locator("#mq-stage").boundingBox(), cm = await n.locator("#mq-lienzo").boundingBox();
      exige(ce && cm && ce.width > 150 && cm.width > 150 && ce.x > cm.x + cm.width / 2, "la esfera no sale a la derecha del modelo: " + JSON.stringify([ce, cm]));
      // Clic en la esfera pone un punto; arrastrar solo la gira
      await n.mouse.click(ce.x + ce.width * 0.3, ce.y + ce.height * 0.45); await n.waitForTimeout(400);
      await n.mouse.move(ce.x + ce.width * 0.5, ce.y + ce.height * 0.5); await n.mouse.down();
      for (let k = 1; k <= 6; k++) { await n.mouse.move(ce.x + ce.width * 0.5 + k * 10, ce.y + ce.height * 0.5); await n.waitForTimeout(30); }
      await n.mouse.up(); await n.waitForTimeout(500);
      exige(/Esfera: 1 de 3/.test(await cuenta()), "el clic en la esfera no puso el punto, o arrastrar puso otro: " + (await cuenta()));
      await n.mouse.click(ce.x + ce.width * 0.7, ce.y + ce.height * 0.5); await n.waitForTimeout(400);
      await n.mouse.click(ce.x + ce.width * 0.5, ce.y + ce.height * 0.75); await n.waitForTimeout(500);
      exige(/Esfera: 3 de 3 · Modelo: 0 de 3/.test(await cuenta()) && (await n.$$("#mq-esf-marcas .mq-em")).length === 3, "no quedaron los 3 puntos en la esfera: " + (await cuenta()));
      for (const [fx, fy] of [[0.5, 0.5], [0.62, 0.56], [0.4, 0.42]]) { await n.mouse.click(cm.x + cm.width * fx, cm.y + cm.height * fy); await n.waitForTimeout(600); }
      exige(/Modelo: 3 de 3/.test(await cuenta()) && (await n.$$("#mq-lienzo .mq-marca")).length === 3 && await n.isVisible("#mq-al-res"), "no quedaron los 3 puntos en el modelo, o no dice si empatan: " + (await cuenta()) + " · marcas " + (await n.$$("#mq-lienzo .mq-marca")).length);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-3p-editor.png") });
      d = await leer((x) => x.proyecto.maqueta.alin && x.proyecto.maqueta.alin[esc[1]]); M = d.proyecto.maqueta;
      const a1 = M.alin && M.alin[esc[1]];
      exige(a1 && a1.esfera.length === 3 && a1.esfera.every((q) => q.length === 2 && q.every(isFinite)) && a1.modelo.length === 3 && a1.modelo.every((q) => q.length === 3 && q.every(isFinite)) && isFinite(a1.error), "no se guardaron los 3 y 3 puntos: " + JSON.stringify(a1).slice(0, 300));
      exige(a1.modelo.every((q) => Math.abs(q[0] - 250000) < 60 && Math.abs(q[2] - 2300000) < 60 && q[1] >= 1799 && q[1] <= 1807), "los puntos no quedaron sobre el modelo: " + JSON.stringify(a1.modelo));
      // «Borrar puntos» empieza de nuevo (y quita la conexión); «Terminar» cierra la esfera
      await n.click('#mq-panel [data-mq-ed="borrar-puntos"]'); await n.waitForTimeout(400);
      exige(/Esfera: 0 de 3 · Modelo: 0 de 3/.test(await cuenta()) && !(await n.$$("#mq-esf-marcas .mq-em")).length && !(await n.$$("#mq-lienzo .mq-marca")).length, "«Borrar puntos» no los borró");
      await n.click('#mq-panel [data-mq-ed="terminar"]'); await n.waitForTimeout(500);
      exige(!(await n.isVisible("#mq-esf")) && /Esferas en la maqueta/.test(await n.textContent("#mq-panel")), "«Terminar» no cierra la esfera");
      d = await leer((x) => !(x.proyecto.maqueta.alin || {})[esc[1]]);
      exige(!(d.proyecto.maqueta.alin || {})[esc[1]], "«Borrar puntos» dejó la conexión guardada");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      // 3) Puntos que sí empatan, como los marca alguien con cuidado: dos de la esfera ya puestos y el tercero con un clic en el centro
      // de la esfera (lo que se ve al abrirla). Su punto queda donde se tomó la esfera.
      const vis = (d.escenas.find((e) => e.id === esc[1]) || {}).vista || {}, vy = +vis.yaw || 0, vp = +vis.pitch || 0;
      const C1 = [250008, 1826, 2300012], th1 = 0.6, rotY = (v, t) => [v[0] * Math.cos(t) + v[2] * Math.sin(t), v[1], -v[0] * Math.sin(t) + v[2] * Math.cos(t)];
      const centro = rotY([Math.sin(vy) * Math.cos(vp), -Math.sin(vp), -Math.cos(vy) * Math.cos(vp)], th1);
      const P1 = [[249985, 1803, 2299975], [250035, 1804, 2299995], C1.map((c, k) => c + centro[k] * 40)];
      const E1 = P1.slice(0, 2).map((p) => { const v = [p[0] - C1[0], p[1] - C1[1], p[2] - C1[2]], L = Math.hypot(v[0], v[1], v[2]), w = rotY(v.map((x) => x / L), -th1); return [Math.atan2(w[0], -w[2]), -Math.asin(w[1])]; });
      // La otra esfera ya conectada (desde un dron, más alto): al conectar la segunda se crean solos los hotspots entre las dos
      const C0 = [249990, 1840, 2299990], th0 = -0.4, P0 = [[249975, 1803, 2299980], [250020, 1805, 2300000], [249995, 1802, 2300030]];
      const angulos = (C, th, P) => P.map((p) => { const v = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], L = Math.hypot(v[0], v[1], v[2]), w = rotY(v.map((x) => x / L), -th); return [Math.atan2(w[0], -w[2]), -Math.asin(w[1])]; });
      d.proyecto.maqueta.alin = { [esc[1]]: { esfera: E1, modelo: P1, error: 0 }, [esc[0]]: { esfera: angulos(C0, th0, P0), modelo: P0, error: 0 } };
      await n.goto(ESTUDIO + "/api/tours/" + id); // fuera del estudio, para que no lo vuelva a guardar encima
      exige((await n.evaluate(([u, d]) => fetch(u, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), ["/api/tours/" + id, d])) === 200, "no se pudo preparar el tour de prueba");
      await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
      await irMaqueta(); await listoModelo();
      await n.click('#mq-tira [data-mq-esf="' + esc[1] + '"]'); await n.waitForTimeout(400);
      await n.click('#mq-panel [data-mq-ed="alinear"]'); await n.waitForSelector("#mq-esf:not([hidden]) #mq-stage canvas", { timeout: 10000 }); await n.waitForTimeout(800); await pasarGuias(n);
      exige(/Esfera: 2 de 3 · Modelo: 3 de 3/.test(await cuenta()), "al volver no cargó los puntos que ya tenía: " + (await cuenta()));
      const c2 = await n.locator("#mq-stage").boundingBox();
      await n.mouse.click(c2.x + c2.width / 2, c2.y + c2.height / 2); await n.waitForTimeout(600);
      exige(/Listo: quedó conectada/.test(await n.textContent("#mq-al-res").catch(() => "")) && await n.isVisible('#mq-panel [data-mq-ed="probar-entrada"]'), "con puntos que empatan no dice que quedó conectada: " + (await n.textContent("#mq-panel")).slice(0, 300));
      d = await leer((x) => ((x.proyecto.maqueta.alin || {})[esc[1]] || {}).esfera && x.proyecto.maqueta.alin[esc[1]].esfera.length === 3 && x.proyecto.maqueta.alin[esc[1]].esfera.every(Boolean)); M = d.proyecto.maqueta;
      const pin1 = M.pins[esc[1]];
      exige(pin1 && Math.hypot(pin1[0] - C1[0], pin1[1] - C1[1], pin1[2] - C1[2]) < 1 && M.alin[esc[1]].error < 1, "su punto no quedó donde se tomó la esfera: " + JSON.stringify([pin1, C1, M.alin[esc[1]].error]));
      // Amar (3 dic, en video): «que conectes todo al modelo y que ya esté conectado entre sí en las direcciones correctas…
      // que aparezcan también sus hotspots en las esferas». Cada esfera conectada trae un hotspot hacia la otra, donde está.
      const hsMq = (de, a) => (d.capas[de] || []).filter((c) => c.mq && c.tipo === "hotspot" && c.destino === a);
      const haciaDe = (Ca, tha, Cb) => angulos(Ca, tha, [Cb])[0];
      const cerca = (l, e) => l.length === 1 && Math.abs(Math.atan2(Math.sin(l[0].yaw - e[0]), Math.cos(l[0].yaw - e[0]))) < 0.03 && Math.abs(l[0].pitch - e[1]) < 0.03 && l[0].accion === "panorama";
      exige(cerca(hsMq(esc[1], esc[0]), haciaDe(C1, th1, C0)) && cerca(hsMq(esc[0], esc[1]), haciaDe(C0, th0, C1)), "no se crearon los hotspots entre las esferas conectadas (o no apuntan a donde está la otra): " + JSON.stringify([hsMq(esc[1], esc[0]), haciaDe(C1, th1, C0), hsMq(esc[0], esc[1]), haciaDe(C0, th0, C1)]));
      exige(/1 hotspot hacia las otras esferas conectadas/.test(await n.textContent("#mq-al-res")), "no dice que ya tiene su hotspot hacia la otra esfera: " + (await n.textContent("#mq-al-res")));
      await n.click('#mq-panel [data-mq-ed="probar-entrada"]'); await n.waitForTimeout(2200);
      if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-3p-probar.png") });
      await n.click('#mq-panel [data-mq-ed="terminar"]'); await n.waitForTimeout(400);
      exige(/conectada con 3 puntos/.test(await n.textContent("#mq-panel")) && /Ajustar sus 3 puntos/.test(await n.textContent('#mq-panel [data-mq-ed="alinear"]').catch(() => "")), "la esfera no dice que está conectada con 3 puntos");
      exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      // Amar (3 dic): «no ha quedado listo lo de los hotspots»: sus esferas se conectaron antes de que existieran. Un tour así
      // (conectado y sin estos hotspots): al abrirlo en el estudio salen solos, sin entrar a la Maqueta
      d = await leer((x) => Object.values(x.capas).flat().filter((c) => c.mq).length === 2);
      Object.keys(d.capas).forEach((k) => (d.capas[k] = d.capas[k].filter((c) => !c.mq)));
      await n.goto(ESTUDIO + "/api/tours/" + id);
      exige((await n.evaluate(([u, d]) => fetch(u, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.status), ["/api/tours/" + id, d])) === 200, "no se pudo preparar el tour sin hotspots");
      await n.goto(ESTUDIO + "/#t=" + id); await n.reload(); await n.waitForTimeout(2500); await cerrarAnuncio(n); await cerrarGuia(n);
      d = await leer((x) => Object.values(x.capas).flat().filter((c) => c.mq).length === 2);
      exige(cerca(hsMq(esc[1], esc[0]), haciaDe(C1, th1, C0)) && cerca(hsMq(esc[0], esc[1]), haciaDe(C0, th0, C1)), "un tour conectado de antes no sacó sus hotspots al abrirlo: " + JSON.stringify([hsMq(esc[1], esc[0]), hsMq(esc[0], esc[1])]));
      // 4) En el tour: tocar el punto de la esfera conectada no corta, vuela hasta adentro de ella (tarda más) y entra; al abrir la
      // maqueta desde ahí, empieza dentro de la esfera y sale volando
      exige((await n.evaluate((id) => fetch("api/tours/" + id + "/publicar", { method: "POST" }).then((r) => r.status), id)) === 200, "no se pudo publicar");
      const ctx = await navegador.newContext({ viewport: { width: 1280, height: 760 } }), t = await ctx.newPage(); t.errs = []; t.on("pageerror", (e) => t.errs.push(e.message));
      await t.goto(TOURS + "/" + id + "/"); await t.waitForTimeout(3000);
      await t.click("#pv-ui .mq-boton"); await t.waitForSelector('#pv-ui .mq-capa .mq-pin[data-mq="' + esc[1] + '"]', { timeout: 20000 }); await t.waitForTimeout(500);
      await vigilarSalida(t, "#pv-ui");
      await t.$eval('#pv-ui .mq-capa .mq-pin[data-mq="' + esc[1] + '"]', (b) => b.click()); await t.waitForTimeout(1100);
      exige(await t.evaluate(() => { const c = document.querySelector("#pv-ui .mq-capa"); return !!c && !c.classList.contains("sale"); }), "tocar la esfera conectada no voló: cortó directo a la esfera");
      if (process.env.CAPTURAS) await t.screenshot({ path: path.join(process.env.CAPTURAS, "maqueta-3p-vuelo.png") });
      await t.waitForTimeout(2200);
      exige(!(await t.$("#pv-ui .mq-capa")) && await t.isVisible("#pv-ui .mq-boton"), "después del vuelo no entró a la esfera");
      exige(await t.evaluate(() => window.__mqSale && !window.__mqSale.cortina), "al irse la maqueta se ve primero la esfera de antes: " + JSON.stringify(await t.evaluate(() => window.__mqSale)));
      await t.click("#pv-ui .mq-boton"); await t.waitForSelector("#pv-ui .mq-capa .mq-pin", { timeout: 15000 }); await t.waitForTimeout(1900);
      exige(await t.$eval('#pv-ui .mq-capa .mq-pin[data-mq="' + esc[1] + '"]', (b) => b.classList.contains("elegido")), "la maqueta no marca la esfera conectada donde estás");
      await t.click("#pv-ui .mq-cerrar"); await t.waitForTimeout(800);
      exige(!t.errs.length, "errores en el tour: " + t.errs.join(" | ").slice(0, 200));
      await ctx.close(); await n.context().close();
    });
    // Pedido de Amar (3 dic 2026): «tengo varios tours en 3DVista… no es viable volverlos a armar… una carpeta de esas,
    // literalmente ponerla, que se convierta y que lo abra Mozari». Proyecto de prueba armado como los de 3DVista: project.vtp
    // (zip con script.js), las fotos en media/panoramas, imágenes en hotspots/ y popups/ y la música en media/audios.
    await paso("Importar de 3DVista (Laboratorio, nace Solo yo): eliges la carpeta del proyecto y sale el tour con sus esferas, nombres, vista de inicio, color, hotspots, fichas, imágenes y música; si se corta, sigue donde se quedó", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const L = (v) => ({ value: v, class: "LocaleValue" });
      const json = {
        enablePanorama3DTransition: true,
        locales: [{ data: { "panorama_A.label": L("Entrada"), "panorama_B.label": L("Jardín"), "panorama_C.label": L("Perdida"), "popup_F.path": L("popups/FICHA TOMATE.png"), "audio_M.path": L("media/audios/musica.wav"), "PopupWebFrameBehaviour_W.url": L("https://example.com/") } }],
        medias: ["this.panorama_A", "this.panorama_B", "this.panorama_C"],
        definitions: [
          { id: "panorama_A", class: "PanoramaEditable", paths: ["media/panoramas/entrada.png"], camera: "this.panorama_A_camera", pose: { class: "PanoramaPose", yaw: 0, pitch: 0, roll: 0 },
            frames: [{ class: "CubicPanoramaFrame", filter: { class: "ImageFilters", colorMatrixFilter: { matrix: [1.2, 0, 0, 0, 10, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0] } } }],
            overlays: ["this.ov_link", "this.ov_label", "this.ov_ficha", "this.ov_web", "this.ov_texto", "this.ov_apagado", "this.ov_c"] },
          { id: "panorama_A_camera", class: "PanoramaCamera", initialPosition: { class: "PanoramaCameraPosition", yaw: 30, pitch: -10 } },
          { id: "panorama_B", class: "PanoramaEditable", paths: ["media/panoramas/jardin.png"], camera: "this.panorama_B_camera", overlays: ["this.ov_back"] },
          { id: "panorama_B_camera", class: "PanoramaCamera", initialPosition: { class: "PanoramaCameraPosition", yaw: 0, pitch: 0 } },
          { id: "panorama_C", class: "PanoramaEditable", paths: ["media/panoramas/perdida.png"], overlays: [] },
          // Zona casi invisible que lleva al Jardín, y a 8° su etiqueta: la etiqueta se queda con la acción
          { id: "ov_link", class: "HotspotPanoramaOverlayEditable", enabled: true, items: [{ class: "HotspotPanoramaOverlayAnimatedBitmapImage", yaw: 20, pitch: -10, opacity: 0.01, hfov: 10, path: "hotspots/Hotspot_X.png" }], areas: ["this.area_link"] },
          { id: "area_link", class: "HotspotPanoramaOverlayArea", behaviours: ["this.beh_link"] },
          { id: "beh_link", class: "PanoramaBehaviour", action: "openPanorama", media: "this.panorama_B" },
          { id: "ov_label", class: "HotspotPanoramaOverlayEditable", enabled: true, items: [{ class: "HotspotPanoramaOverlayBitmapImage", yaw: 20, pitch: -2, hfov: 20, rotationX: -30, path: "hotspots/etiqueta.png" }], areas: [] },
          // Un call-out que abre su ficha técnica (popup)
          { id: "ov_ficha", class: "HotspotPanoramaOverlayEditable", enabled: true, items: [{ class: "HotspotPanoramaOverlayBitmapImage", yaw: -60, pitch: 5, hfov: 12, path: "hotspots/callout.png" }], areas: ["this.area_ficha"] },
          { id: "area_ficha", class: "HotspotPanoramaOverlayArea", behaviours: ["this.beh_ficha"] },
          { id: "beh_ficha", class: "PopupPanoramaOverlayBehaviour", action: "openPopupPanoramaOverlay", overlay: "this.popup_F" },
          { id: "popup_F", class: "PopupPanoramaOverlayEditable", yaw: -60, pitch: 0 },
          // Un punto visible que abre una página web
          { id: "ov_web", class: "HotspotPanoramaOverlayEditable", enabled: true, items: [{ class: "HotspotPanoramaOverlayAnimatedBitmapImage", yaw: 100, pitch: 0, opacity: 1, hfov: 8 }], areas: ["this.area_web"] },
          { id: "area_web", class: "HotspotPanoramaOverlayArea", behaviours: ["this.PopupWebFrameBehaviour_W"] },
          { id: "PopupWebFrameBehaviour_W", class: "PopupWebFrameBehaviour", action: "openPopupWebFrame" },
          { id: "ov_texto", class: "HotspotPanoramaOverlayEditable", enabled: true, items: [{ class: "HotspotPanoramaOverlayTextImage", yaw: 0, pitch: 0 }], areas: [] },
          { id: "ov_apagado", class: "HotspotPanoramaOverlayEditable", enabled: false, items: [{ class: "HotspotPanoramaOverlayBitmapImage", yaw: 50, pitch: 0, hfov: 10, path: "hotspots/etiqueta.png" }], areas: [] },
          { id: "ov_c", class: "HotspotPanoramaOverlayEditable", enabled: true, items: [{ class: "HotspotPanoramaOverlayAnimatedBitmapImage", yaw: -120, pitch: -20, opacity: 1, hfov: 10 }], areas: ["this.area_c"] },
          { id: "area_c", class: "HotspotPanoramaOverlayArea", behaviours: ["this.beh_c"] },
          { id: "beh_c", class: "PanoramaBehaviour", media: "this.panorama_C" },
          { id: "ov_back", class: "HotspotPanoramaOverlayEditable", enabled: true, items: [{ class: "HotspotPanoramaOverlayAnimatedBitmapImage", yaw: -170, pitch: -15, opacity: 1, hfov: 10 }], areas: ["this.area_back"] },
          { id: "area_back", class: "HotspotPanoramaOverlayArea", behaviours: ["this.beh_back"] },
          { id: "beh_back", class: "PanoramaBehaviour", media: "this.panorama_A" },
          { id: "audio_M", class: "MediaAudio" },
        ],
      };
      const vtp = zipPrueba([["fonts/", Buffer.alloc(0)], ["info", Buffer.from('{"class":"SkinInfo"}')], ["script.js", Buffer.from(JSON.stringify(json)), true], ["hotspots/Hotspot_X.png", pngPrueba(16, 16, [255, 255, 255])]]);
      // La carpeta del proyecto en disco, como la que guarda 3DVista (el selector de carpetas pide una carpeta de verdad)
      const os = require("os"), raiz = fs.mkdtempSync(path.join(os.tmpdir(), "i3-")), carpeta = path.join(raiz, "Proyecto Prueba 3DVista"), sinVtp = path.join(raiz, "Solo fotos");
      const poner = (rel, buf) => { const f = path.join(carpeta, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); };
      poner("project.vtp", vtp);
      poner("media/panoramas/entrada.png", pngPrueba(2048, 1024, [100, 100, 100]));
      poner("media/panoramas/jardin.png", pngPrueba(2048, 1024, null, (x, y) => (y < 512 ? [120, 170, 210] : [90, 140, 70])));
      poner("hotspots/etiqueta.png", pngPrueba(200, 60, [240, 240, 240]));
      poner("hotspots/callout.png", pngPrueba(300, 120, [200, 40, 40]));
      poner("popups/FICHA TOMATE.png", pngPrueba(600, 800, [250, 250, 240]));
      poner("media/audios/musica.wav", wavPrueba(4));
      fs.mkdirSync(sinVtp, { recursive: true }); fs.writeFileSync(path.join(sinVtp, "entrada.png"), pngPrueba(64, 32, [100, 100, 100]));
      const J = (m, c) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
      const dueno = await pagina(DUENO), correo = "i3-" + Date.now() + "@prueba.mx";
      const antes = (((await api(dueno, "api/admin/laboratorio")).d.funciones || []).find((f) => f.clave === "importar-3dvista") || {});
      exige(antes.clave === "importar-3dvista" && (antes.modo || "yo") === "yo", "«Importar de 3DVista» no está en el Laboratorio o no nace «Solo yo»: " + JSON.stringify(antes).slice(0, 120));
      // Una cuenta que no la tiene no la ve
      const u = await pagina("sin-i3-" + Date.now() + "@prueba.mx"); await u.waitForTimeout(1500);
      exige(!(await u.isVisible("[data-i3-nuevo]")), "una cuenta normal ya ve «Importar de 3DVista» (debe nacer en el Laboratorio)");
      await u.context().close();
      exige((await api(dueno, "api/admin/laboratorio/importar-3dvista", J("PUT", { modo: "probadores", probadores: [correo] }))).s === 200, "no se pudo dar la función a la cuenta de prueba");
      const n = await pagina(correo);
      try {
        // 1) Mis Tours: la tarjeta «Importar de 3DVista» y su mini tutorial la primera vez
        await cerrarAnuncio(n); await n.waitForTimeout(1200);
        exige(await n.isVisible("[data-i3-nuevo]"), "en Mis Tours no sale «Importar de 3DVista»");
        // Los tutoriales que salgan (la bienvenida de la cuenta nueva y el de esta función): se leen y se pasan
        const vistos = []; let conAnim = false;
        for (let i = 0, quieto = 0; i < 30 && quieto < 4; i++) {
          await n.waitForTimeout(700);
          if (!(await n.isVisible(".guia-tarjeta").catch(() => false))) { quieto++; continue; }
          quieto = 0; const t = await n.textContent(".guia-tarjeta"); vistos.push(t);
          if (/importar de 3DVista/i.test(t)) { conAnim = !!(await n.$(".guia-tarjeta .guia-anim")); if (process.env.CAPTURAS) { await n.waitForTimeout(4200); await n.screenshot({ path: path.join(process.env.CAPTURAS, "i3-tutorial.png") }); } }
          await n.click('.guia-tarjeta [data-guia="seguir"]').catch(() => {}); await cerrarAnuncio(n);
        }
        exige(vistos.some((t) => /importar de 3DVista/i.test(t)) && conAnim, "la primera vez no sale el mini tutorial de importar de 3DVista (con su animación): " + vistos.map((t) => t.slice(0, 40)).join(" | "));
        // 2) Crea el tour y lo abre con el importador
        await Promise.all([n.waitForNavigation({ timeout: 15000 }).catch(() => {}), n.click("[data-i3-nuevo]")]);
        await n.waitForSelector("#dlg-3dv[open]", { timeout: 15000 }); await cerrarAnuncio(n);
        const id = await idTour(n);
        exige(id && /Elegir la carpeta/.test(await n.textContent("#dlg-3dv")), "no se abrió el importador en el tour nuevo");
        // 3) Una carpeta sin project.vtp: lo dice
        await n.setInputFiles("#i3-carpeta", sinVtp); await n.waitForSelector("#i3-error", { timeout: 10000 });
        exige(/project\.vtp/.test(await n.textContent("#i3-error")), "una carpeta sin proyecto no avisa: " + (await n.textContent("#dlg-3dv")));
        // 4) La carpeta del proyecto: el resumen
        await n.setInputFiles("#i3-carpeta", carpeta); await n.waitForSelector('#dlg-3dv [data-i3="importar"]', { timeout: 15000 });
        const res = await n.textContent("#dlg-3dv");
        exige(/2\s*esferas/.test(res) && /2\s*hotspots entre esferas/.test(res) && /1\s*fichas/.test(res) && /2\s*imágenes/.test(res) && /1\s*páginas web/.test(res) && /La música/.test(res) && /perdida\.png/.test(res) && /1 textos de 3DVista no se pasan/.test(res),
          "el resumen no dice lo que trae el proyecto: " + res.replace(/\s+/g, " ").slice(0, 600));
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "i3-resumen.png") });
        // 5) Crear el tour
        await cerrarAnuncio(n); await n.click('#dlg-3dv [data-i3="importar"]');
        await n.waitForFunction(() => /Listo\./.test((document.getElementById("dlg-3dv") || {}).textContent || ""), null, { timeout: 150000 });
        if (process.env.CAPTURAS) await n.screenshot({ path: path.join(process.env.CAPTURAS, "i3-listo.png") });
        const leer = async (listo) => { let d; for (let i = 0; i < 20; i++) { d = (await api(n, "api/tours/" + id)).d; if (!listo || listo(d)) return d; await n.waitForTimeout(500); } return d; };
        let d = await leer((x) => x.escenas.length === 2 && x.proyecto.musica && x.proyecto.musica.archivo && Object.values(x.capas).flat().length >= 4);
        const A = d.escenas.find((e) => e.nombre === "Entrada"), B = d.escenas.find((e) => e.nombre === "Jardín"), r = (g) => (g * Math.PI) / 180, cerca = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.002;
        exige(A && B && d.escenas.length === 2 && d.proyecto.escenaInicial === A.id && d.escenas[0].id === A.id, "no quedaron las 2 esferas con sus nombres y la de inicio: " + JSON.stringify(d.escenas.map((e) => e.nombre)));
        exige(cerca(A.vista.yaw, r(30)) && cerca(A.vista.pitch, r(10)), "la vista de inicio no es la de 3DVista: " + JSON.stringify(A.vista));
        exige(d.proyecto.nombre === "Proyecto Prueba 3DVista", "el tour no tomó el nombre de la carpeta: " + d.proyecto.nombre);
        const cA = d.capas[A.id] || [], cB = d.capas[B.id] || [];
        const eti = cA.find((c) => c.tipo === "imagen" && c.nombre === "etiqueta"), cal = cA.find((c) => c.tipo === "imagen" && c.nombre === "callout"), web = cA.find((c) => c.accion === "web"), vuelta = cB.find((c) => c.tipo === "hotspot");
        exige(eti && eti.accion === "panorama" && eti.destino === B.id && cerca(eti.yaw, r(20)) && cerca(eti.pitch, r(2)) && eti.t3d && eti.t3d.inclinar === 30 && Math.abs(eti.tamano - 141) <= 1 && Math.abs(eti.proporcion - 0.3) < 0.01 && eti.de3dv,
          "la etiqueta no quedó con su lugar, tamaño, inclinación y la acción de la zona invisible: " + JSON.stringify(eti));
        exige(cal && cal.accion === "imagen" && /^archivos\/3dv-/.test(cal.imagen || "") && /^archivos\/3dv-/.test(cal.foto || ""), "el call-out no abre su ficha: " + JSON.stringify(cal));
        exige(web && web.tipo === "hotspot" && web.url === "https://example.com/" && cerca(web.yaw, r(100)), "el punto de la página web no quedó: " + JSON.stringify(web));
        exige(!cA.some((c) => c.tipo === "hotspot" && c.accion === "panorama") && cA.length === 3, "sobran capas en la Entrada (zona invisible, texto, apagado o la esfera que falta): " + JSON.stringify(cA.map((c) => [c.tipo, c.nombre, c.accion])));
        exige(vuelta && vuelta.accion === "panorama" && vuelta.destino === A.id && cerca(vuelta.yaw, r(-170)) && cerca(vuelta.pitch, r(15)), "el hotspot de regreso no quedó: " + JSON.stringify(vuelta));
        // El color de 3DVista (rojo × 1.2 + 10): la Entrada era gris 100
        const col = await n.evaluate(async (u) => { const b = await (await fetch(u)).blob(), bm = await createImageBitmap(b), c = new OffscreenCanvas(bm.width, bm.height), x = c.getContext("2d"); x.drawImage(bm, 0, 0); const px = x.getImageData(0, 0, bm.width, bm.height).data; let rr = 0, gg = 0, k = 0; for (let i = 0; i < px.length; i += 40) { rr += px[i]; gg += px[i + 1]; k++; } return [rr / k, gg / k]; }, "t/" + id + "/escenas/" + A.id + "/preview.jpg");
        exige(Math.abs(col[0] - 130) < 8 && Math.abs(col[1] - 100) < 8, "la esfera no trae el ajuste de color de 3DVista: " + JSON.stringify(col));
        // 6) Si se corta y se vuelve a elegir la carpeta: no repite esferas ni capas
        await n.click('#dlg-3dv [data-i3="cerrar"]').catch(() => {}); await n.waitForTimeout(400);
        await n.click('#nav button:has-text("Panoramas")'); await n.waitForTimeout(300); await n.click('#subtabs button:has-text("Lista")'); await n.waitForTimeout(800);
        exige(await n.isVisible("[data-i3-abrir]"), "en Panoramas no se puede volver a abrir el importador");
        await n.click("[data-i3-abrir]"); await n.waitForSelector("#dlg-3dv[open]");
        await n.click('#dlg-3dv [data-i3="otra"]').catch(() => {}); await n.waitForTimeout(300);
        await n.setInputFiles("#i3-carpeta", carpeta); await n.waitForSelector('#dlg-3dv [data-i3="importar"]', { timeout: 15000 });
        await n.click('#dlg-3dv [data-i3="importar"]'); await n.waitForFunction(() => /Listo\./.test((document.getElementById("dlg-3dv") || {}).textContent || ""), null, { timeout: 60000 });
        d = await leer();
        exige(d.escenas.length === 2 && (d.capas[A.id] || []).length === 3 && (d.capas[B.id] || []).length === 1, "al volver a importar se repitieron esferas o capas: " + d.escenas.length + " esferas, " + JSON.stringify([(d.capas[A.id] || []).length, (d.capas[B.id] || []).length]));
        exige(!n.errs.length, "errores en el estudio: " + n.errs.join(" | ").slice(0, 200));
      } finally {
        await api(dueno, "api/admin/laboratorio/importar-3dvista", J("PUT", { modo: antes.modo || "yo", probadores: antes.probadores || [] })).catch(() => {});
        await n.context().close(); await dueno.context().close();
      }
    });
    // Reporte de José Sánchez (30 nov 2026, cuenta de prueba, laptop de 1366×615): «no puedo cargar ni voz ni música». Mozari sí
    // rechazaba su archivo con su aviso, pero el aviso salía hasta abajo de la ventana (después de la lista de voces) y no lo veía;
    // ahí mismo quedaban «Subir mi audio» y la nota de que las voces vienen con licencia.
    await paso("Sonido del tour en pantalla chica y cuenta de prueba: el aviso de un archivo que no entra sale junto a la música y a la vista; «Subir mi audio» va arriba", async () => {
      const api = (p, ruta, op) => p.evaluate(([r, o]) => fetch(r, o).then(async (x) => ({ s: x.status, d: await x.json().catch(() => null) })), [ruta, op || {}]);
      const J = (m, b) => ({ method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      const n = await pagina(DUENO, { sonido: true });
      const antes = ((await api(n, "api/admin/laboratorio")).d.funciones || []).find((f) => f.clave === "voz-ia");
      exige(antes && (await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: "todos" }))).s === 200, "no se pudo abrir el sonido del tour a todas las cuentas (como en producción)");
      let u = null;
      try {
        u = await pagina("pantalla-chica-" + Date.now() + "@prueba.mx", { sonido: true, viewport: { width: 1366, height: 615 } });
        await nuevoTour(u, "Edificio");
        await u.click('#nav button:has-text("Proyecto")'); await u.waitForTimeout(500); await u.click('#subtabs button:has-text("Música")'); await u.waitForTimeout(800); await pasarGuias(u);
        await u.click("#m-abrir-sonido"); await u.waitForSelector("#dlg-voz[open] #vz-saldo", { timeout: 8000 }); await u.waitForTimeout(1500); await pasarGuias(u);
        // Dónde queda cada cosa: y si se ve sin recorrer la ventana
        const ver = () => u.evaluate(() => {
          const d = document.querySelector("#dlg-voz"), r = d.getBoundingClientRect(), de = (q) => { const e = d.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { y: b.top, texto: e.innerText.trim(), aLaVista: b.height > 0 && b.top >= r.top && b.bottom <= Math.min(r.bottom, innerHeight), enMusica: !!e.closest("#son-musica"), enVoz: !!e.closest("#son-voz") }; };
          return { musica: d.querySelector("#son-musica-nombre").innerText, avisoMusica: de("#son-musica-error"), avisoVoz: de("#vz-error"), subir: de('label[for="son-voz-archivo"]'), saldo: de("#vz-saldo"), texto: de("textarea"), crear: de('[data-vz="audio"]'), vozActual: de("#son-voz-actual") };
        });
        let v = await ver();
        exige(v.subir && v.saldo && v.subir.aLaVista && v.saldo.aLaVista && v.subir.y < v.texto.y && /vienen con las licencias Pro y Desarrollos/.test(v.saldo.texto) && /subir tu propio audio/.test(v.saldo.texto), "en cuenta de prueba «Subir mi audio» y su explicación no están arriba y a la vista: " + JSON.stringify([v.subir, v.saldo, v.texto]));
        exige(await u.isDisabled('#dlg-voz [data-vz="audio"]') && (await u.locator('#dlg-voz label[for="son-voz-archivo"]').count()) === 1 && (await u.locator("#dlg-voz #vz-saldo").count()) === 1, "«Crear la voz» no está apagado en cuenta de prueba, o «Subir mi audio» sale dos veces");
        // Un audio de WhatsApp (.ogg): el aviso sale junto a la música, a la vista
        await u.setInputFiles("#son-musica-archivo", { name: "nota-de-voz.ogg", mimeType: "audio/ogg", buffer: Buffer.alloc(40000, 1) }); await u.waitForTimeout(1200);
        v = await ver();
        exige(v.avisoMusica && v.avisoMusica.enMusica && v.avisoMusica.aLaVista && /MP3, M4A o WAV/.test(v.avisoMusica.texto) && !v.avisoVoz && v.musica === "Sin música", "con un .ogg el aviso no sale junto a la música y a la vista: " + JSON.stringify(v));
        if (process.env.CAPTURAS) await u.screenshot({ path: path.join(process.env.CAPTURAS, "sonido-aviso-musica.png") });
        // Una canción de más de 25 MB: lo dice ahí mismo
        await u.setInputFiles("#son-musica-archivo", { name: "cancion.wav", mimeType: "audio/wav", buffer: Buffer.concat([wavPrueba(2), Buffer.alloc(26 * 1048576, 0)]) }); await u.waitForTimeout(2000);
        v = await ver();
        exige(v.avisoMusica && v.avisoMusica.enMusica && v.avisoMusica.aLaVista && /pesa más de 25 MB/.test(v.avisoMusica.texto), "con una canción de 26 MB el aviso no sale junto a la música: " + JSON.stringify(v.avisoMusica));
        // Una que sí entra: se sube y el aviso se va
        await u.setInputFiles("#son-musica-archivo", { name: "fondo.wav", mimeType: "audio/wav", buffer: wavPrueba(20) });
        await u.waitForFunction(() => /fondo\.wav/.test((document.querySelector("#son-musica-nombre") || {}).textContent || ""), null, { timeout: 15000 });
        v = await ver();
        exige(!v.avisoMusica && !v.avisoVoz, "con la canción ya arriba sigue el aviso: " + JSON.stringify([v.avisoMusica, v.avisoVoz]));
        // Su propia voz: si el archivo no entra, el aviso sale arriba en Voz (junto a «Subir mi audio»); si entra, queda puesta
        await u.setInputFiles("#son-voz-archivo", { name: "mi-voz.ogg", mimeType: "audio/ogg", buffer: Buffer.alloc(40000, 1) }); await u.waitForTimeout(1200);
        v = await ver();
        exige(v.avisoVoz && v.avisoVoz.enVoz && v.avisoVoz.aLaVista && v.avisoVoz.y < v.texto.y && /MP3, M4A o WAV/.test(v.avisoVoz.texto) && !v.avisoMusica, "con un .ogg como voz el aviso no sale arriba en Voz y a la vista: " + JSON.stringify(v.avisoVoz));
        await u.setInputFiles("#son-voz-archivo", { name: "mi-voz.wav", mimeType: "audio/wav", buffer: wavPrueba(5) });
        await u.waitForSelector("#son-voz-actual", { timeout: 15000 }); await u.waitForTimeout(600);
        v = await ver();
        exige(/mi-voz\.wav/.test(v.vozActual.texto) && !v.avisoVoz && !v.avisoMusica, "en cuenta de prueba no se pudo subir la voz propia: " + JSON.stringify(v));
        exige(!u.errs.length, "errores: " + u.errs.join(" | ").slice(0, 160));
        // Con licencia nada cambia: «Subir mi audio» sigue abajo, junto a «Crear la voz»
        await nuevoTour(n, "Con licencia");
        await n.click('#nav button:has-text("Proyecto")'); await n.waitForTimeout(500); await n.click('#subtabs button:has-text("Música")'); await n.waitForTimeout(800); await pasarGuias(n);
        await n.click("#m-abrir-sonido"); await n.waitForSelector("#dlg-voz[open] #vz-saldo", { timeout: 8000 }); await n.waitForTimeout(1200); await pasarGuias(n);
        exige(await n.evaluate(() => { const l = document.querySelector('#dlg-voz label[for="son-voz-archivo"]'), b = document.querySelector('#dlg-voz [data-vz="audio"]'), t = document.querySelector("#dlg-voz textarea"); return !!l && l.parentNode === b.parentNode && l.getBoundingClientRect().top > t.getBoundingClientRect().top && !b.disabled; }), "con licencia «Subir mi audio» ya no está junto a «Crear la voz»");
        exige(!n.errs.length, "errores: " + n.errs.join(" | ").slice(0, 160));
      } finally {
        await api(n, "api/admin/laboratorio/voz-ia", J("PUT", { modo: antes.modo, probadores: antes.probadores || [] }));
        if (u) await u.context().close(); await n.context().close();
      }
    });
    await paso("Sin errores de JavaScript en el estudio", async () => { exige(!a.errs.length && !g.errs.length, (a.errs.concat(g.errs)).join(" | ").slice(0, 200)); });
    await navegador.close();
  } catch (e) {
    resultados.push({ nombre: "Arranque de la revisión", ok: false, motivo: e.message });
    console.log("  ✗ " + e.message);
  } finally {
    apagar();
  }
  const bien = resultados.filter((r) => r.ok).length;
  console.log("\n" + (bien === resultados.length ? "✓" : "✗") + " " + bien + " de " + resultados.length + " pruebas pasaron\n");
  if (!SOLO) fs.writeFileSync(path.join(__dirname, "ultima-revision.json"), JSON.stringify({ fecha: new Date().toISOString(), bien, total: resultados.length, resultados }, null, 1));
  process.exit(bien === resultados.length ? 0 : 1);
})();
