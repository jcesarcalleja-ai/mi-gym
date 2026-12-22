'use strict';
// ================= Progreso en definición =================
// Gasto real (como MacroFactor) · ritmo de bajada con semáforo · ¿mantengo la fuerza? · cintura · comidas habituales · editar comida
// Datos nuevos (opcionales, sin migración): S.cintura = [{f, cm}], S.habituales = [{id, n, t, kcal, p, carb, grasa, foto, usos}]

IC.regla = '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 7v4M10 7v3M14 7v4M18 7v3"/>';
IC.igual2 = '<path d="M5 9h14M5 15h14"/>';
IC.estrella = '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>';

const KCAL_KG = 7700, KCAL_PASO = 0.04;
const fMenos = (f, n) => { const d = fdate(f); d.setDate(d.getDate() - n); return fstr(d); };
const diasEntre = (a, b) => Math.round((fdate(b) - fdate(a)) / 864e5);
const media = l => l.reduce((a, x) => a + x, 0) / l.length;
const pct1 = v => String(Math.abs(Math.round(v * 10) / 10)).replace('.', ',');
const signo = v => v > 0.05 ? '+' : v < -0.05 ? '−' : '';

// ---------- Gasto real ----------
// Un día con la comida apuntada de verdad: 2 comidas o más y 1000 kcal o más
const diaCompleto = f => { const l = (S.comidas || {})[f] || []; return l.length >= 2 && sumar(l).kcal >= 1000; };
// Ventana: los 28 días anteriores a hoy (hoy está a medias). Solo cuentan los días con la comida apuntada de verdad
// (2 comidas o más y 1000 kcal o más): un día sin apuntar no es un día de ayuno. El peso, por la pendiente de todos
// los pesajes (filtra los altibajos de agua). Gasto = lo comido − lo que cambia el peso × 7700 kcal/kg.
// Con pocos días se mezcla con la fórmula; desde 21 días, solo tus datos. Si esta semana andas más o menos que
// en la ventana, se corrige por pasos.
function gastoReal() {
  const f = hoy(), ini = fMenos(f, 28), formula = tmb().v * 1.55, dias = [];
  for (let i = 28; i >= 1; i--) if (diaCompleto(fMenos(f, i))) dias.push(sumar(S.comidas[fMenos(f, i)]).kcal);
  const ps = pesosTodos().filter(x => x.f >= ini && x.f <= f), span = ps.length ? diasEntre(ps[0].f, ps[ps.length - 1].f) : 0;
  const base = { v: formula, real: false, n: dias.length, formula: Math.round(formula), pesajes: ps.length };
  if (dias.length < 10 || ps.length < 4 || span < 10) return base;
  const xs = ps.map(x => diasEntre(ini, x.f)), mx = media(xs), my = media(ps.map(x => x.kg));
  const pend = xs.reduce((a, x, i) => a + (x - mx) * (ps[i].kg - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0); // kg/día
  const comido = media(dias);
  const pasos = (a, b) => { const l = []; for (let i = a; i >= b; i--) { const x = (S.salud || {})[fMenos(f, i)]; if (x && x.pasos) l.push(x.pasos); } return l.length >= 3 ? media(l) : null; };
  const pv = pasos(28, 1), p7 = pasos(7, 1), ajPasos = pv && p7 ? Math.max(-300, Math.min(300, (p7 - pv) * KCAL_PASO)) : 0;
  const real = comido - pend * KCAL_KG + ajPasos, w = Math.min(1, dias.length / 21);
  const v = Math.round(Math.max(1400, Math.min(5000, w * real + (1 - w) * formula)) / 10) * 10;
  return Object.assign(base, { v, real: true, comido: Math.round(comido), kgSem: pend * 7, ajPasos: Math.round(ajPasos) });
}
// Déficit de "Perder grasa" con gasto real: un 0,6 % del peso a la semana (unos 550 kcal a 83 kg), entre 400 y 700.
const deficitDef = () => Math.max(400, Math.min(700, Math.round(pesoActual() * 0.006 * KCAL_KG / 7 / 10) * 10));

// ---------- Ritmo de bajada ----------
// % del peso por semana que corresponde a cada objetivo
const RITMO_OBJ = { definicion: [-1, -0.3], recomposicion: [-0.25, 0.25], volumen: [0.1, 0.5] };
// Media de los pesajes de los últimos 7 días frente a la de los 7 anteriores, en % del peso por semana.
function ritmoPeso() {
  const f = hoy(), ps = pesosTodos();
  const ventana = (a, b) => { const l = ps.filter(x => x.f > fMenos(f, a) && x.f <= fMenos(f, b)).map(x => x.kg); return l.length ? { m: media(l), n: l.length } : null; };
  const m1 = ventana(7, 0), m0 = ventana(14, 7);
  if (!m1 || !m0 || m1.n + m0.n < 3) return null;
  const kgSem = m1.m - m0.m, p = kgSem / m0.m * 100, def = (S.perfil || {}).modo === 'definicion';
  const [mn, mx] = RITMO_OBJ.definicion, nivel = !def ? 'neutro' : p < mn ? 'rojo' : p <= mx ? 'verde' : 'ambar';
  const frase = { rojo: 'Muy rápido: puedes perder músculo. Come algo más.', verde: 'Buen ritmo: fuera grasa, el músculo se queda.', ambar: p > 0 ? 'Estás subiendo. Revisa lo que apuntas.' : 'Vas lento. Si sigue así otra semana, ajusta.', neutro: p > 0 ? 'Subiendo' : 'Bajando' }[nivel];
  return { kgSem, p, nivel, frase };
}
// Cambio de peso: UNA sola cifra para toda la app (Inicio y Cuerpo): media de los pesajes de los últimos 7 días frente a la de los 7 anteriores.
function cambioPeso() {
  const r = ritmoPeso(); if (!r) return null;
  const k = Math.round(r.kgSem * 10) / 10;
  return { kg: k, nivel: r.nivel, texto: k ? `${signo(k)}${pct1(k)} kg esta semana` : 'Igual que la semana pasada', corto: k ? 'esta semana' : 'igual que la semana pasada' };
}
// Color del cambio de peso: bajar es bueno salvo en "Ganar músculo"; en Recomposición, neutro (la misma regla que Inicio)
function claseCambioPeso(k) { const modo = (S.perfil || {}).modo; return !k || modo === 'recomposicion' ? 'neu' : (k < 0) === (modo !== 'volumen') ? 'ok' : 'mal'; }
function chipCambioPeso() {
  const c = cambioPeso(); if (!c) return '';
  if (!c.kg) return '<span class="delta igual" title="Igual que la semana pasada">igual</span>';
  return `<span class="delta ${claseCambioPeso(c.kg)}" title="${c.texto}">${ic(c.kg > 0 ? 'sube' : 'baja', 11)}${pct1(c.kg)} kg</span>`;
}
const textoRitmo = r => `${r.kgSem < 0 ? 'Bajas' : r.kgSem > 0 ? 'Subes' : 'Mantienes'} ${pct1(r.p)} %/sem`;
function filaRitmo(margen) {
  const r = ritmoPeso();
  if (!r) return `<div class="ritmo neutro" style="${margen || ''}"><i class="sem"></i><span class="sp"><b>Ritmo semanal</b><span>Pésate 2-3 veces por semana y lo verás aquí</span></span></div>`;
  // Con un ajuste de kcal propuesto o recién hecho, ese manda: aquí solo el diagnóstico
  const aj = (S.perfil || {}).kcalAjuste, lento = r.nivel === 'ambar' && r.p <= 0 && (propuestaKcal() || (aj && diasEntre(aj.f, hoy()) < 7));
  return `<div class="ritmo ${r.nivel}" style="${margen || ''}"><i class="sem"></i><span class="sp"><b>${textoRitmo(r)} <small>(${signo(r.kgSem)}${pct1(r.kgSem)} kg)</small></b><span>${lento ? 'Vas lento.' : r.frase}</span></span></div>`;
}

// ---------- Ajuste de kcal ----------
// Solo si el ritmo se sale de su objetivo y hay 2 semanas de datos de verdad (cada una, 4 días de comida completos y 2 pesajes).
// Entre 100 y 200 kcal, nunca por debajo de KCAL_SUELO (ia.js) y una vez por semana como mucho.
function propuestaKcal() {
  const p = S.perfil || {}, rango = RITMO_OBJ[p.modo], f = hoy();
  if (!rango || (p.kcalAjuste && diasEntre(p.kcalAjuste.f, f) < 7)) return null;
  const ps = pesosTodos();
  const semana = k => Array.from({ length: 7 }, (_, i) => fMenos(f, k * 7 + i + 1)).filter(diaCompleto).length >= 4
    && ps.filter(x => x.f > fMenos(f, k * 7 + 7) && x.f <= fMenos(f, k * 7)).length >= 2;
  const r = ritmoPeso(); if (!r || !semana(0) || !semana(1) || (r.p >= rango[0] && r.p <= rango[1])) return null;
  const d = r.p > rango[1] ? -1 : 1, o = objetivos(), g = gastoReal(), meta = (rango[0] + rango[1]) / 200 * pesoActual(); // kg/sem
  const ideal = g.real ? g.v + meta * KCAL_KG / 7 : o.kcal + (meta - r.kgSem) * KCAL_KG / 7;
  let kcal = o.kcal + d * Math.min(200, Math.max(100, Math.round((ideal - o.kcal) * d / 50) * 50));
  if (d < 0) kcal = Math.max(KCAL_SUELO, kcal);
  if ((kcal - o.kcal) * d <= 0) return null; // ya está en el suelo
  const frase = d < 0 ? (p.modo !== 'definicion' ? 'Subes más de lo que toca.' : r.p > 0 ? 'Estás subiendo de peso.' : 'Vas más lento de lo previsto.')
    : p.modo === 'definicion' ? 'Bajas demasiado rápido.' : p.modo === 'volumen' ? 'Subes menos de lo previsto.' : 'Estás bajando de peso.';
  return { kcal, antes: o.kcal, frase };
}
function filaAjusteKcal() {
  const p = S.perfil || {}, a = p.kcalAjuste;
  if (a && a.f === hoy() && +p.kcalManual === a.kcal) return `<div class="ajk" role="status"><p>Objetivo cambiado a <b>${miles(a.kcal)} kcal</b> (antes ${miles(a.de)}).</p><button class="mini" id="ajkNo">Deshacer</button></div>`;
  const x = propuestaKcal(); if (!x) return '';
  return `<div class="ajk"><p>${x.frase}</p><button class="mini l" id="ajkOk">${x.kcal > x.antes ? 'Subir' : 'Bajar'} a ${miles(x.kcal)} kcal</button></div>`;
}
function cablearAjusteKcal(luego) {
  const ok = $('#ajkOk'), no = $('#ajkNo');
  if (ok) ok.onclick = () => {
    const x = propuestaKcal(); if (!x) return luego();
    S.perfil = Object.assign(S.perfil || {}, { kcalAjuste: { f: hoy(), antes: +(S.perfil || {}).kcalManual || 0, de: x.antes, kcal: x.kcal }, kcalManual: x.kcal });
    guardar(); luego();
  };
  if (no) no.onclick = () => { S.perfil.kcalManual = S.perfil.kcalAjuste.antes; delete S.perfil.kcalAjuste; guardar(); luego(); toast('Objetivo como estaba'); };
}

// ---------- ¿Mantengo la fuerza? ----------
// Mejor 1RM estimado de las máquinas principales (las de descanso ≥ 2 min del plan) en las últimas 2 semanas
// frente a hace 4-6 semanas. ±2 % se considera igual.
function fuerzaMantenida() {
  const f = hoy(), r0 = fMenos(f, 14), a0 = fMenos(f, 42), a1 = fMenos(f, 28);
  const pesados = new Set(S.rutina.flatMap(d => d.ejercicios.filter(x => x.d >= 120).map(x => x.ej)));
  let l = Object.entries(S.logs).map(([id, ls]) => {
    const mejor = (a, b) => ls.filter(x => x.fecha > a && x.fecha <= b).flatMap(x => x.sets).reduce((m, s) => Math.max(m, e1(s, id)), 0);
    const ahora = mejor(r0, f), antes = mejor(a0, a1);
    return ahora && antes ? { id, ahora, antes, d: (ahora / antes - 1) * 100, n: ls.length, pesado: pesados.has(id) } : null;
  }).filter(Boolean);
  if (!l.length) return null;
  const princ = l.filter(x => x.pesado);
  l = (princ.length >= 3 ? princ : l).sort((a, b) => b.n - a.n).slice(0, 6);
  const m = media(l.map(x => x.d)), nivel = m >= -3 ? 'verde' : m >= -8 ? 'ambar' : 'rojo';
  const frase = { verde: m > 2 ? 'Estás más fuerte que hace un mes. De lujo.' : 'Mantienes la fuerza mientras bajas. Perfecto.', ambar: 'Pierdes un poco. Duerme bien y no recortes proteína.', rojo: 'Estás perdiendo fuerza. Sube algo las kcal o toca semana suave.' }[nivel];
  return { l, m, nivel, frase };
}
const flecha = d => d > 2 ? ['sube', 'ok'] : d < -2 ? ['baja', 'mal'] : ['igual2', 'igual'];
// Color del semáforo de fuerza (verde, ámbar, rojo)
const COLOR_FZ = { verde: 'var(--ok)', ambar: 'var(--ambar)', rojo: 'var(--mal)' };
// Widget pequeño de la rejilla de Progreso: la media de fuerza en grande; el detalle por máquina va en tarjetaFuerza()
function widgetFuerza() {
  const fz = fuerzaMantenida();
  if (!fz) return `<div class="card">${etiquetaWidget('var(--sec)', 'rayo', 'Fuerza')}<div class="wn cero">—</div><div class="ws">Aún sin comparar</div></div>`;
  return `<div class="card">${etiquetaWidget(COLOR_FZ[fz.nivel], 'rayo', 'Fuerza')}<div class="wn">${signo(fz.m)}${pct1(fz.m)}<small>%</small></div><div class="ws">${fz.nivel === 'verde' ? (fz.m > 2 ? 'Más fuerte' : 'La mantienes') : fz.nivel === 'ambar' ? 'Bajando un poco' : 'Perdiendo fuerza'} · vs hace un mes</div></div>`;
}
function tarjetaFuerza() {
  const fz = fuerzaMantenida(), logs = Object.values(S.logs).flat();
  if (!fz) {
    if (!logs.length) return '';
    const prim = logs.map(x => x.fecha).sort()[0], faltan = Math.max(1, 28 - diasEntre(prim, hoy()));
    return `<div class="card fz">${etiquetaWidget('var(--sec)', 'rayo', '¿Mantienes la fuerza?')}<div class="ws" style="margin-top:8px">${diasEntre(prim, hoy()) < 28 ? `En ${faltan} ${faltan === 1 ? 'día' : 'días'} lo comparo con tus primeras semanas` : 'Repite tus máquinas principales para poder compararlas'}</div></div>`;
  }
  return `<div class="card fz ${fz.nivel}">${etiquetaWidget(COLOR_FZ[fz.nivel], 'rayo', '¿Mantienes la fuerza?')}<div class="ws" style="margin-top:8px">${fz.frase}</div>
    <div class="fz-l">${fz.l.map(x => { const [i, c] = flecha(x.d); return `<button class="fz-it" data-info="${esc(x.id)}"><span class="sp">${esc(ej(x.id).nombre)}</span><span class="t-ter xs">${kg(Math.round(x.antes))} → <b>${kg(Math.round(x.ahora))}</b> kg</span><span class="fz-d ${c}">${ic(i, 12)}${c === 'igual' ? signo(x.d) : ''}${pct1(x.d)}%</span></button>`; }).join('')}</div>
    <div class="t-ter xs" style="margin-top:10px">Máximo a 1 rep estimado: últimas 2 semanas frente a hace 4-6.</div>${filaRitmo('margin-top:12px')}</div>`;
}

// ---------- Volumen semanal (arriba en Progreso · Fuerza) ----------
// kg movidos = series × reps × peso. Cifra grande: últimos 28 días frente a los 28 anteriores; gráfica: 8 semanas (la actual, sin cerrar, va aparte).
const volSet = x => x.sets.reduce((a, s) => a + (+s.kg || 0) * (+s.reps || 0), 0);
function volumenRango(a, b) { return Object.values(S.logs).flat().filter(x => x.fecha > a && x.fecha <= b).reduce((t, x) => t + volSet(x), 0); }
function volumenSemanas(n = 8) {
  const l0 = lunes(hoy()), sem = Array.from({ length: n }, (_, i) => fMenos(l0, (n - 1 - i) * 7)), v = Object.fromEntries(sem.map(f => [f, 0]));
  Object.values(S.logs).forEach(ls => ls.forEach(x => { const w = lunes(x.fecha); if (w in v) v[w] += volSet(x); }));
  return sem.map((f, i) => ({ f, v: Math.round(v[f]), parcial: i === n - 1 }));
}
function tarjetaVolumen() {
  if (!Object.values(S.logs).flat().length) return '';
  const cab = der => etiquetaWidget('var(--fuego)', 'pesa', 'Volumen', der)
    + `<div class="gf-rango vol-sel" role="group" aria-label="Qué medir">${[['kg', 'Kilos'], ['series', 'Series']].map(([k, n]) => `<button class="${k === volVista ? 'on' : ''}" data-vol="${k}" aria-pressed="${k === volVista}">${n}</button>`).join('')}</div>`;
  if (volVista === 'series') return `<div class="card vol">${cab('<span class="t-ter xs">por músculo</span>')}${barrasSeries()}</div>`;
  const f = hoy(), v1 = volumenRango(fMenos(f, 28), f), v0 = volumenRango(fMenos(f, 56), fMenos(f, 28)), p = v0 > 0 ? (v1 / v0 - 1) * 100 : null, sem = volumenSemanas(8);
  const chip = p == null ? '' : `<span class="wchip ${Math.abs(p) < 0.5 ? 'neu' : p > 0 ? 'ok' : 'mal'}">${Math.abs(p) < 0.5 ? 'Igual' : `${ic(p > 0 ? 'sube' : 'baja', 12)}${pct1(p)} %`}</span>`;
  const hechas = sem.filter(x => x.v > 0).length;
  return `<div class="card vol">${cab('<span class="t-ter xs">4 semanas</span>')}
    <div class="wn xl">${miles(v1)}<small>kg</small></div><div class="ws vol-n">${chip}${p == null ? 'movidos en las últimas 4 semanas' : 'que las 4 semanas anteriores'}</div>
    ${hechas >= 3 ? gf({ pts: sem, unidad: 'kg', alto: 168, cero: true, mejor: 'max', color: 'var(--fuego)', fmt: v => miles(v), titulo: 'Volumen semanal', etq: fcorta, sinMedio: false, tip: x => [`${miles(x.v)} kg`, `Semana del ${fcorta(x.f)}${x.parcial ? ' · en curso' : ''}`] }) + `<div class="gf-ley"><span><i style="background:var(--fuego)"></i>kg movidos por semana</span>${sem[sem.length - 1].v ? '<span><i class="h" style="border-color:var(--fuego)"></i>Esta semana, sin cerrar</span>' : ''}</div>`
      : gfVacio('grafica', 'Entrena 3 semanas para ver tu curva', `Llevas ${hechas} ${hechas === 1 ? 'semana' : 'semanas'} con entrenos.`)}</div>`;
}

// Series por grupo muscular: esta semana y la anterior. Por brazos, 1I + 1D = una serie: lo dice cada sesión (lados).
// Solo las del 21 y 22-12-2026, cuando ya se hacía por brazos pero aún no se guardaba, salen de la rutina.
let volVista = 'kg';
const porBrazos = (id, x) => !!x.lados || (x.fecha >= '2026-12-21' && x.fecha <= '2026-12-22' && (S.rutina || []).some(d => d.ejercicios.some(e => e.ej === id && e.lados)));
function seriesSemana() {
  const w1 = lunes(hoy()), w0 = fMenos(w1, 7), g = {};
  Object.entries(S.logs).forEach(([id, ls]) => ls.forEach(x => {
    const w = lunes(x.fecha); if (w !== w1 && w !== w0) return;
    const grupo = ej(id).grupo, t = g[grupo] = g[grupo] || [0, 0];
    t[w === w1 ? 0 : 1] += porBrazos(id, x) ? Math.ceil(x.sets.length / 2) : x.sets.length;
  }));
  return Object.entries(g).map(([n, [ahora, antes]]) => ({ n, ahora, antes })).sort((a, b) => b.ahora - a.ahora || b.antes - a.antes);
}
function barrasSeries() {
  const l = seriesSemana(); if (!l.length) return gfVacio('pesa', 'Sin series recientes', 'Ni esta semana ni la anterior.');
  const max = Math.max(...l.flatMap(x => [x.ahora, x.antes])), ancho = v => v / max * 100;
  const cero = !l.some(x => x.ahora); // lunes antes de entrenar: el dato es la semana anterior, no una columna de ceros
  return `${cero ? '<div class="ws">Aún sin series esta semana</div>' : ''}<div class="mus${cero ? ' cero' : ''}"><div class="mus-cab" aria-hidden="true">${cero ? '<span>La anterior</span>' : '<span>Esta</span><span>Antes</span>'}</div>${l.map(x => `<div class="mus-f" role="img" aria-label="${esc(x.n)}: ${x.ahora} series esta semana, ${x.antes} la anterior"><span class="mus-n">${esc(x.n)}</span>
    <span class="mus-b">${cero ? '' : `<i style="width:${ancho(x.ahora)}%"></i>`}<i class="antes" style="width:${ancho(x.antes)}%"></i></span><span class="mus-v">${cero ? `<b>${x.antes}</b>` : `<b>${x.ahora}</b><small>${x.antes}</small>`}</span></div>`).join('')}</div>
    ${cero ? '' : '<div class="gf-ley"><span><i style="background:var(--fuego)"></i>Esta semana, sin cerrar</span><span><i style="background:var(--s3)"></i>La anterior</span></div>'}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-vol]'); if (!b) return;
  volVista = b.dataset.vol; b.closest('.vol').outerHTML = tarjetaVolumen(); cablearGraficas($('#app'));
  $(`[data-vol="${volVista}"]`).focus({ preventScroll: true });
});

// ---------- Gasto en Comida / Ajustes ----------
function textoGasto(g) { return g.real ? `Tu gasto real: ${miles(g.v)} kcal (con ${g.n} días de datos)` : `Tu gasto: ~${miles(Math.round(g.v / 10) * 10)} kcal (fórmula; aún pocos datos)`; }
function seccionGasto() {
  const o = objetivos(), g = o.gasto || gastoReal(), def = o.modo === 'definicion', manual = +((S.perfil || {}).kcalManual || 0);
  const falta = [g.n < 10 ? `${10 - g.n} ${10 - g.n === 1 ? 'día' : 'días'} más con la comida apuntada` : '', g.pesajes < 4 ? `${4 - g.pesajes} ${4 - g.pesajes === 1 ? 'pesaje' : 'pesajes'} más` : ''].filter(Boolean).join(' y ');
  return `<div class="sec"><span class="t2">Tu gasto</span>${g.real ? `<span class="chip l">${g.n} días de datos</span>` : ''}</div>
    <div class="card gasto"><div class="row" style="align-items:flex-end"><div class="sp"><div class="eyebrow">${g.real ? 'Tu gasto real' : 'Gasto estimado por fórmula'}</div><div class="g-n">${miles(Math.round(g.v / 10) * 10)}<small> kcal/día</small></div></div>
      <div style="text-align:right"><div class="eyebrow">Tu objetivo</div><div class="g-o">${miles(o.kcal)}<small> kcal</small></div></div></div>
      ${g.real ? `<div class="g-det"><span>Comes de media <b>${miles(g.comido)}</b></span><span>Peso ${signo(g.kgSem)}${pct1(g.kgSem)} kg/sem</span>${Math.abs(g.ajPasos) >= 50 ? `<span>Andas ${g.ajPasos > 0 ? 'más' : 'menos'}: ${g.ajPasos > 0 ? '+' : '−'}${Math.abs(g.ajPasos)} kcal</span>` : ''}</div>
        <div class="mut xs" style="margin-top:10px">${manual ? 'Tienes un objetivo fijo puesto a mano.' : def ? `Objetivo = gasto real − ${deficitDef()} kcal para bajar un 0,6 % por semana. Se recalcula solo cada día.` : 'El objetivo sale de tu gasto real y se recalcula solo.'}</div>`
      : `<div class="mut xs" style="margin-top:10px">Ahora uso la fórmula (metabolismo basal × 1,55). Con ${falta || 'unos días más'} lo calculo con lo que comes y lo que pesas de verdad.</div>`}
      ${filaRitmo('margin-top:12px')}</div>`;
}

// ---------- Gráfica reutilizable (SVG a mano: línea con área, minigráfica y barras) ----------
// Uso: gf({ pts:[{f, v, t?, parcial?}], unidad, alto, margen, mejor:'max'|'min', tip:p=>[principal, secundario], ... }) devuelve un hueco;
// cablearGraficas(raiz) lo dibuja con el ancho real (texto a 11 px de verdad), con trazo animado y valor al tocar o arrastrar.
// tipo:'barras' → pts:[{f, v, est:'ok'|'bajo'|'alto'|'hoy'|'', etq}] y meta (línea de objetivo). mini:true → solo la curva, sin ejes.
const GF = {}; let gfN = 0;
// color: el del dato (p. ej. 'var(--fuego)'); la línea, el área y las barras van en degradado de ese color (por defecto, lima)
const gf = c => { const id = 'gf' + (++gfN); GF[id] = c; return `<div class="gf${c.mini ? ' gf-mini' : ''}" id="${id}" style="height:${c.alto || 176}px${c.color ? `;--gc:${c.color}` : ''}" role="img" aria-label="${esc(c.titulo || 'Gráfica')}"></div>`; };
const gfVacio = (icono, titulo, texto, alto = 112) => `<div class="gf-vacio" style="min-height:${alto}px"><span class="vacio-ic">${ic(icono, 22)}</span><b>${titulo}</b><span>${texto}</span></div>`;
// Curva suave que no se pasa de los datos (monótona de Fritsch-Carlson): sin picos inventados entre pesajes
function curvaGf(P) {
  const n = P.length, d = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { d[i] = (P[i + 1][0] - P[i][0]) || 1e-6; m[i] = (P[i + 1][1] - P[i][1]) / d[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (!m[i]) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let r = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) { const h = d[i] / 3; r += `C${(P[i][0] + h).toFixed(1)},${(P[i][1] + t[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)},${(P[i + 1][1] - t[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)},${P[i + 1][1].toFixed(1)}`; }
  return r;
}
// Líneas de la rejilla en números redondos (2-4 líneas) y cuántos decimales llevan
function ejeGf(lo, hi) {
  for (let n = 4; n >= 2; n--) { // 3-5 líneas
    const raw = (hi - lo) / n, e = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / e, paso = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
    const dec = [0, 1, 2, 3].find(k => Math.abs(paso * 10 ** k - Math.round(paso * 10 ** k)) < 1e-6) ?? 2, t = [];
    for (let k = Math.ceil(lo / paso - 1e-9); k * paso <= hi + 1e-9; k++) t.push(k * paso);
    if ((t.length >= 3 && t.length <= 5) || n === 2) return { t, dec };
  }
}
const decTick = (v, dec) => Math.abs(v - Math.round(v)) < 1e-9 ? 0 : dec; // 65 en vez de 65,0
function dibujarGf(el, c) {
  c._marca = null;
  const W = Math.round(el.clientWidth) || 320, H = c.alto || 176, mini = !!c.mini, bar = c.tipo === 'barras', pts = c.pts, fijos = bar ? pts : pts.filter(x => !x.parcial);
  const fmt = c.fmt || ((v, d) => d == null ? kg(Math.round(v * 10) / 10) : v.toFixed(d).replace('.', ',')), val = x => x.t != null ? x.t : x.v;
  const vals = pts.flatMap(x => x.v == null ? [] : x.t != null ? [x.v, x.t] : [x.v]);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if (bar && c.meta) mx = Math.max(mx, c.meta * 1.2);
  const pad = bar ? 0 : Math.max((mx - mn) * 0.18, c.margen || Math.abs(mx) * 0.01 || 1);
  const lo = bar || c.cero ? 0 : mn - pad, hi = bar ? mx * 1.08 : mx + pad, eje = bar || mini ? { t: [], dec: 0 } : ejeGf(lo, hi);
  const izq = bar || mini ? 0 : Math.ceil(6 + 7 * Math.max(...eje.t.map(v => fmt(v, decTick(v, eje.dec)).length))), der = mini ? 4 : bar ? 46 : 12;
  const arr = mini ? 4 : c.mejor ? 34 : bar ? 14 : 12, aba = mini ? 4 : 26, ph = H - arr - aba, base = arr + ph;
  const Y = v => arr + (hi - v) / (hi - lo) * ph;
  const f0 = pts[0].f, dx = Math.max(1, diasEntre(f0, pts[pts.length - 1].f)), xa = izq + 6, xb = W - der - 6;
  const X = bar ? (_, i) => izq + (W - der - izq) / pts.length * (i + 0.5) : f => xa + diasEntre(f0, f) / dx * (xb - xa);
  const xs = bar ? pts.map((x, i) => X(x, i)) : pts.map(x => X(x.f)), id = el.id;
  // Degradados del color del dato: línea (se enciende hacia el final), área (se apaga hacia abajo) y barras; y el brillo de la línea
  const stop = (o, op) => `<stop offset="${o}" style="stop-color:var(--gc)" stop-opacity="${op}"/>`;
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${id}g">${stop(0, .45)}${stop(1, 1)}</linearGradient>
    <linearGradient id="${id}a" x1="0" x2="0" y1="0" y2="1">${stop(0, mini ? .3 : .34)}${stop(1, 0)}</linearGradient><linearGradient id="${id}b" x1="0" x2="0" y1="0" y2="1">${stop(0, 1)}${stop(1, .5)}</linearGradient>
    <filter id="${id}f" x="-5%" y="-40%" width="110%" height="180%"><feGaussianBlur stdDeviation="3"/></filter></defs>`;
  if (!mini) s += eje.t.map(v => `<line class="gf-grid" x1="${izq}" x2="${W - der}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="gf-y" x="0" y="${(Y(v) + 4).toFixed(1)}">${fmt(v, decTick(v, eje.dec))}</text>`).join('');
  let marca = null;
  if (bar) {
    s += `<line class="gf-grid" x1="0" x2="${W - der}" y1="${base}" y2="${base}"/>`;
    const slot = (W - der) / pts.length, bw = Math.min(30, slot * 0.6);
    pts.forEach((x, i) => {
      const cx = xs[i], h = x.v ? Math.max(3, base - Y(x.v)) : 0, y = base - h, r = Math.min(7, h), x0 = cx - bw / 2;
      if (h) s += `<path class="gf-bar ${x.est || ''}" fill="url(#${id}b)" style="--i:${i}" d="M${x0},${base}V${y + r}Q${x0},${y} ${x0 + r},${y}H${x0 + bw - r}Q${x0 + bw},${y} ${x0 + bw},${y + r}V${base}Z"/>`;
      else s += `<circle class="gf-vacio-p" cx="${cx}" cy="${base - 3}" r="2"/>`;
      s += `<text class="gf-x ${x.est === 'hoy' ? 'hoy' : ''}" x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle">${x.etq || ''}</text>`;
    });
    if (c.meta) s += `<line class="gf-meta-l" x1="0" x2="${W - der + 6}" y1="${Y(c.meta).toFixed(1)}" y2="${Y(c.meta).toFixed(1)}"/>`;
  } else {
    const F = fijos.map(x => [X(x.f), Y(val(x))]);
    if (!mini) { // fechas: primera, la del medio y última
      const et = c.etq || fcorta, med = fMenos(pts[pts.length - 1].f, Math.round(dx / 2));
      s += `<text class="gf-x" x="${izq}" y="${H - 7}">${et(f0)}</text><text class="gf-x" x="${W - der}" y="${H - 7}" text-anchor="end">${et(pts[pts.length - 1].f)}</text>`;
      if (dx >= 12 && !c.sinMedio) s += `<text class="gf-x" x="${X(med).toFixed(1)}" y="${H - 7}" text-anchor="middle">${et(med)}</text>`;
    }
    if (F.length > 1) {
      const d = curvaGf(F);
      if (c.area !== false) s += `<path class="gf-area" d="${d}L${F[F.length - 1][0].toFixed(1)},${base}L${F[0][0].toFixed(1)},${base}Z" fill="url(#${id}a)"/>`;
      s += `${mini ? '' : `<path class="gf-brillo" d="${d}" stroke="url(#${id}g)" filter="url(#${id}f)"/>`}<path class="gf-linea" id="${id}l" d="${d}" stroke="url(#${id}g)"/>`;
    }
    const tienePuntos = pts.some(x => x.t != null);
    if (!mini && tienePuntos) s += pts.filter(x => x.v != null).map(x => `<circle class="gf-raw" cx="${X(x.f).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${pts.length > 40 ? 2 : 2.5}"/>`).join('');
    else if (!mini && fijos.length <= 12) s += F.map(q => `<circle class="gf-pt" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3.4"/>`).join('');
    pts.filter(x => x.parcial).forEach(x => { s += `<circle class="gf-parc" cx="${X(x.f).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="4"/>`; });
    if (c.mejor && fijos.length > 2) { let k = 0; fijos.forEach((x, i) => { if (c.mejor === 'max' ? val(x) >= val(fijos[k]) : val(x) <= val(fijos[k])) k = i; }); marca = k; }
    if (F.length && marca !== F.length - 1) s += `${mini ? '' : `<circle class="gf-halo" cx="${F[F.length - 1][0].toFixed(1)}" cy="${F[F.length - 1][1].toFixed(1)}" r="9"/>`}<circle class="gf-fin" cx="${F[F.length - 1][0].toFixed(1)}" cy="${F[F.length - 1][1].toFixed(1)}" r="${mini ? 3.4 : 4.5}"/>`;
    if (marca != null) s += `<circle class="gf-halo" cx="${F[marca][0].toFixed(1)}" cy="${F[marca][1].toFixed(1)}" r="10"/><circle class="gf-fin" cx="${F[marca][0].toFixed(1)}" cy="${F[marca][1].toFixed(1)}" r="5"/>`;
    if (marca != null) c._marca = [F[marca][0], F[marca][1], fmt(val(fijos[marca])) + (c.unidad ? ' ' + c.unidad : '')];
  }
  s += `<line class="gf-cross" y1="${arr - 4}" y2="${base}"/><circle class="gf-sel" r="5.5"/></svg>`;
  if (!mini) s += `<div class="gf-tip"></div>`;
  if (c._marca && !mini) s += `<span class="gf-pill" style="left:${c._marca[0]}px;top:${c._marca[1] - 14}px">${c._marca[2]}</span>`;
  if (bar && c.meta) s += `<span class="gf-meta" style="top:${Y(c.meta) - 11}px">${fmt(c.meta)}</span>`;
  el.innerHTML = s; el.classList.add('hecho');
  const lin = $('.gf-linea', el); if (lin) el.style.setProperty('--L', Math.ceil(lin.getTotalLength() + 2));
  const pill = $('.gf-pill', el); // dentro del ancho: se corre si se sale
  if (pill) { const w = pill.offsetWidth, x = Math.max(0, Math.min(W - w, c._marca[0] - w / 2)); pill.style.left = x + 'px'; }
  if (c.aria !== false) el.setAttribute('aria-label', `${c.titulo || 'Gráfica'}: de ${fmt(val(pts[0]))} a ${fmt(val(pts[pts.length - 1]))} ${c.unidad || ''}`.trim());
  // Valor al tocar o arrastrar (un dedo en horizontal; en vertical sigue el scroll)
  if (mini || el._gfOn) return; el._gfOn = true;
  let ocultar = 0;
  const mostrar = ev => {
    clearTimeout(ocultar);
    const r = el.getBoundingClientRect(), px = ev.clientX - r.left, k = xs.reduce((b, x, i) => Math.abs(x - px) < Math.abs(xs[b] - px) ? i : b, 0), p = pts[k];
    if (p.v == null) return;
    const tip = $('.gf-tip', el), q = (c.tip ? c.tip(p) : [fmt(p.v) + (c.unidad ? ' ' + c.unidad : ''), (c.etq || fcorta)(p.f)]), cy = bar ? Y(p.v) : Y(val(p));
    tip.innerHTML = `<b>${q[0]}</b><span>${q[1]}</span>`; el.classList.add('sel');
    const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - w, xs[k] - w / 2)) + 'px';
    const cr = $('.gf-cross', el), sl = $('.gf-sel', el);
    cr.setAttribute('x1', xs[k]); cr.setAttribute('x2', xs[k]); sl.setAttribute('cx', xs[k]); sl.setAttribute('cy', cy);
  };
  const quitar = (ms = 0) => { clearTimeout(ocultar); ocultar = setTimeout(() => el.classList.remove('sel'), ms); };
  el.addEventListener('pointerdown', e => { mostrar(e); });
  el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons || el.classList.contains('sel')) mostrar(e); });
  el.addEventListener('pointerup', e => quitar(e.pointerType === 'mouse' ? 1200 : 1800));
  el.addEventListener('pointercancel', () => quitar(0));
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') quitar(0); });
}
function cablearGraficas(raiz) {
  Object.keys(GF).forEach(k => { if (!document.getElementById(k)) delete GF[k]; });
  $$('.gf', raiz || document).forEach(el => { if (GF[el.id] && !el.classList.contains('hecho')) dibujarGf(el, GF[el.id]); });
}
window.addEventListener('resize', () => $$('.gf.hecho').forEach(el => { if (GF[el.id] && Math.abs(el.clientWidth - el.firstChild.getAttribute('width')) > 2) { el.classList.add('sin-anim'); dibujarGf(el, GF[el.id]); } }));

