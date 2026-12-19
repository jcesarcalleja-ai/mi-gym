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
// Ventana: los 28 días anteriores a hoy (hoy está a medias). Solo cuentan los días con la comida apuntada de verdad
// (2 comidas o más y 1000 kcal o más): un día sin apuntar no es un día de ayuno. El peso, por la pendiente de todos
// los pesajes (filtra los altibajos de agua). Gasto = lo comido − lo que cambia el peso × 7700 kcal/kg.
// Con pocos días se mezcla con la fórmula; desde 21 días, solo tus datos. Si esta semana andas más o menos que
// en la ventana, se corrige por pasos.
function gastoReal() {
  const f = hoy(), ini = fMenos(f, 28), formula = tmb().v * 1.55, dias = [];
  for (let i = 28; i >= 1; i--) { const l = (S.comidas || {})[fMenos(f, i)] || [], s = sumar(l); if (l.length >= 2 && s.kcal >= 1000) dias.push(s.kcal); }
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
// Media de los pesajes de los últimos 7 días frente a la de los 7 anteriores, en % del peso por semana.
function ritmoPeso() {
  const f = hoy(), ps = pesosTodos();
  const ventana = (a, b) => { const l = ps.filter(x => x.f > fMenos(f, a) && x.f <= fMenos(f, b)).map(x => x.kg); return l.length ? { m: media(l), n: l.length } : null; };
  const m1 = ventana(7, 0), m0 = ventana(14, 7);
  if (!m1 || !m0 || m1.n + m0.n < 3) return null;
  const kgSem = m1.m - m0.m, p = kgSem / m0.m * 100, def = (S.perfil || {}).modo === 'definicion';
  const nivel = !def ? 'neutro' : -p > 1 ? 'rojo' : -p >= 0.3 ? 'verde' : 'ambar';
  const frase = { rojo: 'Muy rápido: puedes perder músculo. Come algo más.', verde: 'Buen ritmo: fuera grasa, el músculo se queda.', ambar: p > 0 ? 'Estás subiendo. Revisa lo que apuntas.' : 'Vas lento. Si sigue así otra semana, ajusta.', neutro: p > 0 ? 'Subiendo' : 'Bajando' }[nivel];
  return { kgSem, p, nivel, frase };
}
const textoRitmo = r => `${r.kgSem < 0 ? 'Bajas' : r.kgSem > 0 ? 'Subes' : 'Mantienes'} ${pct1(r.p)} %/sem`;
function filaRitmo(margen) {
  const r = ritmoPeso();
  if (!r) return `<div class="ritmo neutro" style="${margen || ''}"><i class="sem"></i><span class="sp"><b>Ritmo semanal</b><span>Pésate 2-3 veces por semana y lo verás aquí</span></span></div>`;
  return `<div class="ritmo ${r.nivel}" style="${margen || ''}"><i class="sem"></i><span class="sp"><b>${textoRitmo(r)} <small>(${signo(r.kgSem)}${pct1(r.kgSem)} kg)</small></b><span>${r.frase}</span></span></div>`;
}

// ---------- ¿Mantengo la fuerza? ----------
// Mejor 1RM estimado de las máquinas principales (las de descanso ≥ 2 min del plan) en las últimas 2 semanas
// frente a hace 4-6 semanas. ±2 % se considera igual.
function fuerzaMantenida() {
  const f = hoy(), r0 = fMenos(f, 14), a0 = fMenos(f, 42), a1 = fMenos(f, 28);
  const pesados = new Set(S.rutina.flatMap(d => d.ejercicios.filter(x => x.d >= 120).map(x => x.ej)));
  let l = Object.entries(S.logs).map(([id, ls]) => {
    const mejor = (a, b) => ls.filter(x => x.fecha > a && x.fecha <= b).flatMap(x => x.sets).reduce((m, s) => Math.max(m, e1(s)), 0);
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
function tarjetaFuerza() {
  const fz = fuerzaMantenida(), logs = Object.values(S.logs).flat();
  if (!fz) {
    if (!logs.length) return '';
    const prim = logs.map(x => x.fecha).sort()[0], faltan = Math.max(1, 28 - diasEntre(prim, hoy()));
    return `<div class="card fz"><div class="row" style="gap:10px"><span class="icono">${ic('trofeo', 17)}</span><div class="sp"><div class="t3">¿Mantienes la fuerza?</div><div class="mut xs">${diasEntre(prim, hoy()) < 28 ? `En ${faltan} ${faltan === 1 ? 'día' : 'días'} lo comparo con tus primeras semanas` : 'Repite tus máquinas principales para poder compararlas'}</div></div></div></div>`;
  }
  const [icono] = flecha(fz.m);
  return `<div class="card fz ${fz.nivel}"><div class="row" style="gap:10px;align-items:flex-start"><span class="fz-ic">${ic(icono, 18)}</span><div class="sp"><div class="eyebrow">¿Mantienes la fuerza?</div><div class="t3" style="margin-top:2px">${fz.nivel === 'verde' ? (fz.m > 2 ? 'Más fuerte' : 'Sí, la mantienes') : fz.nivel === 'ambar' ? 'Bajando un poco' : 'Estás perdiendo fuerza'} <span class="fz-pct">${signo(fz.m)}${pct1(fz.m)} %</span></div><div class="mut xs" style="margin-top:2px">${fz.frase}</div></div></div>
    <div class="fz-l">${fz.l.map(x => { const [i, c] = flecha(x.d); return `<button class="fz-it" data-info="${esc(x.id)}"><span class="sp">${esc(ej(x.id).nombre)}</span><span class="t-ter xs">${kg(Math.round(x.antes))} → <b>${kg(Math.round(x.ahora))}</b> kg</span><span class="fz-d ${c}">${ic(i, 12)}${c === 'igual' ? signo(x.d) : ''}${pct1(x.d)}%</span></button>`; }).join('')}</div>
    <div class="mut xs" style="margin-top:10px">Máximo a 1 rep estimado: últimas 2 semanas frente a hace 4-6.</div>${filaRitmo('margin-top:12px')}</div>`;
}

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

// ---------- Tendencia del peso (gráfica) ----------
// Media móvil exponencial: la línea gorda es tu peso "real" sin los altibajos de agua; los puntos, cada pesaje.
function tendenciaPeso() {
  let t = null, f0 = null;
  return pesosTodos().map(x => { t = t == null ? x.kg : t + (1 - Math.pow(0.8, Math.max(1, diasEntre(f0, x.f)))) * (x.kg - t); f0 = x.f; return { f: x.f, kg: x.kg, t }; });
}
function graficaLinea(pts, opc) { // pts: [{f, v, t?}] ordenados; dibuja puntos (v) y línea (t o v)
  if (pts.length < 2) return '';
  const W = 320, H = opc.alto || 110, f0 = pts[0].f, dx = Math.max(1, diasEntre(f0, pts[pts.length - 1].f));
  const vs = pts.flatMap(p => [p.v, p.t ?? p.v]), mn = Math.min(...vs) - opc.margen, mx = Math.max(...vs) + opc.margen;
  const X = f => 10 + diasEntre(f0, f) / dx * (W - 54), Y = v => 10 + (mx - v) / (mx - mn) * (H - 28);
  const linea = pts.map(p => `${X(p.f).toFixed(1)},${Y(p.t ?? p.v).toFixed(1)}`).join(' '), u = pts[pts.length - 1];
  return `<svg class="g-linea" viewBox="0 0 ${W} ${H}" style="height:${H}px" role="img" aria-label="${opc.titulo}">
    ${[mx - opc.margen, mn + opc.margen].map(v => `<line x1="10" x2="${W - 44}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--sep)" stroke-dasharray="3 4"/><text x="${W - 36}" y="${Y(v) + 4}" fill="var(--ter)" font-size="11">${kg(Math.round(v * 10) / 10)}</text>`).join('')}
    ${pts.some(p => p.t != null) ? pts.map(p => `<circle cx="${X(p.f)}" cy="${Y(p.v)}" r="2.6" fill="var(--ter)"/>`).join('') : ''}
    <polyline fill="none" stroke="var(--acc)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${linea}"/>
    <circle cx="${X(u.f)}" cy="${Y(u.t ?? u.v)}" r="4.5" fill="var(--acc)" stroke="var(--bg)" stroke-width="2"/>
    <text x="10" y="${H - 2}" fill="var(--ter)" font-size="11">${fcorta(f0)}</text><text x="${W - 44}" y="${H - 2}" fill="var(--ter)" font-size="11" text-anchor="end">${fcorta(u.f)}</text></svg>`;
}
function graficaTendencia() {
  const l = tendenciaPeso().filter(x => x.f > fMenos(hoy(), 56));
  if (l.length < 2) return '';
  return graficaLinea(l.map(x => ({ f: x.f, v: x.kg, t: x.t })), { margen: 0.3, titulo: 'Tendencia del peso' })
    + `<div class="row xs mut" style="gap:14px;margin-top:6px"><span><i class="punto" style="background:var(--acc)"></i>Tendencia</span><span><i class="punto" style="background:var(--ter)"></i>Cada pesaje</span></div>`;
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
  let h = `<div class="sec"><span class="t2">Cintura</span><button class="mini ${d === null || d >= 7 ? 'l' : ''}" id="cuCint">${ic('mas', 14)}Apuntar</button></div><div class="card">`;
  if (!u) return h + `<div class="row" style="gap:12px"><span class="icono">${ic('regla', 18)}</span><div class="sp mut sm">La mejor pista de que baja la tripa. Mídela una vez por semana con una cinta.</div></div></div>`;
  const hace4 = l.filter(x => x.f <= fMenos(u.f, 21)).slice(-1)[0], ref = hace4 || l[0], dif = Math.round((u.cm - ref.cm) * 10) / 10;
  h += `<div class="row"><div class="sp"><div class="peso" style="text-align:left;font-size:26px">${kg(u.cm)}<small>cm</small></div><div class="mut xs">${d === 0 ? 'Medida hoy' : `Hace ${d} ${d === 1 ? 'día' : 'días'}`}${l.length > 1 ? ` · ${l.length} medidas` : ''}</div></div>
    ${l.length > 1 ? `<div style="text-align:right">${dif ? delta(dif, 'cm', true) : '<span class="delta" style="color:var(--sec);background:var(--s2)">igual</span>'}<div class="mut xs" style="margin-top:4px">desde el ${fcorta(ref.f)}</div></div>` : ''}</div>`;
  h += l.length > 1 ? graficaLinea(l.slice(-20).map(x => ({ f: x.f, v: x.cm })), { margen: 0.5, alto: 90, titulo: 'Cintura' }) : `<div class="mut xs" style="margin-top:10px">Con la segunda medida verás la tendencia.</div>`;
  return h + '</div>';
}

// ---------- Inicio: ritmo y cintura en "Tu cuerpo" ----------
function filaRitmoInicio() {
  const c = cinturas(), u = c[c.length - 1];
  return `${filaRitmo('margin-top:12px')}${u ? `<div class="row xs mut" style="margin-top:8px;justify-content:space-between"><span>Cintura: <b style="color:var(--txt)">${kg(u.cm)} cm</b>${c.length > 1 ? ` (${signo(u.cm - c[0].cm)}${kg(Math.abs(Math.round((u.cm - c[0].cm) * 10) / 10))} desde el inicio)` : ''}</span></div>` : ''}`;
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
  return `<div class="hab"><div class="row" style="margin-bottom:8px"><span class="t3 sp" style="font-size:14px">Lo de siempre</span><span class="t-ter xs">Un toque y listo</span></div>
    <div class="hab-fila">${l.map(h => `<button class="hab-chip" data-hab="${esc(h.id)}">${h.foto ? `<img src="${h.foto}" alt="">` : `<span class="ph">${ic('estrella', 14)}</span>`}<span class="sp"><b>${esc(h.n)}</b><span>${h.kcal} kcal · P ${h.p}</span></span></button>`).join('')}</div><div id="habSel"></div></div>`;
}
function cablearHabituales(sh, momento, fecha, luego) {
  $$('[data-hab]', sh).forEach(b => b.onclick = () => {
    const h = habituales().find(x => x.id === b.dataset.hab); if (!h) return;
    $$('[data-hab]', sh).forEach(x => x.classList.toggle('on', x === b));
    let r = 1;
    const pintar = () => {
      const q = v => Math.round(v * r);
      $('#habSel', sh).innerHTML = `<div class="hab-panel"><div class="row"><div class="sp"><div class="t3" style="font-size:15px">${esc(h.n)}</div><div class="xs mut" style="margin-top:2px">${q(h.kcal)} kcal · <span style="color:var(--prot)">P ${q(h.p)}</span> · <span style="color:var(--carb)">C ${q(h.carb)}</span> · <span style="color:var(--grasa)">G ${q(h.grasa)}</span></div></div>
        <button class="icono" id="habQuita" aria-label="Quitar de habituales" style="width:32px;height:32px">${ic('basura', 15)}</button></div>
        <div class="row" style="margin-top:12px;gap:10px"><span class="xs mut">Ración</span><div class="tabs sp" style="margin:0">${RACIONES.map(([v, t]) => `<button class="${v === r ? 'on' : ''}" data-rac="${v}">${t}</button>`).join('')}</div></div>
        <button class="btn pri" id="habOk" style="margin-top:12px">${ic('check', 18)}${textoGuardarEn(momento(), fecha).replace('Guardar', 'Apuntar')}</button></div>`;
      $$('[data-rac]', sh).forEach(x => x.onclick = () => { r = +x.dataset.rac; pintar(); });
      $('#habQuita', sh).onclick = () => { if (!confirm(`¿Quitar «${h.n}» de habituales?`)) return; quitarHabitual(h.n); guardar(); b.remove(); $('#habSel', sh).innerHTML = ''; toast('Quitada de habituales'); };
      $('#habOk', sh).onclick = () => {
        const m = momento(), et = RACIONES.find(x => x[0] === r)[1];
        S.comidas = S.comidas || {};
        (S.comidas[fecha] = S.comidas[fecha] || []).push({ n: r === 1 ? h.n : `${h.n} (${et})`, t: m, kcal: q(h.kcal), p: q(h.p), carb: q(h.carb), grasa: q(h.grasa), foto: h.foto || undefined, h: fecha === hoy() ? new Date().toTimeString().slice(0, 5) : HORA_MOMENTO[m] || '14:00' });
        h.usos = (h.usos || 0) + 1; guardar(); cerrarHoja(); toast(`${nombreMomento(m)}: +${q(h.kcal)} kcal`);
      };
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
  const campo = (k, n, v) => `<label class="xs mut">${n}<input class="campo" data-ec="${k}" type="text" inputmode="decimal" autocomplete="off" value="${esc(verNum(v || 0))}"></label>`;
  hoja(`<div class="eyebrow">Editar comida${fecha !== hoy() ? ` · ${esc(fbonita(fecha))}` : ''}</div>
    <input class="campo" id="ecN" value="${esc(c.n)}" autocomplete="off" style="margin:8px 0 12px;font-weight:600;font-size:17px">
    <div class="tabs">${MOMENTOS.map(([k, n]) => `<button class="${k === t ? 'on' : ''}" data-em="${k}">${n}</button>`).join('')}</div>
    <div class="grid-ej">${campo('kcal', 'Calorías', c.kcal)}${campo('p', 'Proteína (g)', c.p)}${campo('carb', 'Carbohidratos (g)', c.carb)}${campo('grasa', 'Grasa (g)', c.grasa)}</div>
    <div style="margin-top:14px">${interruptorHabitual(esHabitual(c), 'id="ecHab"')}</div>
    <div class="row" style="margin-top:14px;gap:8px"><button class="btn sp" id="ecDel" style="color:var(--mal)">${ic('basura', 17)}Borrar</button><button class="btn pri sp" id="ecOk" style="margin:0">Guardar</button></div>`, luego, sh => {
    $$('[data-em]', sh).forEach(b => b.onclick = () => { t = b.dataset.em; $$('[data-em]', sh).forEach(x => x.classList.toggle('on', x === b)); });
    $('#ecDel', sh).onclick = () => { if (!confirm('¿Borrar esta comida?')) return; S.comidas[fecha].splice(i, 1); guardar(); cerrarHoja(); toast('Comida borrada'); };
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
