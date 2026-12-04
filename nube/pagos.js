// Mozari · cobros: Mercado Pago (México, en pesos) y PayPal (resto del mundo, en dólares).
// Licencias de pago único y paquetes de espacio; el cliente elige cómo pagar.
//
// 1. El estudio pide /api/pagos/checkout {plan, periodo} → se crea una orden en R2 (pagos/<ref>.json)
//    y una "preferencia" en Mercado Pago → el cliente paga en Mercado Pago (tarjeta, OXXO, saldo).
// 2. Mercado Pago avisa a /webhooks/mercadopago y además regresa al cliente a /?pago=ok.
//    En los dos casos NO se confía en lo que llega: se consulta el pago directo a Mercado Pago
//    con nuestra llave y solo si está aprobado, en pesos y por el monto exacto, se activa el plan.
// 3. Activar es idempotente: el mismo pago nunca suma tiempo dos veces.
//
// Secretos del Worker: MP_ACCESS_TOKEN (Mercado Pago) y PAYPAL_CLIENT_ID + PAYPAL_SECRET (PayPal, app "Live").
// PayPal: se crea una orden con el monto en USD, el cliente la aprueba en PayPal y al regresar el servidor
// la CAPTURA (ahí se cobra); solo si quedó COMPLETED, en USD y por el monto exacto, se activa la licencia.
// Si el cliente no regresa, la orden no se captura y no se le cobra nada.
// Stripe (pedido de Amar, 11 nov 2026): tarjeta (y OXXO en México) por Stripe Checkout, en pesos o en dólares.
// Se crea una sesión con el monto exacto; al regresar (y en /webhooks/stripe) el servidor CONSULTA la sesión
// a Stripe con nuestra llave y solo si está pagada, por el monto, la moneda y la orden correctos, se activa.
// Secretos: STRIPE_SECRET_KEY (obligatorio) y STRIPE_WEBHOOK_SECRET (firma del aviso; sin él igual se consulta).
// Sin secretos y con DEV=1 (solo en la computadora) los pagos se simulan.

import { json, error } from "./comun.js";
import { perfil } from "./sesion.js";
import { PLANES, COBROS, COBROS_USD, PERIODOS, sumarMeses, montoLicencia, ESPACIO_PAQUETE, CREDITOS_PAQUETE, PROMO, promoActiva } from "./planes.js";
// Lo que dice el cobro de cada producto (en Mercado Pago, PayPal y Stripe)
const nombreProducto = (plan) => plan === "espacio" ? "Mozari +10 GB de espacio" : plan === "equipo" ? "Mozari · 1 persona más en tu equipo" : plan === "creditos" ? "Mozari " + CREDITOS_PAQUETE + " créditos de IA" : "Mozari " + PLANES[plan].nombre + " · licencia de pago único";
import { contador, enviar, correoCompra } from "./correos.js";
import { EmailMessage } from "cloudflare:email";

