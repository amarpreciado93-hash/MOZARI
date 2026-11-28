// Mozari · ASESOR CON IA EN EL TOUR (Laboratorio «asesor-ia», pedido de Amar 27 nov 2026)
//
// «Un chat en el tour que le contesta al cliente a cualquier hora: precios, qué lotes siguen disponibles, medidas,
// ubicación y planes de pago… y cuando se interesa, se lo pasa al vendedor». Contesta Claude (Haiku) SOLO con lo del
// tour publicado: sus lotes con estado, precio y superficie, y lo que el dueño escribió para su asesor (Interfaz →
// «Asesor con IA»). Cuando el visitante quiere visitar, apartar o hablar con alguien, el asesor lo manda al WhatsApp
// (el del vendedor de su link, o el del tour) con un resumen de lo que quiere. Mozari no guarda datos de nadie: las
// conversaciones no se guardan, solo cuántos mensajes lleva cada una.
//
// Sin sorpresas de cobro (créditos de IA, pedido de Amar: «que yo no pague nada nunca»): cada conversación usa
// 1 crédito de la cuenta dueña del tour (de los del mes y, si se acabaron, de los comprados). Sin créditos, el tour
// ofrece el WhatsApp en lugar del chat. Contra abusos: 16 mensajes por conversación y 20 conversaciones al día por
// conexión en cada tour.
//
//   asesores/<tour>.json                      { uid } quién paga (se escribe al publicar con el asesor prendido)
//   asesor/<tour>/<día>/<conversación>.json   { n, t } cuántos mensajes lleva
//   asesor-ip/<tour>/<día>/<huella>           cuántas conversaciones empezó esa conexión hoy
//
// Secreto del Worker: ANTHROPIC_KEY. En la compu (DEV sin llave) contesta un asesor de prueba sin llamar a nadie.

import { json, ID_TOUR } from "./comun.js";
import { perfil } from "./sesion.js";
import { planDe } from "./planes.js";
import { gastarCreditoIA } from "./voces.js";

export const ASESOR_MENSAJES = 16;
export const ASESOR_POR_CONEXION = 20;
const MODELO = "claude-haiku-5-5", RESPALDO = "claude-haiku-4-5";
const MAX_LOTES = 800; // lotes que se le cuentan uno por uno (de los demás, cuántos hay de cada estado)
const ESTADOS_DEF = [{ id: "disponible", nombre: "Disponible" }, { id: "apartado", nombre: "Apartado" }, { id: "vendido", nombre: "Vendido" }];
const CORS = { "access-control-allow-origin": "*" };
const responde = (d, s = 200) => json(d, s, CORS);
const corto = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n);
const deJson = async (env, k) => { const o = await env.R2.get(k); return o ? o.json().catch(() => null) : null; };
const aJson = (env, k, v) => env.R2.put(k, JSON.stringify(v), { httpMetadata: { contentType: "application/json" } });
const numero = (v) => { const n = parseFloat(String(v == null ? "" : v).replace(/[^\d.]/g, "")); return isFinite(n) ? n : 0; };
export const ARRANQUE_WA = /\[\[\s*WHATSAPP\s*:?\s*([^\]]*)\]\]/i;

// Los lotes del tour publicado (uno por manzana y número, como en la landing)
export function lotesDe(p) {
  const est = Array.isArray(p.lotesEstados) && p.lotesEstados.length ? p.lotesEstados : ESTADOS_DEF;
  const visto = new Set(), out = [];
  Object.values(p.capas || {}).forEach((l) => (Array.isArray(l) ? l : []).forEach((c) => {
    if (!c || !c.lote || c.visible === false) return;
    const L = c.lote, n = corto(L.numero, 20), mz = corto(L.manzana, 20);
    if (!n) return;
    const k = mz + "|" + n; if (visto.has(k)) return; visto.add(k);
    const e = est.find((x) => x && x.id === L.estado) || est[0];
    out.push({ num: n, mz, area: numero(L.area), precio: numero(L.precio), estado: e.id, eNombre: corto(e.nombre, 30) || e.id, unidad: corto(L.unidad, 20) });
  }));
  const nat = (a, b) => String(a).localeCompare(String(b), "es", { numeric: true });
  return out.sort((a, b) => nat(a.mz, b.mz) || nat(a.num, b.num));
}