// ---------- Tendencia del peso (gráfica) ----------
// Media móvil exponencial: la línea gorda es tu peso "real" sin los altibajos de agua; los puntos grises, cada pesaje.
function tendenciaPeso() {
  let t = null, f0 = null;
  return pesosTodos().map(x => { t = t == null ? x.kg : t + (1 - Math.pow(0.8, Math.max(1, diasEntre(f0, x.f)))) * (x.kg - t); f0 = x.f; return { f: x.f, kg: x.kg, t }; });
}
let rangoPeso = 90; // días que se ven en la gráfica de peso (0 = todo)
function graficaTendencia() {
  const todo = tendenciaPeso(), l = todo.filter(x => !rangoPeso || x.f > fMenos(hoy(), rangoPeso)), def = (S.perfil || {}).modo === 'definicion';
  if (todo.length < 3) return gfVacio('grafica', 'Pésate un par de veces más', 'Con 3 pesajes ya ves tu tendencia.');
  const sel = `<div class="gf-rango" role="group" aria-label="Periodo">${[[30, '1 mes'], [90, '3 meses'], [0, 'Todo']].map(([d, n]) => `<button data-rg="${d}" class="${d === rangoPeso ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (l.length < 3) return sel + gfVacio('grafica', 'Pocos pesajes en este periodo', 'Prueba con un periodo más largo.');
  return sel + gf({ pts: l.map(x => ({ f: x.f, v: x.kg, t: x.t })), unidad: 'kg', alto: 184, margen: 0.5, mejor: def ? 'min' : null, color: 'var(--ok)', titulo: 'Tendencia del peso', tip: p => [`${kg(p.v)} kg`, `${fcorta(p.f)} · tendencia ${kg(Math.round(p.t * 10) / 10)}`] })
    + `<div class="gf-ley"><span><i style="background:var(--ok)"></i>Tendencia</span><span><i class="p" style="background:var(--ter)"></i>Cada pesaje</span></div>`;
}

