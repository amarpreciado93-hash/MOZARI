// Mozari · planes y límites
//
// El servidor es quien manda: aunque alguien cambie la página, no puede pasar sus límites.
// null = sin límite.

const GB = 1024 ** 3;

export const PLANES = {
  gratis:      { nombre: "Cuenta de prueba", tours: null,    esferas: 5,    bytes: 2 * GB,   lotificacion: false, marca: true,  precio: 0,   lanzamiento: 0 },
  pro:         { nombre: "Pro",         tours: null, esferas: null, bytes: 10 * GB,  lotificacion: false, marca: false, precio: 990,  lanzamiento: 990 },
  desarrollos: { nombre: "Desarrollos", tours: null, esferas: null, bytes: 50 * GB,  lotificacion: true,  marca: false, precio: 4990, lanzamiento: 4990 },
};

// Licencias de PAGO ÚNICO (pesos MXN): se paga una vez y el plan no vence. El hosting va incluido
// dentro de los GB de cada licencia; quien necesita más compra paquetes de espacio (también de una vez).
export const COBROS = {
  pro:         { unico: 990 },
  desarrollos: { unico: 4990 },
  espacio:     { unico: 390 },      // +10 GB para siempre (aunque se llene, 10 años de hosting quedan pagados)
  creditos:    { unico: 299 },      // un paquete de créditos de IA (CREDITOS_PAQUETE), no vence
  // Una persona más en el equipo (Laboratorio «equipo-extra», Amar 4 dic 2026: «redúcelo a 1… y que cueste si quieres
  // agregar alguno»; «$1,990 MXN»). Cada tour trae 1 persona en su equipo; cada lugar comprado suma 1 en todos sus tours.
  equipo:      { unico: 1990 },
};
export const ESPACIO_PAQUETE = 10 * GB;
// Créditos de IA (Laboratorio «creditos-ia», pedido de Amar 27 nov 2026: «necesito que yo no pague nada nunca, sino que
// tengan un límite de uso y si quieren usar más, que paguen más»). Cada licencia trae sus créditos del mes (las letras
// de voz que ya tenía: 1 crédito = 100 letras) y quien quiere más compra un paquete, que no vence y se usa cuando se
// acaban los del mes. El paquete cuesta más de lo que cuesta generarlo (ElevenLabs, la comisión del cobro y el IVA):
// 300 créditos = 30,000 letras ≈ 7 a 9 USD en ElevenLabs; se cobran 299 MXN o 17 USD. La IA nunca sale de la bolsa de Mozari.
export const CREDITO_LETRAS = 100;
export const CREDITOS_PAQUETE = 300;
// Los mismos productos en dólares para quien paga fuera de México con PayPal. Suben lo necesario para que,
// tras la comisión de PayPal (~4.45% + 0.30 USD + IVA) y el cambio a pesos (~3.5%), quede lo mismo que en México.
export const COBROS_USD = { pro: 59, desarrollos: 299, espacio: 25, creditos: 17, equipo: 119 };
export const PERIODOS = { unico: { nombre: "pago único", meses: 0 }, mes: { nombre: "1 mes", meses: 1 }, anio: { nombre: "1 año", meses: 12 } };
// Promociones con fecha: 30% menos en Pro y Desarrollos, por ejemplo. La de la beta (pedido de Amar, 27 nov 2026) fue
// { pct: 30, planes: ["pro", "desarrollos"], hasta: "2026-12-02T06:00:00Z", texto: "30% de descuento de la beta hasta el 1 de diciembre" }.
// 1 dic 2026, Mozari sale de beta (pedido de Amar: «que ya los precios regresen a la normalidad, que ya no tenga el 30% de
// descuento»): sin promoción, se cobra el precio de lista. Para otra promoción basta volver a llenar PROMO; el cobro, el
// pago del estudio y los cupones ya la respetan (en el escaparate hay que volver a poner su barra y sus precios).
export const PROMO = null;
export const promoActiva = (plan, ahora) => !!PROMO && (!plan || PROMO.planes.includes(plan)) && (ahora ? new Date(ahora) : new Date()) < new Date(PROMO.hasta);
export const conPromo = (monto, plan) => (monto && promoActiva(plan) ? Math.max(1, Math.round(monto * (1 - PROMO.pct / 100))) : monto);

// Lo que paga hoy una cuenta por una licencia (si ya tiene Pro, para subir a Desarrollos paga la diferencia).
// Con la promoción activa ya va con su descuento; sinPromo da el precio de lista (para tacharlo y para los cupones).
export function montoLicencia(cuenta, plan, moneda, sinPromo) {
  const tabla = moneda === "USD" ? COBROS_USD : { pro: COBROS.pro.unico, desarrollos: COBROS.desarrollos.unico, espacio: COBROS.espacio.unico, creditos: COBROS.creditos.unico, equipo: COBROS.equipo.unico };
  if (plan === "espacio") return tabla.espacio;
  if (plan === "equipo") return planDe(cuenta).id === "desarrollos" && !planDe(cuenta).marca ? tabla.equipo : null; // Equipo es de Desarrollos
  if (plan === "creditos") return planDe(cuenta).marca ? null : tabla.creditos; // solo con licencia Pro o Desarrollos
  const base = tabla[plan];
  if (!base) return null;
  const actual = planDe(cuenta);
  if (actual.id === plan && !actual.vence) return null;              // ya la tiene
  const lista = plan === "desarrollos" && actual.id === "pro" && !actual.vence ? base - tabla.pro : base;
  return sinPromo ? lista : conPromo(lista, plan);
}

// Suma meses a una fecha (si cae en un día que no existe, se va al último del mes)
export function sumarMeses(desde, meses) {
  const d = new Date(desde), dia = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + meses);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d;
}

// El plan de una cuenta. El dueño de Mozari no tiene límites.
// Un plan pagado tiene fecha "vence"; al pasar, la cuenta vuelve a Gratis (sus tours no se borran).
// Un plan que asignó el dueño a mano (sin "vence") no caduca.
export function planDe(cuenta) {
  if (cuenta.admin) return Object.assign({ id: "desarrollos" }, PLANES.desarrollos, { tours: null, esferas: null, bytes: null });
  let id = PLANES[cuenta.plan] ? cuenta.plan : "gratis";
  const vence = cuenta.vence || null, vencido = !!vence && new Date(vence) < new Date();
  const anterior = vencido && id !== "gratis" ? id : null;
  if (vencido) id = PLANES[cuenta.planAntes] && cuenta.planAntes !== anterior ? cuenta.planAntes : "gratis"; // lo que ya tenía comprado no se pierde
  const extra = +cuenta.extraBytes || 0; // paquetes de espacio comprados (se quedan aunque cambie el plan)
  const base = Object.assign({ id }, PLANES[id], { vence: vencido ? null : vence, vencido: anterior });
  if (extra && base.bytes !== null) base.bytes += extra;
  base.extraBytes = extra;
  return base;
}

export const pasa = (limite, valor) => limite === null || valor <= limite;

// ¿El proyecto usa la lotificación? (lotes, o capas copiadas con el terreno)
export const usaLotificacion = (p) => Object.values(p.capas || {}).some((l) => (l || []).some((c) => c && c.lote));