// ---------- Aviso al dueño de cada venta ----------
// Amar (3 dic 2026): «revisa por qué no me llegan notificaciones de cuando alguien paga el software» (Daniel Aguirre compró
// Desarrollos por Stripe y no se enteró). Mozari solo le mandaba al cliente su correo de compra; Mercado Pago y PayPal le
// avisan por su lado, pero Stripe solo le avisaba de las transferencias. Ahora cada venta (Stripe, PayPal o Mercado Pago)
// le llega a su correo (ADMIN) por el mismo enlace que los reportes de error, con quién, qué, cuánto y por dónde. Una vez
// por orden (se manda al activarla). Los cupones de regalo (sin cobro) no avisan. Si el correo falla, la licencia queda igual.
const NOMBRE_VENTA = { pro: "Pro", desarrollos: "Desarrollos", espacio: "Espacio extra", creditos: "Créditos de IA", equipo: "Persona extra en el equipo" };
const METODO_VENTA = { mercadopago: "Mercado Pago", paypal: "PayPal", stripe: "Stripe (tarjeta)" };
const b64utf8 = (t) => btoa(String.fromCharCode(...new TextEncoder().encode(t)));
function correoVenta(env, orden, p) {
  const dom = env.DOMINIO || "mozari.app", moneda = orden.moneda || "MXN", plata = "$" + (+orden.monto).toLocaleString("es-MX") + " " + moneda;
  const que = NOMBRE_VENTA[orden.plan] || String(orden.plan || ""), paquete = orden.plan === "espacio" || orden.plan === "creditos" || orden.plan === "equipo";
  const cuanto = paquete ? ((orden.cantidad || 1) > 1 ? " ×" + orden.cantidad : "") : orden.periodo === "unico" ? " (licencia para siempre)" : PERIODOS[orden.periodo] ? " (" + PERIODOS[orden.periodo].nombre + ")" : "";
  const nombre = String(p.nombre || "").trim(), correo = p.email || orden.email || "";
  const asunto = "Mozari · Nueva venta: " + que + " · " + plata + " · " + (nombre || correo);
  const texto = "Nueva venta en Mozari\n\nQuién: " + (nombre ? nombre + " <" + correo + ">" : correo) + "\nQué: " + que + cuanto + "\nCuánto: " + plata +
    "\nPor dónde: " + (METODO_VENTA[orden.metodo] || "Mercado Pago") + (orden.cupon ? "\nCupón: " + orden.cupon : "") + "\nOrden: " + orden.ref +
    "\n\n" + (paquete ? "Ya lo tiene en su cuenta." : "Ya tiene su licencia activa.") + " Contesta este correo para escribirle.\nTodos los pagos: Panel de dueño → Pagos, https://" + dom + "/";
  return { asunto, texto, correo, dom };
}
async function avisarVenta(env, orden, p) {
  if (orden.metodo === "cupon" || !(+orden.monto > 0)) return false;
  const c = correoVenta(env, orden, p);
  if (env.DEV === "1") console.log("[aviso-venta] Para: " + (env.ADMIN || "") + " | " + c.asunto + " | " + orden.ref);
  if (!env.CORREO || !env.ADMIN) return false;
  try {
    const de = "reportes@" + c.dom;
    const raw = ["From: Mozari <" + de + ">", "To: " + env.ADMIN, ...(/^[^\s@<>]+@[^\s@<>]+$/.test(c.correo) ? ["Reply-To: " + c.correo] : []), "Subject: =?UTF-8?B?" + b64utf8(c.asunto) + "?=",
      "Message-ID: <venta-" + orden.ref + "@" + c.dom + ">", "Date: " + new Date().toUTCString(), "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64utf8(c.texto).replace(/.{76}/g, "$&\r\n")].join("\r\n");
    await env.CORREO.send(new EmailMessage(de, env.ADMIN, raw));
    return true;
  } catch (e) { return false; /* sin aviso, pero la venta y la licencia quedan */ }
}

const MP = "https://api.mercadopago.com";
const ordenClave = (ref) => "pagos/" + ref + ".json";
const REF = /^mz-[a-z0-9]{6,40}$/;
const simulado = (env) => !env.MP_ACCESS_TOKEN && env.DEV === "1";
const ppSimulado = (env) => !(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET) && env.DEV === "1";
const stSimulado = (env) => !env.STRIPE_SECRET_KEY && env.DEV === "1";
const ST = "https://api.stripe.com/v1";
// Stripe recibe formularios: { a: { b: 1 } } → a[b]=1
function formulario(o, pre, out = []) {
  for (const [k, v] of Object.entries(o)) {
    const n = pre ? pre + "[" + k + "]" : k;
    if (v === undefined || v === null) continue;
    if (typeof v === "object") formulario(v, n, out); else out.push(encodeURIComponent(n) + "=" + encodeURIComponent(String(v)));
  }
  return out.join("&");
}
async function stripe(env, ruta, datos, idem) {
  const h = { authorization: "Bearer " + env.STRIPE_SECRET_KEY };
  if (datos) { h["content-type"] = "application/x-www-form-urlencoded"; if (idem) h["idempotency-key"] = idem; }
  const r = await fetch(ST + ruta, { method: datos ? "POST" : "GET", headers: h, body: datos ? formulario(datos) : undefined });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, d };
}
// Consulta la sesión de Stripe de una orden y, si ya está pagada por lo correcto, activa la licencia
async function revisarStripe(env, orden) {
  if (orden.aplicado || !/^cs_[A-Za-z0-9_]{8,200}$/.test(orden.stripe || "")) return orden;
  const r = await stripe(env, "/checkout/sessions/" + orden.stripe);
  const ses = r.d || {};
  if (!r.ok) return orden;
  if (ses.payment_status === "paid") {
    const ok = ses.client_reference_id === orden.ref && String(ses.currency || "").toUpperCase() === orden.moneda && Math.abs(+ses.amount_total - Math.round(orden.monto * 100)) < 1;
    if (!ok) { orden.estado = "revisar"; orden.nota = "Monto, moneda u orden no coinciden"; await guardar(env, ordenClave(orden.ref), orden); return orden; }
    return activar(env, orden, ses.payment_intent || ses.id);
  }
  if (ses.status === "complete" && ses.payment_status === "unpaid") { orden.estado = "pendiente"; await guardar(env, ordenClave(orden.ref), orden); } // OXXO: se acredita después
  return orden;
}
const PP = (env) => (env.PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com");
let ppToken = null;
async function paypal(env, ruta, opciones = {}) {
  if (!ppToken || ppToken.vence < Date.now()) {
    const t = await fetch(PP(env) + "/v1/oauth2/token", { method: "POST", headers: { authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_SECRET), "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
    if (!t.ok) throw new Error("PayPal no aceptó las llaves (" + t.status + ")");
    const d = await t.json();
    ppToken = { valor: d.access_token, vence: Date.now() + (d.expires_in - 120) * 1000 };
  }
  const r = await fetch(PP(env) + ruta, Object.assign({}, opciones, { headers: Object.assign({ authorization: "Bearer " + ppToken.valor, "content-type": "application/json" }, opciones.headers || {}) }));
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, d };
}
// Captura (cobra) una orden de PayPal aprobada y, si quedó pagada por lo correcto, activa la licencia
async function capturarPayPal(env, orden) {
  if (orden.aplicado) return orden;
  if (!/^[A-Z0-9]{8,40}$/.test(orden.paypal || "")) return orden;
  let r = await paypal(env, "/v2/checkout/orders/" + orden.paypal + "/capture", { method: "POST", headers: { "paypal-request-id": orden.ref + "-cap" } });
  // PayPal no aceptó la tarjeta o la cuenta con que pagó (INSTRUMENT_DECLINED): la misma orden se puede pagar con otra.
  // Antes se quedaba en «creado» sin decir nada; ahora se anota y el cliente regresa a PayPal a elegir otra forma de pago.
  const problema = !r.ok && r.d && Array.isArray(r.d.details) && r.d.details[0] && r.d.details[0].issue;
  if (problema) { orden.motivo = String(problema).slice(0, 60); await guardar(env, ordenClave(orden.ref), orden); }
  if (!r.ok) r = await paypal(env, "/v2/checkout/orders/" + orden.paypal); // ya capturada antes, o aún sin aprobar
  if (problema === "INSTRUMENT_DECLINED" || problema === "PAYER_ACTION_REQUIRED") {
    const link = (r.d && r.d.links || []).find((l) => l.rel === "payer-action" || l.rel === "approve");
    if (link) return Object.assign({}, orden, { reintentar: link.href });
  }
  return cerrarPayPal(env, orden, r.d);
}
// Con la orden de PayPal ya consultada: si quedó cobrada por lo correcto, activa la licencia. Aquí no se cobra nada.
async function cerrarPayPal(env, orden, datos) {
  if (orden.aplicado) return orden;
  const o = datos || {}, pu = (o.purchase_units || [])[0] || {}, cap = ((pu.payments || {}).captures || [])[0];
  if (o.status === "COMPLETED" && cap && cap.status === "COMPLETED") {
    const ok = (pu.custom_id || pu.reference_id) === orden.ref && cap.amount && cap.amount.currency_code === "USD" && Math.abs(+cap.amount.value - orden.monto) < 0.01;
    if (!ok) { orden.estado = "revisar"; orden.nota = "Monto, moneda u orden no coinciden"; await guardar(env, ordenClave(orden.ref), orden); return orden; }
    return activar(env, orden, cap.id);
  }
  if (cap && cap.status === "PENDING") { orden.estado = "pendiente"; await guardar(env, ordenClave(orden.ref), orden); }
  return orden;
}

async function leer(env, clave) { const o = await env.R2.get(clave); return o ? o.json() : null; }
const guardar = (env, clave, datos) => env.R2.put(clave, JSON.stringify(datos), { httpMetadata: { contentType: "application/json" } });

async function mp(env, ruta, opciones = {}) {
  const r = await fetch(MP + ruta, Object.assign({}, opciones, {
    headers: Object.assign({ authorization: "Bearer " + env.MP_ACCESS_TOKEN, "content-type": "application/json" }, opciones.headers || {}),
  }));
  if (!r.ok) throw new Error("Mercado Pago " + r.status);
  return r.json();
}

// Suma el periodo pagado a la cuenta. Si ya tenía ese mismo plan vigente, se suma al final.
async function activar(env, orden, pagoId) {
  if (orden.aplicado) return orden;
  const p = await perfil(env, orden.uid);
  if (!p) return orden;
  const ahora = new Date();
  if (orden.plan === "espacio") p.extraBytes = (+p.extraBytes || 0) + ESPACIO_PAQUETE * (orden.cantidad || 1);
  else if (orden.plan === "creditos") p.creditosIA = (Math.floor(+p.creditosIA || 0)) + CREDITOS_PAQUETE * (orden.cantidad || 1); // créditos de IA: no vencen
  else if (orden.plan === "equipo") p.equipoExtra = (Math.floor(+p.equipoExtra || 0)) + (orden.cantidad || 1); // un lugar más en el equipo de todos sus tours
  else if (orden.periodo === "unico") { p.plan = orden.plan; delete p.vence; delete p.cortesia; delete p.planAntes; } // licencia para siempre
  else {
    const vigente = p.plan === orden.plan && p.vence && new Date(p.vence) > ahora;
    const desde = vigente ? new Date(p.vence) : ahora;
    // Si ya tenía otra licencia para siempre (por ejemplo Pro), se le guarda: al vencer esta, regresa a ella
    if (!p.vence && p.plan && p.plan !== "gratis" && p.plan !== orden.plan) p.planAntes = p.plan;
    p.plan = orden.plan; delete p.cortesia;
    p.vence = sumarMeses(desde, PERIODOS[orden.periodo].meses).toISOString();
  }
  p.ultimoPago = { ref: orden.ref, fecha: ahora.toISOString(), monto: orden.monto };
  // Historial para el panel de dueño: cuánto pagó y por dónde
  p.pagos = (Array.isArray(p.pagos) ? p.pagos : []).concat([{ ref: orden.ref, fecha: ahora.toISOString(), monto: orden.monto, moneda: orden.moneda || "MXN", metodo: orden.metodo || "mercadopago", plan: orden.plan, cupon: orden.cupon || undefined, nota: orden.nota || undefined }]).slice(-50);
  await guardar(env, "cuentas/" + p.uid + "/perfil.json", p);
  Object.assign(orden, { estado: "aprobado", aplicado: ahora.toISOString(), pago: String(pagoId), vence: p.vence || null });
  await guardar(env, ordenClave(orden.ref), orden);
  // Correo de «gracias por tu compra» (una vez por orden; si falla, el pago queda igual)
  if (!orden.correo && p.email && env.ENVIOS) {
    try {
      const cuenta = await contador(env), c = correoCompra({ nombre: p.nombre, base: "https://" + (env.DOMINIO || "mozari.app"), plan: orden.plan });
      const r = await enviar(env, cuenta, { para: p.email, asunto: c.asunto, html: c.html, texto: c.texto });
      await cuenta.guardar();
      if (r === "ok") { orden.correo = new Date().toISOString(); await guardar(env, ordenClave(orden.ref), orden); }
    } catch (e) { /* sin correo, pero con su licencia */ }
  }
  // Aviso al dueño: le llegó una venta
  if (!orden.avisoDueno && (await avisarVenta(env, orden, p))) { orden.avisoDueno = new Date().toISOString(); await guardar(env, ordenClave(orden.ref), orden); }
  // Cupón usado: cuenta un uso y la cuenta ya no lo puede volver a usar
  if (orden.cupon) {
    const cupon = await leer(env, cuponClave(orden.cupon));
    if (cupon && !(cupon.usadoPor || []).includes(orden.uid)) {
      cupon.usos = (cupon.usos || 0) + 1; cupon.usadoPor = (cupon.usadoPor || []).concat(orden.uid);
      await guardar(env, cuponClave(orden.cupon), cupon);
    }
  }
  return orden;
}

// Consulta un pago en Mercado Pago y, si es bueno, activa su orden
async function revisarPago(env, pagoId) {
  if (!/^\d{1,20}$/.test(String(pagoId || ""))) return null;
  const pago = await mp(env, "/v1/payments/" + pagoId);
  const ref = pago.external_reference;
  if (!REF.test(ref || "")) return null;
  const orden = await leer(env, ordenClave(ref));
  if (!orden) return null;
  if (pago.status === "approved") {
    if (pago.currency_id !== "MXN" || Math.abs(+pago.transaction_amount - orden.monto) > 0.01) {
      orden.estado = "revisar"; orden.nota = "Monto o moneda no coinciden"; orden.pago = String(pagoId);
      await guardar(env, ordenClave(ref), orden);
      return orden;
    }
    return activar(env, orden, pagoId);
  }
  if (!orden.aplicado) {
    orden.estado = pago.status === "pending" || pago.status === "in_process" ? "pendiente" : "rechazado";
    orden.pago = String(pagoId);
    if (pago.status_detail) orden.motivo = String(pago.status_detail).slice(0, 60); // p. ej. cc_rejected_high_risk
    if (pago.payment_method_id) orden.medio = String(pago.payment_method_id).slice(0, 30);
    await guardar(env, ordenClave(ref), orden);
  }
  return orden;
}

// ---------- Cupones ----------
// cupones/<CODIGO>.json: { codigo, pct, planes, max, usos, usadoPor, vence, activo }. Una vez por cuenta.
export const CODIGO = /^[A-Z0-9-]{3,24}$/;
export const cuponClave = (c) => "cupones/" + c + ".json";
export async function leerCupon(env, codigo) { const c = String(codigo || "").trim().toUpperCase(); return CODIGO.test(c) ? leer(env, cuponClave(c)) : null; }
// ¿Sirve este cupón para esta cuenta y este plan? Devuelve el motivo si no.
function motivoCupon(cupon, plan, uid) {
  if (!cupon || !cupon.activo) return "Ese cupón no existe o ya no está activo";
  if (cupon.vence && new Date(cupon.vence) < new Date()) return "Ese cupón ya venció";
  if (cupon.max && (cupon.usos || 0) >= cupon.max) return cupon.max === 1 ? "Este link ya se usó. Pídele uno nuevo a quien te lo mandó" : "Ese cupón ya se usó todas las veces";
  if ((cupon.usadoPor || []).includes(uid)) return "Ya usaste ese cupón";
  if (plan && !(cupon.planes || []).includes(plan)) return "Ese cupón no aplica a este plan";
  return "";
}
const conDescuento = (monto, pct, moneda) => Math.max(1, Math.round(monto * (1 - pct / 100)));
// Un cupón de descuento no se suma a una promoción con fecha (PROMO): se cobra lo que salga más barato
const precioConCupon = (cuenta, plan, moneda, pct) => { const lista = montoLicencia(cuenta, plan, moneda, true), hoy = montoLicencia(cuenta, plan, moneda); return lista ? Math.min(conDescuento(lista, pct, moneda), hoy) : lista; };

// ---------- Panel de dueño → Pagos (pedido de Amar, 29 nov 2026) ----------
// «Que juntes todos los pagos y que me puedas ayudar a identificar, independientemente si es domingo o no es domingo, si
// sí o no cayó. Ya sea con nuestro panel.» Cada orden se le pregunta en vivo a quien la cobró (Stripe, PayPal o Mercado
// Pago) y la respuesta se guarda en la orden («cobro»). Aquí NUNCA se cobra: solo se consulta y, si el cobro ya existe y
// la licencia no se había activado, se activa con las mismas revisiones de siempre (monto, moneda y orden).
const fechaSeg = (seg) => (seg ? new Date(seg * 1000).toISOString() : "");
const filaPago = (o) => ({ ref: o.ref, creado: o.creado || "", aplicado: o.aplicado || "", estado: o.estado || "creado", motivo: o.motivo || "", medio: o.medio || "", nota: o.nota || "",
  email: o.email || "", plan: o.plan, monto: o.monto, moneda: o.moneda || "MXN", metodo: o.metodo || "mercadopago", cupon: o.cupon || "", cobro: o.cobro || null });
async function consultarCobro(env, orden) {
  // estado: cobrado · pendiente · no · devuelto · disputa · desconocido. «detalle» es el porqué, en clave corta.
  const c = { cuando: new Date().toISOString(), estado: "desconocido", detalle: "" };
  const prueba = (hay) => { if (hay) return false; if (env.DEV === "1") { c.estado = orden.aplicado ? "cobrado" : "no"; c.detalle = orden.aplicado ? "simulado" : "sin-terminar"; } else c.detalle = "sin-llave"; return true; };
  try {
    if (orden.metodo === "stripe") {
      if (prueba(!!env.STRIPE_SECRET_KEY)) return { c };
      if (!/^cs_[A-Za-z0-9_]{8,200}$/.test(orden.stripe || "")) { c.estado = "no"; c.detalle = "sin-terminar"; return { c }; }
      // Con el detalle del cobro (comisión y cuándo queda disponible); si la llave no alcanza para verlo, al menos si se pagó
      let r = await stripe(env, "/checkout/sessions/" + orden.stripe + "?expand%5B%5D=payment_intent.latest_charge.balance_transaction");
      if (!r.ok) r = await stripe(env, "/checkout/sessions/" + orden.stripe);
      if (!r.ok) { c.detalle = "sin-respuesta-" + r.status; return { c }; }
      const s = r.d || {}, obj = (x) => (x && typeof x === "object" ? x : null), pi = obj(s.payment_intent), ch = pi && obj(pi.latest_charge), bt = ch && obj(ch.balance_transaction);
      if (s.payment_status === "paid") {
        c.estado = ch && ch.disputed ? "disputa" : ch && +ch.amount_refunded > 0 ? "devuelto" : "cobrado";
        if (ch && +ch.amount_refunded > 0) c.devuelto = ch.amount_refunded / 100;
        if (bt) { c.neto = bt.net / 100; c.comision = bt.fee / 100; c.monedaNeto = String(bt.currency || "").toUpperCase(); c.banco = fechaSeg(bt.available_on); }
      } else if (s.status === "complete") { c.estado = "pendiente"; c.detalle = "oxxo"; } // OXXO o transferencia: se acredita cuando lo paga
      else { c.estado = "no"; const e = pi && pi.last_payment_error; c.detalle = e ? "rechazada" + (e.decline_code || e.code ? ":" + String(e.decline_code || e.code).slice(0, 40) : "") : s.status === "expired" ? "vencio" : "sin-terminar"; }
      return { c, activar: c.estado === "cobrado" ? () => revisarStripe(env, orden) : null };
    }
    if (orden.metodo === "paypal") {
      if (prueba(!!(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET))) return { c };
      if (!/^[A-Z0-9]{8,40}$/.test(orden.paypal || "")) { c.estado = "no"; c.detalle = "sin-terminar"; return { c }; }
      const r = await paypal(env, "/v2/checkout/orders/" + orden.paypal);
      if (!r.ok) { if (r.status === 404) { c.estado = "no"; c.detalle = "vencio"; } else c.detalle = "sin-respuesta-" + r.status; return { c }; }
      const o = r.d || {}, pu = (o.purchase_units || [])[0] || {}, pg = pu.payments || {}, cap = (pg.captures || [])[0];
      if (cap) {
        const dev = (pg.refunds || []).reduce((t, x) => t + (+((x.amount || {}).value) || 0), 0), sb = cap.seller_receivable_breakdown || {};
        c.estado = cap.status === "COMPLETED" ? (dev > 0 ? "devuelto" : "cobrado") : cap.status === "PENDING" ? "pendiente" : cap.status === "REFUNDED" || cap.status === "PARTIALLY_REFUNDED" ? "devuelto" : "no";
        if (dev > 0) c.devuelto = dev;
        if (cap.status === "PENDING") c.detalle = "paypal-revisa" + (cap.status_details && cap.status_details.reason ? ":" + String(cap.status_details.reason).slice(0, 40) : "");
        if (c.estado === "no") c.detalle = "rechazada";
        if (sb.net_amount) { c.neto = +sb.net_amount.value; c.comision = +((sb.paypal_fee || {}).value) || 0; c.monedaNeto = sb.net_amount.currency_code; }
      } else { c.estado = "no"; c.detalle = o.status === "APPROVED" ? "aprobo-sin-cobro" : "sin-terminar"; if (orden.motivo) c.detalle += ":" + orden.motivo; }
      return { c, activar: c.estado === "cobrado" ? () => cerrarPayPal(env, orden, o) : null };
    }
    if (orden.metodo === "mercadopago" || !orden.metodo) {
      if (prueba(!!env.MP_ACCESS_TOKEN)) return { c };
      let pago = /^\d{1,20}$/.test(String(orden.pago || "")) ? await mp(env, "/v1/payments/" + orden.pago).catch(() => null) : null;
      if (!pago) { const b = await mp(env, "/v1/payments/search?external_reference=" + encodeURIComponent(orden.ref) + "&sort=date_created&criteria=desc&limit=10").catch(() => null), l = (b && b.results) || []; pago = l.find((x) => x.status === "approved") || l[0] || null; }
      if (!pago) { c.estado = "no"; c.detalle = "sin-terminar"; return { c }; }
      const st = pago.status, td = pago.transaction_details || {};
      c.estado = st === "approved" ? "cobrado" : st === "refunded" ? "devuelto" : st === "charged_back" ? "disputa" : st === "pending" || st === "in_process" || st === "authorized" ? "pendiente" : "no";
      if (+pago.transaction_amount_refunded > 0) { c.devuelto = +pago.transaction_amount_refunded; if (c.estado === "cobrado") c.estado = "devuelto"; }
      if (c.estado === "no") c.detalle = "rechazada" + (pago.status_detail ? ":" + String(pago.status_detail).slice(0, 40) : "");
      if (c.estado === "pendiente") c.detalle = "espera:" + String(pago.payment_type_id || pago.status_detail || "").slice(0, 30);
      if (st === "approved") { if (+td.net_received_amount) { c.neto = +td.net_received_amount; c.comision = Math.max(0, +pago.transaction_amount - c.neto); c.monedaNeto = pago.currency_id || "MXN"; } if (pago.money_release_date) c.banco = new Date(pago.money_release_date).toISOString(); }
      const id = pago.id;
      return { c, activar: c.estado === "cobrado" ? () => revisarPago(env, id) : null };
    }
  } catch (e) { c.detalle = "error:" + String((e && e.message) || e).slice(0, 60); }
  return { c };
}
async function apiPagosAdmin(request, env, partes, url) {
  const m = request.method;
  if (partes.length === 3 && m === "GET") {
    const dias = Math.max(1, Math.min(120, +url.searchParams.get("dias") || 30)), desde = Date.now() - dias * 864e5;
    let cursor, objs = [];
    do { const l = await env.R2.list({ prefix: "pagos/", limit: 1000, cursor }); objs = objs.concat(l.objects); cursor = l.truncated ? l.cursor : null; } while (cursor && objs.length < 6000);
    // «uploaded» es la última vez que se escribió la orden (al crearla o al cambiar): sirve para no leerlas todas
    const rec = objs.filter((o) => +new Date(o.uploaded) >= desde).sort((a, b) => +new Date(b.uploaded) - +new Date(a.uploaded)).slice(0, 500), ords = [];
    for (let i = 0; i < rec.length; i += 25) ords.push(...(await Promise.all(rec.slice(i, i + 25).map((o) => leer(env, o.key).catch(() => null)))));
    const lista = ords.filter((o) => o && REF.test(o.ref || "") && +o.monto > 0 && o.metodo !== "cupon" && +new Date(o.creado || 0) >= desde).map(filaPago).sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    return json({ dias, pagos: lista, hayMas: rec.length === 500, llaves: { stripe: !!env.STRIPE_SECRET_KEY, paypal: !!(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET), mercadopago: !!env.MP_ACCESS_TOKEN } });
  }
  if (partes.length === 4 && m === "POST" && REF.test(partes[3] || "")) {
    let orden = await leer(env, ordenClave(partes[3]));
    if (!orden) return error(404, "No existe esa orden");
    const r = await consultarCobro(env, orden);
    // Cobrado y sin licencia (se cerró la página antes de regresar a Mozari y el aviso no llegó): se activa ahora
    let activada = false;
    if (r.activar && !orden.aplicado) { const o2 = await r.activar().catch(() => null); if (o2 && o2.ref === orden.ref) { orden = o2; activada = !!o2.aplicado; } else orden = (await leer(env, ordenClave(partes[3]))) || orden; }
    // Se vuelve a leer justo antes de guardar: si en ese instante llegó el aviso del cobro, no se pisa
    orden = (await leer(env, ordenClave(partes[3]))) || orden;
    orden.cobro = r.c;
    await guardar(env, ordenClave(orden.ref), orden);
    return json({ pago: filaPago(orden), activada });
  }
  return error(404, "Ruta desconocida");
}

const resumen = (o) => ({ ref: o.ref, plan: o.plan, periodo: o.periodo, monto: o.monto, estado: o.estado, vence: o.vence || null, reintentar: o.reintentar || undefined, motivo: o.motivo || undefined });

// /api/pagos/... (con sesión)
export async function apiPagos(request, env, partes, yo) {
  const m = request.method, url = new URL(request.url);
  if (partes[2] === "admin") return yo.admin ? apiPagosAdmin(request, env, partes, url) : error(403, "Solo el dueño");
  if (partes[2] === "precios" && m === "GET") {
    const pais = (request.cf && request.cf.country) || "";
    const precios = (mon) => ({ pro: montoLicencia(yo, "pro", mon), desarrollos: montoLicencia(yo, "desarrollos", mon), espacio: montoLicencia(yo, "espacio", mon), creditos: montoLicencia(yo, "creditos", mon), equipo: montoLicencia(yo, "equipo", mon) });
    const metodos = { mercadopago: !!env.MP_ACCESS_TOKEN || simulado(env), paypal: !!(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET) || ppSimulado(env), stripe: !!env.STRIPE_SECRET_KEY || stSimulado(env) };
    // En México se sugiere «Tarjeta» (Stripe): en nov 2026 Mercado Pago rechazaba por antifraude muchas tarjetas de débito
    // que Stripe sí acepta. Mercado Pago sigue a un clic para OXXO, transferencia o saldo de Mercado Pago.
    const lista = (mon) => ({ pro: montoLicencia(yo, "pro", mon, true), desarrollos: montoLicencia(yo, "desarrollos", mon, true), espacio: montoLicencia(yo, "espacio", mon, true) });
    const promo = promoActiva() ? { pct: PROMO.pct, planes: PROMO.planes, hasta: PROMO.hasta, texto: PROMO.texto, mxn: lista("MXN"), usd: lista("USD") } : null;
    return json({ pais, sugerido: pais && pais !== "MX" ? "paypal" : metodos.stripe ? "stripe" : "mercadopago", mxn: precios("MXN"), usd: precios("USD"), promo, metodos });
  }

  // Revisa un cupón y devuelve los precios con descuento para esta cuenta
  if (partes[2] === "cupon" && m === "GET") {
    const cupon = await leerCupon(env, url.searchParams.get("codigo"));
    const motivo = motivoCupon(cupon, "", yo.uid);
    if (motivo) return error(400, motivo);
    const precios = (mon) => Object.fromEntries(["pro", "desarrollos", "espacio"].map((p) => { const b = montoLicencia(yo, p, mon); return [p, b && cupon.planes.includes(p) ? precioConCupon(yo, p, mon, cupon.pct) : null]; }));
    return json({ codigo: cupon.codigo, pct: cupon.pct, planes: cupon.planes, mxn: precios("MXN"), usd: precios("USD") });
  }

  // Link de cortesía (cupón al 100%): se activa sin pasar por el pago
  if (partes[2] === "canjear" && m === "POST") {
    const c = await request.json().catch(() => ({}));
    if (yo.admin) return error(400, "Tu cuenta ya tiene todo incluido");
    const cupon = await leerCupon(env, c.cupon);
    const plan = cupon && (cupon.planes || []).find((p) => p === c.plan) ? c.plan : cupon && cupon.planes[0];
    const motivo = motivoCupon(cupon, plan, yo.uid);
    if (motivo) return error(400, motivo);
    if (cupon.pct < 100) return error(400, "Este cupón es de descuento: se aplica al pagar");
    if (!montoLicencia(yo, plan, "MXN")) return error(400, "Ya tienes esa licencia");
    const ref = "mz-" + Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    // El regalo puede ser para siempre o por un año (los alumnos de un curso); su nota dice de quién es («Alumnos nov 2026»)
    const orden = { ref, uid: yo.uid, email: yo.email, plan, periodo: cupon.meses === 12 ? "anio" : "unico", monto: 0, moneda: "MXN", metodo: "cupon", cupon: cupon.codigo, nota: String(cupon.nota || "").slice(0, 60), descuento: 100, estado: "creado", creado: new Date().toISOString() };
    await guardar(env, ordenClave(ref), orden);
    return json(resumen(await activar(env, orden, "cupon")));
  }

  if (partes[2] === "checkout" && m === "POST") {
    const c = await request.json().catch(() => ({}));
    if (!COBROS[c.plan]) return error(400, "Plan inválido");
    c.periodo = "unico";
    if (yo.admin) return error(400, "Tu cuenta ya tiene todo incluido");
    if (c.plan === "creditos" && !montoLicencia(yo, "creditos", "MXN")) return error(400, "Los créditos de IA son para las licencias Pro y Desarrollos");
    if (c.plan === "creditos") c.cupon = ""; // los cupones son de licencias y espacio
    if (c.plan === "equipo" && !montoLicencia(yo, "equipo", "MXN")) return error(400, "Las personas extra del equipo son para la licencia Desarrollos");
    if (c.plan === "equipo") c.cupon = "";
    const conPayPal = c.metodo === "paypal", conStripe = c.metodo === "stripe", moneda = conPayPal || (conStripe && c.moneda === "USD") ? "USD" : "MXN";
    const lista = montoLicencia(yo, c.plan, moneda);
    if (!lista) return error(400, "Ya tienes esa licencia");
    let cupon = null, montoHoy = lista;
    if (c.cupon) {
      cupon = await leerCupon(env, c.cupon);
      const motivo = motivoCupon(cupon, c.plan, yo.uid);
      if (motivo) return error(400, motivo);
      if (cupon.pct >= 100) return error(400, "Este link activa tu licencia sin pagar: usa Activar");
      montoHoy = precioConCupon(yo, c.plan, moneda, cupon.pct);
    }
    const listaSinPromo = montoLicencia(yo, c.plan, moneda, true), enPromo = !cupon || montoHoy === lista ? lista < listaSinPromo : false;
    const conCupon = Object.assign(cupon ? { cupon: cupon.codigo, descuento: cupon.pct, montoLista: listaSinPromo } : {}, enPromo ? { promo: PROMO.pct, montoLista: listaSinPromo } : {});
    const ref = "mz-" + Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    if (conStripe) {
      if (!env.STRIPE_SECRET_KEY && !stSimulado(env)) return error(503, "El pago con tarjeta aún no está activo. Usa Mercado Pago o PayPal.");
      const nombre = nombreProducto(c.plan);
      const orden = Object.assign({ ref, uid: yo.uid, email: yo.email, plan: c.plan, periodo: "unico", monto: montoHoy, moneda, metodo: "stripe", estado: "creado", creado: new Date().toISOString() }, conCupon);
      await guardar(env, ordenClave(ref), orden);
      if (stSimulado(env)) return json({ ref, url: url.origin + "/api/pagos/simular?ref=" + ref });
      const r = await stripe(env, "/checkout/sessions", {
        mode: "payment", client_reference_id: ref, customer_email: yo.email, locale: "es-419",
        line_items: { 0: { quantity: 1, price_data: { currency: moneda.toLowerCase(), unit_amount: Math.round(montoHoy * 100), product_data: { name: nombre } } } },
        metadata: { ref, plan: c.plan }, payment_intent_data: { metadata: { ref } },
        success_url: url.origin + "/?pago=ok&metodo=stripe&external_reference=" + ref, cancel_url: url.origin + "/?pago=error",
      }, ref);
      if (!r.ok || !r.d.url) return error(502, "Stripe no respondió" + (r.d && r.d.error && r.d.error.message ? ": " + r.d.error.message : ". Intenta de nuevo en un momento."));
      orden.stripe = r.d.id; await guardar(env, ordenClave(ref), orden);
      return json({ ref, url: r.d.url });
    }
    if (conPayPal) {
      if (!(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET) && !ppSimulado(env)) return error(503, "El pago con PayPal aún no está activo. Usa Mercado Pago o escríbenos.");
      const nombre = nombreProducto(c.plan);
      const orden = Object.assign({ ref, uid: yo.uid, email: yo.email, plan: c.plan, periodo: "unico", monto: montoHoy, moneda: "USD", metodo: "paypal", estado: "creado", creado: new Date().toISOString() }, conCupon);
      await guardar(env, ordenClave(ref), orden);
      if (ppSimulado(env)) return json({ ref, url: url.origin + "/api/pagos/simular?ref=" + ref });
      const r = await paypal(env, "/v2/checkout/orders", {
        method: "POST", headers: { "paypal-request-id": ref },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [{ reference_id: ref, custom_id: ref, description: nombre, amount: { currency_code: "USD", value: montoHoy.toFixed(2) } }],
          payment_source: { paypal: { experience_context: { brand_name: "Mozari", locale: "es-MX", shipping_preference: "NO_SHIPPING", user_action: "PAY_NOW", return_url: url.origin + "/?pago=ok&metodo=paypal&external_reference=" + ref, cancel_url: url.origin + "/?pago=error" } } },
        }),
      });
      const link = r.ok && (r.d.links || []).find((l) => l.rel === "payer-action" || l.rel === "approve");
      if (!link) return error(502, "PayPal no respondió. Intenta de nuevo en un momento.");
      orden.paypal = r.d.id; await guardar(env, ordenClave(ref), orden);
      return json({ ref, url: link.href });
    }
    if (!env.MP_ACCESS_TOKEN && !simulado(env)) return error(503, "Los pagos aún no están activos. Escríbenos y te activamos el plan.");
    const monto = montoHoy, plan = c.plan === "espacio" ? { nombre: "+10 GB de espacio" } : c.plan === "creditos" ? { nombre: CREDITOS_PAQUETE + " créditos de IA" } : c.plan === "equipo" ? { nombre: "1 persona más en tu equipo" } : PLANES[c.plan], periodo = PERIODOS.unico;
    const orden = Object.assign({ ref, uid: yo.uid, email: yo.email, plan: c.plan, periodo: c.periodo, monto, moneda: "MXN", estado: "creado", creado: new Date().toISOString() }, conCupon);
    await guardar(env, ordenClave(ref), orden);
    if (simulado(env)) return json({ ref, url: url.origin + "/api/pagos/simular?ref=" + ref });
    const cuentaYo = await perfil(env, yo.uid).catch(() => null), partesNombre = String((cuentaYo && cuentaYo.nombre) || "").trim().split(/\s+/).filter(Boolean);
    const comprador = { email: yo.email };
    if (partesNombre.length) { comprador.name = partesNombre[0]; if (partesNombre.length > 1) comprador.surname = partesNombre.slice(1).join(" "); }
    const pref = await mp(env, "/checkout/preferences", {
      method: "POST",
      headers: { "x-idempotency-key": ref },
      body: JSON.stringify({
        items: [{ id: c.plan + "-unico", title: "Mozari " + plan.nombre + (c.plan === "espacio" || c.plan === "creditos" || c.plan === "equipo" ? "" : " · licencia de pago único"), description: "Software para crear recorridos virtuales 360", category_id: "services", quantity: 1, unit_price: monto, currency_id: "MXN" }],
        payer: comprador,
        external_reference: ref,
        back_urls: { success: url.origin + "/?pago=ok", pending: url.origin + "/?pago=pendiente", failure: url.origin + "/?pago=error" },
        auto_return: "approved",
        notification_url: url.origin + "/webhooks/mercadopago?ref=" + ref,
        statement_descriptor: "MOZARI",
      }),
    });
    orden.preferencia = pref.id;
    await guardar(env, ordenClave(ref), orden);
    return json({ ref, url: pref.init_point });
  }

  // Al regresar de Mercado Pago: confirma el pago sin esperar al aviso
  if (partes[2] === "verificar" && m === "POST") {
    const c = await request.json().catch(() => ({}));
    let orden = null;
    if (c.payment_id && env.MP_ACCESS_TOKEN) orden = await revisarPago(env, c.payment_id).catch(() => null);
    if (!orden && REF.test(c.ref || "")) orden = await leer(env, ordenClave(c.ref));
    if (!orden || orden.uid !== yo.uid) return error(404, "No encontramos ese pago");
    if (orden.metodo === "paypal" && !orden.aplicado && env.PAYPAL_CLIENT_ID) orden = await capturarPayPal(env, orden).catch(() => orden);
    if (orden.metodo === "stripe" && !orden.aplicado && env.STRIPE_SECRET_KEY) orden = await revisarStripe(env, orden).catch(() => orden);
    return json(resumen(orden));
  }

  // Solo en la computadora: hace como que Mercado Pago aprobó el pago
  if (partes[2] === "simular" && m === "GET" && (simulado(env) || ppSimulado(env) || stSimulado(env))) {
    const ref = url.searchParams.get("ref") || "";
    const orden = REF.test(ref) ? await leer(env, ordenClave(ref)) : null;
    if (!orden || orden.uid !== yo.uid) return error(404, "No existe esa orden");
    await activar(env, orden, "simulado");
    return Response.redirect(url.origin + "/?pago=ok&external_reference=" + ref, 302);
  }
  return error(404, "Ruta desconocida");
}