// Lo que el asesor sabe del desarrollo: lo que escribió el dueño, la landing y los lotes
export function contexto(p) {
  const P = p.proyecto || {}, sk = p.skin || {}, a = sk.asesor || {}, L = P.landing && typeof P.landing === "object" ? P.landing : {};
  const moneda = /^[A-Z]{3}$/.test(P.moneda || "") ? P.moneda : "MXN";
  const dinero = (n) => { try { return new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda, maximumFractionDigits: 0 }).format(n) + " " + moneda; } catch (e) { return "$" + Math.round(n).toLocaleString("es-MX") + " " + moneda; } };
  const T = (P.terminos && typeof P.terminos === "object" ? P.terminos : {}), tLote = corto(T.lote, 20) || "Lote", tMz = corto(T.manzana, 20) || "Manzana";
  const lotes = lotesDe(p), cuenta = {};
  lotes.forEach((x) => { cuenta[x.eNombre] = (cuenta[x.eNombre] || 0) + 1; });
  const libres = lotes.filter((x) => x.estado === "disponible" && x.precio > 0).map((x) => x.precio);
  const linea = (x) => (x.unidad || tLote) + " " + x.num + (x.mz ? " · " + tMz + " " + x.mz : "") + " · " + x.eNombre + (x.area ? " · " + x.area.toLocaleString("es-MX") + " m²" : "") + (x.precio && x.estado !== "vendido" ? " · " + dinero(x.precio) : "");
  // Con muchos lotes se cuentan uno por uno los disponibles primero (los que se pueden comprar)
  const orden = lotes.filter((x) => x.estado === "disponible").concat(lotes.filter((x) => x.estado !== "disponible"));
  const partes = [];
  const info = String(a.info || "").trim().slice(0, 2500);
  if (info) partes.push("Lo que escribió el desarrollador para ti:\n" + info);
  if (P.descripcion) partes.push("Descripción: " + corto(P.descripcion, 600));
  const ub = L.ubicacion || {}, pr = L.proyecto || {}, po = L.portada || {}, pa = L.pagos || {};
  if (po.lugar || ub.titulo || ub.texto) partes.push("Ubicación: " + [po.lugar, ub.titulo, ub.texto].map((x) => corto(x, 400)).filter(Boolean).join(". "));
  if (pr.titulo || pr.texto) partes.push("Sobre el proyecto: " + [pr.titulo, pr.texto].map((x) => corto(x, 800)).filter(Boolean).join(". "));
  if (Array.isArray(pr.amenidades) && pr.amenidades.length) partes.push("Amenidades: " + pr.amenidades.map((x) => corto(typeof x === "object" ? x.t || x.nombre : x, 60)).filter(Boolean).slice(0, 30).join(", "));
  if (Array.isArray(pa.planes) && pa.planes.length && pa.mostrar !== false) partes.push("Planes de pago de la landing: " + pa.planes.slice(0, 6).map((x) => (x.meses ? x.meses + " mensualidades" : "contado") + (+x.ajuste ? " (" + (x.ajuste > 0 ? "+" : "") + x.ajuste + "% sobre el precio)" : "")).join(", ") + (pa.engMin ? ". Enganche desde " + pa.engMin + "%" : ""));
  if (lotes.length) {
    partes.push("Lotes: " + lotes.length + " en total (" + Object.entries(cuenta).map(([k, v]) => v + " " + k.toLowerCase()).join(", ") + ")." + (libres.length ? " Disponibles desde " + dinero(Math.min(...libres)) + "." : ""));
    partes.push("Lista (" + tLote.toLowerCase() + " · " + tMz.toLowerCase() + " · estado · superficie · precio):\n" + orden.slice(0, MAX_LOTES).map(linea).join("\n") + (orden.length > MAX_LOTES ? "\n(y " + (orden.length - MAX_LOTES) + " más que no se listan)" : ""));
  } else partes.push("Este tour no tiene lotes cargados.");
  return partes.join("\n\n");
}