// ---------- Cintura ----------
const cinturas = () => (S.cintura || []).slice().sort((a, b) => a.f.localeCompare(b.f));
const diasCintura = () => { const u = cinturas().slice(-1)[0]; return u ? diasEntre(u.f, hoy()) : null; };
function apuntarCintura(luego) {
  const ult = cinturas().slice(-1)[0];
  hoja(`<div class="t2" style="margin-bottom:4px">Cintura</div><p class="mut sm" style="margin-bottom:14px">Cinta a la altura del ombligo, de pie, soltando el aire y sin apretar. Siempre igual y por la mañana.</p>
    <div class="row"><input class="campo sp" id="cw" type="text" inputmode="decimal" autocomplete="off" placeholder="${ult ? kg(ult.cm) : '90'}" style="font-size:22px;font-weight:600;text-align:center"><span class="t3">cm</span></div>
    <button class="btn pri" id="cwok" style="margin-top:14px">Guardar</button>`, luego, sh => {
    const i = $('#cw', sh); setTimeout(() => i.focus(), 250);
    $('#cwok', sh).onclick = () => { const v = +leerNum(i.value); if (!(v >= 40 && v <= 200)) { toast('Pon una medida válida'); return; }
      S.cintura = (S.cintura || []).filter(x => x.f !== hoy()).concat({ f: hoy(), cm: Math.round(v * 10) / 10 }).slice(-200); guardar(); cerrarHoja(); toast(`Cintura apuntada: ${kg(v)} cm`); };
  });
}
function seccionCintura() {
  const l = cinturas(), u = l[l.length - 1], d = diasCintura();
  let h = `<div class="card cint-w">${etiquetaWidget('var(--lila)', 'regla', 'Cintura', `<button class="mini${d === null || d >= 7 ? ' toca' : ''}" id="cuCint">${ic('mas', 14)}Apuntar</button>`)}`;
  if (!u) return h + `<div class="ws" style="margin-top:10px">La mejor pista de que baja la tripa. Mídela una vez por semana con una cinta, a la altura del ombligo.</div></div>`;
  const hace4 = l.filter(x => x.f <= fMenos(u.f, 21)).slice(-1)[0], ref = hace4 || l[0], dif = Math.round((u.cm - ref.cm) * 10) / 10;
  h += `<div class="row" style="align-items:flex-end"><div class="sp"><div class="wn">${kg(u.cm)}<small>cm</small></div><div class="ws">${d === 0 ? 'Medida hoy' : `Hace ${d} ${d === 1 ? 'día' : 'días'}`}${l.length > 1 ? ` · ${l.length} medidas` : ''}</div></div>
    ${l.length > 1 ? `<div style="text-align:right">${dif ? delta(dif, 'cm', true) : '<span class="delta neu">igual</span>'}<div class="t-ter xs" style="margin-top:4px">desde el ${fcorta(ref.f)}</div></div>` : ''}</div>`;
  h += l.length > 2 ? gf({ pts: l.slice(-20).map(x => ({ f: x.f, v: x.cm })), unidad: 'cm', alto: 148, margen: 0.6, mejor: 'min', color: 'var(--lila)', titulo: 'Cintura' }) : `<div class="gf-nota">Con la tercera medida verás la curva.</div>`;
  return h + '</div>';
}