// /webhooks/mercadopago (público: Mercado Pago avisa aquí). Siempre responde 200 para que no reintente sin fin.
export async function webhookMercadoPago(request, env) {
  if (!env.MP_ACCESS_TOKEN) return new Response("ok");
  const url = new URL(request.url);
  const c = request.method === "POST" ? await request.json().catch(() => ({})) : {};
  const tipo = c.type || c.topic || url.searchParams.get("type") || url.searchParams.get("topic");
  const id = (c.data && c.data.id) || url.searchParams.get("data.id") || (tipo === "payment" ? url.searchParams.get("id") : null);
  if (tipo === "payment" && id) {
    try { await revisarPago(env, id); }
    catch (e) { return new Response("reintentar", { status: 500 }); }
  }
  return new Response("ok");
}

// /webhooks/stripe (público: Stripe avisa aquí cuando se paga, también un OXXO días después). Se revisa la firma si hay
// secreto y, de todos modos, la sesión se vuelve a consultar a Stripe con nuestra llave: el aviso nunca activa nada solo.
async function firmaStripe(env, cuerpo, cabecera) {
  if (!env.STRIPE_WEBHOOK_SECRET) return true;
  const partes = Object.fromEntries(String(cabecera || "").split(",").map((x) => x.split("=")).filter((x) => x.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
  const t = +partes.t, v1 = String(cabecera || "").split(",").filter((x) => x.trim().startsWith("v1=")).map((x) => x.trim().slice(3));
  if (!t || !v1.length || Math.abs(Date.now() / 1000 - t) > 600) return false;
  // El secreto se limpia: pegado con un espacio o un salto de línea, la firma nunca coincidía (nov 2026: 100% de avisos con «firma»)
  const llave = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(env.STRIPE_WEBHOOK_SECRET).trim()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const f = [...new Uint8Array(await crypto.subtle.sign("HMAC", llave, new TextEncoder().encode(t + "." + cuerpo)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  return v1.includes(f);
}
export async function webhookStripe(request, env) {
  if (!env.STRIPE_SECRET_KEY || request.method !== "POST") return new Response("ok");
  const cuerpo = await request.text();
  if (!(await firmaStripe(env, cuerpo, request.headers.get("stripe-signature")))) return new Response("firma", { status: 400 });
  let ev = {}; try { ev = JSON.parse(cuerpo); } catch (e) { return new Response("ok"); }
  const ses = (ev.data && ev.data.object) || {};
  if (/^checkout\.session\.(completed|async_payment_succeeded)$/.test(ev.type || "") && REF.test(ses.client_reference_id || "")) {
    try {
      const orden = await leer(env, ordenClave(ses.client_reference_id));
      if (orden && orden.metodo === "stripe" && orden.stripe === ses.id) await revisarStripe(env, orden);
    } catch (e) { return new Response("reintentar", { status: 500 }); }
  }
  return new Response("ok");
}
