'use strict';
// ================= Gasto de la IA =================
// Toda respuesta de Claude pasa por apuntarGasto(): el único sitio que convierte su `usage` en dinero.
// S.gasto = {d: {fecha: [entrenador, comidas, directo, automático]}, m: {'AAAA-MM': [...]}, av: aviso ya dado},
// en millonésimas de dólar; 62 días y 13 meses como mucho. Tope mensual en euros: S.perfil.tope (sin tocar, 5; 0 = sin tope).
const EUR_POR_USD = 0.86; // cambio aproximado, fijo
const PRECIOS = { // $ por millón: entrada, salida (con el pensamiento), escribir caché 5 min y 1 h, leerla
  'claude-sonnet-5-6': { ent: 2, sal: 10, c5: 2.5, c1: 4, lee: 0.1 },
  'claude-haiku-5-5': { ent: 0.1, sal: 0.5, c5: 0.125, c1: 0.2, lee: 0.01 },
};
const USD_BUSQUEDA = 0.01, TOPE_BASE = 5;
const USOS = ['Entrenador', 'Comidas', 'En directo', 'Automático'];
const USO = { entrenador: 0, comidas: 1, directo: 2, auto: 3 };

function usdDe(modelo, u) {
  const p = PRECIOS[modelo] || PRECIOS['claude-sonnet-5-6'], n = v => +v > 0 ? +v : 0, cc = u.cache_creation || {};
  const c1 = n(cc.ephemeral_1h_input_tokens), c5 = cc.ephemeral_5m_input_tokens != null ? n(cc.ephemeral_5m_input_tokens) : Math.max(0, n(u.cache_creation_input_tokens) - c1);
  return (n(u.input_tokens) * p.ent + n(u.output_tokens) * p.sal + c5 * p.c5 + c1 * p.c1 + n(u.cache_read_input_tokens) * p.lee) / 1e6
    + n((u.server_tool_use || {}).web_search_requests) * USD_BUSQUEDA;
}
function apuntarGasto(modelo, u, uso) {
  const v = u ? Math.round(usdDe(modelo, u) * 1e6) : 0; if (!v) return;
  const f = hoy(), g = S.gasto = S.gasto || {};
  [['d', f, 62], ['m', f.slice(0, 7), 13]].forEach(([k, clave, max]) => {
    const l = g[k] = g[k] || {};
    l[clave] = USOS.map((x, i) => (+(l[clave] || [])[i] || 0) + (i === uso ? v : 0));
    Object.keys(l).sort().slice(0, -max).forEach(x => delete l[x]);
  });
  avisarTope(); guardarLuego();
}
// Al restaurar una copia, lo gastado no baja: de cada día y mes vale lo mayor
function mayorGasto(a, b) {
  const r = { ...(b || {}) };
  ['d', 'm'].forEach(k => { const x = (a || {})[k] || {}, y = (b || {})[k] || {}; r[k] = {};
    [...new Set([...Object.keys(x), ...Object.keys(y)])].forEach(c => { r[k][c] = USOS.map((_, i) => Math.max(+(x[c] || [])[i] || 0, +(y[c] || [])[i] || 0)); }); });
  if (a && a.av) r.av = a.av;
  return r;
}
const enEuros = micro => (micro || []).reduce((a, x) => a + (+x || 0), 0) / 1e6 * EUR_POR_USD;
const gastoHoy = () => enEuros(((S.gasto || {}).d || {})[hoy()]);
const gastoMes = () => enEuros(((S.gasto || {}).m || {})[hoy().slice(0, 7)]);
const euros = v => `${v > 0 && v < 0.01 ? '<0,01' : (+v || 0).toFixed(2).replace('.', ',')} €`;
const topeEur = () => { const t = (S.perfil || {}).tope; return t == null ? TOPE_BASE : +t || 0; };
// Con el tope alcanzado se apaga lo que gasta solo (en directo, ajuste y resumen); el chat y las comidas siguen
const topeAlcanzado = () => topeEur() > 0 && gastoMes() >= topeEur();
function avisarTope() {
  const t = topeEur(), v = gastoMes(), n = !t ? 0 : v >= t ? 100 : v >= t * 0.8 ? 80 : 0; if (!n) return;
  const clave = `${hoy().slice(0, 7)}:${t}:`, ya = String(S.gasto.av || '');
  if (ya.startsWith(clave) && +ya.slice(clave.length) >= n) return;
  S.gasto.av = clave + n;
  toast(n === 100 ? 'Tope de IA alcanzado: apago lo automático. Chat y comidas siguen' : `Tope de IA: llevas ${euros(v)} de ${euros(t)} este mes`);
}

// ---------- Ajustes → Inteligencia artificial ----------
function seccionGastoIA() {
  const t = topeEur(), mes = gastoMes(), clave = hoy().slice(0, 7), filas = ((S.gasto || {}).m || {})[clave] || [];
  const primero = Object.keys((S.gasto || {}).d || {}).filter(f => f.startsWith(clave)).sort()[0];
  const dias = primero ? diasEntre(primero, hoy()) + 1 : 1, n = (S.productos || []).length;
  return `<div class="card gasto"><div class="t3 row" style="gap:6px">Gasto de la IA<span class="mut xs">aprox.</span></div>
    <div class="gasto-n"><div><b id="gHoy">${euros(gastoHoy())}</b><span>hoy</span></div><div><b id="gMes">${euros(mes)}</b><span>este mes</span></div><div><b>${euros(mes / dias)}</b><span>media al día</span></div></div>
    ${t ? barra(mes, t, mes >= t ? 'var(--mal)' : mes >= t * 0.8 ? 'var(--ambar)' : 'var(--acc)') : ''}
    <div class="lista gasto-l">${USOS.map((u, i) => `<div class="it sm"><span class="sp">${u}</span><b>${euros(enEuros([filas[i]]))}</b></div>`).join('')}</div>
    ${topeAlcanzado() ? '<p class="ch-aviso">Tope alcanzado: lo automático está apagado hasta el mes que viene o hasta que lo subas.</p>' : ''}
    <div class="row" style="gap:8px;margin-top:12px"><label class="sp sm" for="topeIn">Tope al mes (€)</label><input class="campo" id="topeIn" type="text" inputmode="decimal" autocomplete="off" value="${t ? esc(verNum(t)) : ''}" placeholder="Sin tope" style="width:96px;text-align:center"><button class="mini l" id="topeOk">Guardar</button></div>
    <p class="mut xs" style="margin-top:8px">Al llegar se apagan el entrenador en directo, el ajuste tras entrenar y el resumen. Vacío: sin tope.</p>
    ${n ? `<button class="mini" id="verProd" style="margin-top:10px">${ic('lista', 15)}Productos recordados (${n})</button>` : ''}</div>`;
}
function cablearGastoIA() {
  const ok = $('#topeOk'); if (!ok) return;
  ok.onclick = () => {
    const v = $('#topeIn').value.trim().replace(',', '.'), x = v === '' ? 0 : +v;
    if (!(x === 0 || (x >= 0.5 && x <= 500))) { toast('Pon el tope entre 0,5 y 500 €, o déjalo vacío'); return; }
    S.perfil = Object.assign(S.perfil || {}, { tope: x }); guardar(); document.activeElement.blur(); vAjustes(); toast(x ? `Tope: ${euros(x)} al mes` : 'Sin tope de gasto');
  };
  const p = $('#verProd'); if (p) p.onclick = verProductos;
}