// ---------- Comidas habituales: "lo de siempre" sin IA ----------
const habituales = () => S.habituales || [];
const mismoNombre = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const esHabitual = c => habituales().some(h => mismoNombre(h.n, c.n));
function guardarHabitual(c) {
  const viejo = habituales().find(h => mismoNombre(h.n, c.n));
  S.habituales = habituales().filter(h => h !== viejo).concat({ id: viejo ? viejo.id : 'h' + Date.now(), n: c.n, t: c.t, kcal: +c.kcal || 0, p: +c.p || 0, carb: +c.carb || 0, grasa: +c.grasa || 0, foto: c.foto || '', usos: viejo ? viejo.usos || 0 : 0 }).slice(-30);
}
const quitarHabitual = n => { S.habituales = habituales().filter(h => !mismoNombre(h.n, n)); };
const RACIONES = [[0.5, '½'], [1, '1'], [1.5, '1½'], [2, '2']];
function filaHabituales(momento) {
  const l = habituales().slice().sort((a, b) => (b.t === momento) - (a.t === momento) || (b.usos || 0) - (a.usos || 0));
  if (!l.length) return '';
  return `<div class="hab"><div class="row" style="margin-bottom:8px"><span class="t4 sp">Lo de siempre</span><span class="t-ter xs">Un toque y listo</span></div>
    <div class="hab-fila">${l.map(h => `<div class="hab-chip"><button class="hab-go" data-hab="${esc(h.id)}">${h.foto ? `<img src="${esc(h.foto)}" alt="">` : `<span class="ph">${ic('estrella', 14)}</span>`}<span class="sp"><b>${esc(h.n)}</b><span>${miles(h.kcal)} kcal · P ${esc(h.p)}</span></span></button><button class="hab-rac" data-habr="${esc(h.id)}" aria-label="Elegir ración de ${esc(h.n)}">×1</button></div>`).join('')}</div><div id="habSel"></div></div>`;
}
// El único camino para apuntar una habitual (hoja de añadir e Inicio): la comida con su foto y su hora, y un uso más
function apuntarHabitual(h, r, m, fecha) {
  const q = v => Math.round(v * r), et = r === 1 ? '' : ` (${RACIONES.find(x => x[0] === r)[1]})`;
  const c = { n: h.n + et, t: m, kcal: q(h.kcal), p: q(h.p), carb: q(h.carb), grasa: q(h.grasa), foto: h.foto || undefined, h: fecha === hoy() ? new Date().toTimeString().slice(0, 5) : HORA_MOMENTO[m] || '14:00' };
  S.comidas = S.comidas || {}; (S.comidas[fecha] = S.comidas[fecha] || []).push(c);
  h.usos = (h.usos || 0) + 1; guardar(); return c;
}
// Apuntar de un toque, con Deshacer (Inicio y hoja de añadir)
function apuntarConDeshacer(h, r, m, fecha) {
  const usos = h.usos, c = apuntarHabitual(h, r, m, fecha);
  avisoDeshacerPend(`Apuntado en ${nombreMomento(m).toLowerCase()}: ${c.n}`, () => {
    const l = S.comidas[fecha] || [], i = l.indexOf(c); if (i < 0) return;
    l.splice(i, 1); h.usos = usos; guardar(); render();
  });
}
// Tocar el chip apunta una ración; "×1" abre el panel para elegir otra o quitarla de habituales
function cablearHabituales(sh, momento, fecha) {
  const buscar = id => habituales().find(x => x.id === id);
  const apuntar = (h, r) => { apuntarConDeshacer(h, r, momento(), fecha); cerrarHoja(); };
  $$('[data-hab]', sh).forEach(b => b.onclick = () => { const h = buscar(b.dataset.hab); if (h) apuntar(h, 1); });
  $$('[data-habr]', sh).forEach(b => b.onclick = () => {
    const h = buscar(b.dataset.habr), chip = b.parentElement; if (!h) return;
    $$('.hab-chip', sh).forEach(x => x.classList.toggle('on', x === chip));
    let r = 1;
    const pintar = () => {
      const q = v => Math.round(v * r);
      $('#habSel', sh).innerHTML = `<div class="hab-panel"><div class="row"><div class="sp"><div class="t4">${esc(h.n)}</div><div class="xs mut" style="margin-top:2px">${miles(q(h.kcal))} kcal · <span style="color:var(--prot)">P ${q(h.p)}</span> · <span style="color:var(--carb)">C ${q(h.carb)}</span> · <span style="color:var(--grasa)">G ${q(h.grasa)}</span></div></div>
        <button class="icono" id="habQuita" aria-label="Quitar de habituales" style="width:32px;height:32px">${ic('basura', 15)}</button></div>
        <div class="row" style="margin-top:12px;gap:10px"><span class="xs mut">Ración</span><div class="tabs sp" style="margin:0">${RACIONES.map(([v, t]) => `<button class="${v === r ? 'on' : ''}" data-rac="${v}">${t}</button>`).join('')}</div></div>
        <button class="btn pri" id="habOk" style="margin-top:12px">${ic('check', 18)}${textoGuardarEn(momento(), fecha).replace('Guardar', 'Apuntar')}</button></div>`;
      $$('[data-rac]', sh).forEach(x => x.onclick = () => { r = +x.dataset.rac; pintar(); });
      $('#habQuita', sh).onclick = async () => { if (!await confirmar(`¿Quitar «${h.n}» de habituales?`, '', 'Quitar')) return; quitarHabitual(h.n); guardar(); chip.remove(); $('#habSel', sh).innerHTML = ''; toast('Quitada de habituales'); };
      $('#habOk', sh).onclick = () => apuntar(h, r);
      setTimeout(() => $('#habSel', sh).scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
    };
    pintar();
  });
}
// Interruptor "Guardar como habitual" (resultado de la IA y hoja de editar)
const interruptorHabitual = (on, attr) => `<label class="hab-check"><input type="checkbox" ${attr} ${on ? 'checked' : ''}><span class="hab-sw"></span><span class="sp">Guardar como habitual<span class="t-ter xs" style="display:block">Sale arriba al añadir comida, sin IA</span></span></label>`;

// ---------- Editar una comida guardada ----------
function editarComida(fecha, i, luego) {
  const c = ((S.comidas || {})[fecha] || [])[i]; if (!c) return;
  let t = momentoDe(c);
  // Cada cifra con su color de dato (kcal lima, proteína azul, carbos ámbar, grasa rosa)
  const campo = (k, n, v, col, u) => `<label class="ec-c" style="--c:${col}"><span class="ec-l"><i></i>${n}</span><span class="ec-v"><input class="campo" data-ec="${k}" type="text" inputmode="decimal" autocomplete="off" value="${esc(verNum(v || 0))}" aria-label="${n} (${u})"><small>${u}</small></span></label>`;
  hoja(`<div class="ec-cab">${c.foto ? `<img class="ec-img" src="${esc(c.foto)}" alt="">` : `<span class="ec-img ph ${esc(t)}">${esc((c.n || '?').trim().charAt(0).toUpperCase())}</span>`}<div class="sp"><div class="eyebrow">Editar comida${fecha !== hoy() ? ` · ${esc(fbonita(fecha))}` : ''}</div>
    <input class="campo ec-n" id="ecN" value="${esc(c.n)}" autocomplete="off" aria-label="Nombre"></div></div>
    ${selectorMomento(t, 'data-em')}
    <div class="ec-grid">${campo('kcal', 'Calorías', c.kcal, 'var(--acc)', 'kcal')}${campo('p', 'Proteína', c.p, 'var(--azul)', 'g')}${campo('carb', 'Carbos', c.carb, 'var(--ambar)', 'g')}${campo('grasa', 'Grasa', c.grasa, 'var(--rosa)', 'g')}</div>
    <div style="margin-top:14px">${interruptorHabitual(esHabitual(c), 'id="ecHab"')}</div>
    <div class="row" style="margin-top:16px;gap:8px"><button class="btn peligro sp" id="ecDel">${ic('basura', 17)}Borrar</button><button class="btn pri sp" id="ecOk" style="margin:0">Guardar</button></div>`, luego, sh => {
    $$('[data-em]', sh).forEach(b => b.onclick = () => { t = b.dataset.em; marcarMomento(sh, 'data-em', b); });
    $('#ecDel', sh).onclick = async () => { if (!await confirmar('¿Borrar esta comida?')) return; borrarComida(fecha, i); cerrarHoja(); toast('Comida borrada'); };
    $('#ecOk', sh).onclick = () => {
      const v = {}; let mal = false;
      $$('[data-ec]', sh).forEach(x => { const n = +leerNum(x.value || '0'); if (!Number.isFinite(n) || n < 0 || n > 9999) mal = true; else v[x.dataset.ec] = Math.round(n); });
      if (mal) { toast('Revisa los números'); return; }
      const n = $('#ecN', sh).value.trim() || c.n, antes = c.n;
      Object.assign(c, v, { n, t });
      const hab = $('#ecHab', sh).checked;
      if (hab) { if (!mismoNombre(antes, n)) quitarHabitual(antes); guardarHabitual(c); } else if (esHabitual({ n: antes })) quitarHabitual(antes);
      guardar(); cerrarHoja(); toast('Comida guardada');
    };
  });
}

// ---------- Para el entrenador IA (una línea cada uno) ----------
function iaGasto() { const g = gastoReal(); return g.real ? `${g.v} kcal/día calculado con ${g.n} días de comida apuntada y ${g.pesajes} pesajes (come de media ${g.comido} kcal, peso ${kg(Math.round(g.kgSem * 100) / 100)} kg/sem${g.ajPasos ? `, ajuste por pasos ${g.ajPasos} kcal` : ''}). El objetivo de kcal ya se ajusta solo a esto.` : `aún sin datos suficientes (${g.n} días de comida válidos, ${g.pesajes} pesajes en 28 días); se usa la fórmula ${g.formula} kcal.`; }
function iaRitmo() { const r = ritmoPeso(); return r ? `${kg(Math.round(r.kgSem * 100) / 100)} kg/sem (${kg(Math.round(r.p * 100) / 100)} % del peso por semana, media 7 días vs 7 anteriores) → ${{ verde: 'buen ritmo', ambar: 'lento', rojo: 'demasiado rápido, riesgo de perder músculo', neutro: 'sin semáforo (no está en Perder grasa)' }[r.nivel]}.` : 'sin pesajes suficientes en las 2 últimas semanas.'; }
function iaCintura() { const l = cinturas(); return l.length ? l.slice(-8).map(x => `${x.f} ${x.cm} cm`).join(', ') : 'sin medidas.'; }
function iaFuerza() { const fz = fuerzaMantenida(); return fz ? `media ${kg(Math.round(fz.m * 10) / 10)} % (${fz.nivel}): ` + fz.l.map(x => `${ej(x.id).nombre} ${Math.round(x.antes)}→${Math.round(x.ahora)} kg 1RM est.`).join('; ') : 'aún sin datos para comparar (hacen falta entrenos de hace 4-6 semanas y de las 2 últimas).'; }