export function sistema(p) {
  const P = p.proyecto || {}, a = (p.skin && p.skin.asesor) || {}, nombre = corto(a.nombre, 30), proy = corto(P.nombre, 80) || "el desarrollo";
  return "Eres " + (nombre ? nombre + ", el asesor" : "el asesor") + " de «" + proy + "». Atiendes a una persona que está viendo el recorrido virtual 360 del desarrollo en su celular o su compu.\n\n" +
    "Cómo contestas:\n" +
    "- En el idioma de la persona (casi siempre español), en 1 a 3 frases cortas, cálido y claro. Sin emojis, sin exagerar y sin frases de vendedor.\n" +
    "- Usa SOLO la información de abajo. Si algo no está ahí, dilo con honestidad y ofrece pasarle la pregunta a un asesor por WhatsApp. Nunca inventes precios, medidas, fechas, descuentos ni promociones.\n" +
    "- Un lote Vendido ya no se puede comprar. Uno Apartado podría liberarse: sugiere preguntar. Recomienda lotes Disponibles.\n" +
    "- No pidas datos personales. No hables de otros desarrollos ni de la competencia. No des consejos legales ni financieros.\n" +
    "- Si la persona quiere visitar, apartar, cotizar, negociar, recibir más información o hablar con alguien, invítala a escribir por WhatsApp y termina tu respuesta con [[WHATSAPP: lo que quiere, en una frase en primera persona de la persona, por ejemplo «Me interesa el lote 12 de la manzana 3 y quiero agendar una visita»]].\n\n" +
    "Información del desarrollo:\n" + contexto(p);
}

// La conversación que manda el tour: [{ r: "u" | "a", t }], la última del visitante. Se arma como la pide la API.
export function mensajesDe(lista) {
  const ms = (Array.isArray(lista) ? lista : []).slice(-ASESOR_MENSAJES * 2).map((m) => ({ role: m && m.r === "a" ? "assistant" : "user", content: corto(m && m.t, 600) })).filter((m) => m.content);
  while (ms.length && ms[0].role !== "user") ms.shift();
  const out = [];
  ms.forEach((m) => { if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += "\n" + m.content; else out.push(m); });
  return out.length && out[out.length - 1].role === "user" ? out : null;
}

// Asesor de prueba (en la compu, sin llave): contesta con los datos de verdad para que se puedan revisar
function dePrueba(p, ms) {
  const ultimo = ms[ms.length - 1].content.toLowerCase(), lotes = lotesDe(p), libres = lotes.filter((x) => x.estado === "disponible");
  if (/visit|apart|whats|habl|cotiz|asesor/.test(ultimo)) return "Con gusto. Escríbenos por WhatsApp y te ayudamos a agendarla. [[WHATSAPP: Quiero agendar una visita]]";
  const info = String(((p.skin || {}).asesor || {}).info || "").trim();
  if (/enganche|pago|mensual/.test(ultimo) && info) return "Esto es lo que te puedo decir: " + corto(info, 200);
  const x = libres[0];
  return "En " + corto((p.proyecto || {}).nombre, 80) + " hay " + libres.length + (libres.length === 1 ? " lote disponible" : " lotes disponibles") + "." + (x ? " Por ejemplo, el lote " + x.num + (x.mz ? " de la manzana " + x.mz : "") + (x.area ? ", de " + x.area + " m²" : "") + "." : "");
}

async function preguntar(env, p, ms) {
  const cuerpo = (modelo) => JSON.stringify({ model: modelo, max_tokens: 400, system: [{ type: "text", text: sistema(p), cache_control: { type: "ephemeral" } }], messages: ms });
  const pedir = (modelo) => fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": env.ANTHROPIC_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: cuerpo(modelo) }).catch(() => null);
  let r = await pedir(env.ASESOR_MODELO || MODELO);
  if (r && (r.status === 404 || r.status === 400) && (env.ASESOR_MODELO || MODELO) !== RESPALDO) { console.error("asesor: el modelo no respondió (" + r.status + "); sale con " + RESPALDO); r = await pedir(RESPALDO); }
  if (!r || !r.ok) { if (r) console.error("asesor: Claude respondió " + r.status + " " + (await r.text().catch(() => "")).slice(0, 300)); return null; }
  const d = await r.json().catch(() => null), t = d && Array.isArray(d.content) ? d.content.filter((x) => x && x.type === "text").map((x) => x.text).join("\n") : "";
  return t.trim() || null;
}

async function huella(request) {
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "local";
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("mz-asesor:" + ip));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// POST /a/<tour>  (público, desde el tour; text/plain para que no haya preflight)  { s: conversación, m: [{ r, t }] }
//   → { r: respuesta, wa: resumen para WhatsApp | "" }  ·  { sinCreditos: true }  ·  { fin: true }
export async function asesorTour(request, env, id) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: Object.assign({ "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" }, CORS) });
  if (!ID_TOUR.test(id || "")) return responde({ error: "Tour inválido" }, 404);
  const txt = await request.text().catch(() => "");
  if (!txt || txt.length > 20000) return responde({ error: "Mensaje inválido" }, 400);
  let c; try { c = JSON.parse(txt); } catch (e) { return responde({ error: "Mensaje inválido" }, 400); }
  if (!/^[a-z0-9]{8,40}$/.test((c && c.s) || "")) return responde({ error: "Conversación inválida" }, 400);
  const ms = mensajesDe(c.m);
  if (!ms) return responde({ error: "Escribe tu pregunta" }, 400);
  const p = await deJson(env, "publicado/" + id + "/proyecto.json");
  const conAsesor = p && p.proyecto && p.proyecto.asesorIA === true && p.skin && p.skin.asesor && p.skin.asesor.mostrar;
  const quien = conAsesor ? await deJson(env, "asesores/" + id + ".json") : null;
  const cuenta = quien && quien.uid ? await perfil(env, quien.uid) : null;
  if (!cuenta || cuenta.bloqueado) return responde({ error: "Este tour no tiene asesor" }, 404);
  cuenta.uid = cuenta.uid || quien.uid;
  const plan = planDe(cuenta);
  if (plan.marca) return responde({ error: "Este tour no tiene asesor" }, 404);
  const dia = new Date().toISOString().slice(0, 10), kc = "asesor/" + id + "/" + dia + "/" + c.s + ".json";
  let conv = await deJson(env, kc);
  if (!conv) {
    // Conversación nueva: tope por conexión y 1 crédito de IA del dueño del tour
    const kh = "asesor-ip/" + id + "/" + dia + "/" + (await huella(request)), o = await env.R2.get(kh), van = o ? +(await o.text()) || 0 : 0;
    if (van >= ASESOR_POR_CONEXION) return responde({ fin: true, r: "Por hoy ya no puedo contestar más desde aquí. Escríbenos por WhatsApp y con gusto te atendemos." });
    if (!(await gastarCreditoIA(env, cuenta.uid, plan, !!cuenta.admin))) return responde({ sinCreditos: true });
    await env.R2.put(kh, String(van + 1));
    conv = { n: 0, t: new Date().toISOString() };
  }
  if (conv.n >= ASESOR_MENSAJES) return responde({ fin: true, r: "Para seguir platicando, escríbenos por WhatsApp y te atiende una persona.", wa: "Vengo del asesor del tour y quiero más información" });
  let r = !env.ANTHROPIC_KEY && env.DEV ? dePrueba(p, ms) : env.ANTHROPIC_KEY ? await preguntar(env, p, ms) : null;
  if (!r) return responde({ error: "El asesor no pudo contestar. Intenta de nuevo en un momento." }, 502);
  const m = ARRANQUE_WA.exec(r), wa = m ? corto(m[1], 300) : "";
  r = corto(r.replace(ARRANQUE_WA, ""), 1200);
  conv.n += 1; await aJson(env, kc, conv);
  return responde({ r, wa });
}
