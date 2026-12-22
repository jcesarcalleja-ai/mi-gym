'use strict';
// ================= Inicio · "Tu día" =================
// El día de un vistazo: nota del día, lo que toca ahora (pesarse o entrenar), cuatro anillos (kcal, proteína, pasos y
// entrenos de la semana) con su leyenda, un consejo calculado aquí mismo (sin IA) y los widgets. Al entrar, render() pone la cascada y llenar() anima anillos,
// barras y cifras (data-cuenta) de ui.js. Solo datos reales: lo que no existe sale como estado vacío que invita a rellenarlo.

// Lo siguiente que toca comer y lo que falta de proteína
function siguienteComida(l, s, o) {
  const h = new Date().getHours(), tiene = k => l.some(c => momentoDe(c) === k);
  const orden = ['desayuno', 'comida', 'cena'];
  return { toca: orden.slice(h < 11 ? 0 : h < 16 ? 1 : 2).find(k => !tiene(k)), fp: Math.round(o.prot - s.p) };
}
// Consejo de una frase con lo que ya sabe la app (al tocarlo se abre el chat)
const PLATO_PROT = { desayuno: 'Un desayuno con huevos o yogur proteico', comida: 'Una comida con pollo, ternera o pescado', cena: 'Una cena con pollo o pescado' };
const AL_MOMENTO = { desayuno: 'al desayuno', comida: 'a la comida', cena: 'a la cena' }, VERBO = { desayuno: 'desayunar', comida: 'comer', cena: 'cenar' };
function consejoDia(l, s, o) {
  const { toca, fp } = siguienteComida(l, s, o), q = Math.round(o.kcal - s.kcal);
  if (!l.length) return `Hoy aún no hay comidas. Hazle una foto ${AL_MOMENTO[toca || 'cena']} y <b>se calcula sola</b>.`;
  if (q < 0) return `Llevas <b>${miles(-q)} kcal de más</b>. Mañana sigue tu plan normal, sin compensar.`;
  if (fp > 0) return `Te faltan <b>${fp} g de proteína</b>. ${toca ? PLATO_PROT[toca] : 'Un yogur proteico o un batido'} y ${toca && toca !== 'cena' ? 'vas bien' : 'cierras el día'}.`;
  if (toca) return `Proteína cumplida. Te quedan <b>${miles(q)} kcal</b> para ${VERBO[toca]}.`;
  return q > 150 ? `Proteína cumplida y <b>${miles(q)} kcal</b> libres. Buen día.` : 'Día clavado: <b>kcal y proteína</b> en su sitio.';
}

// Nota del día (0-100): la media de lo que llevas de cada objetivo de hoy. Lo que no tiene datos no cuenta.
// kcal: lo comido frente al objetivo (pasarte resta el doble) · proteína · pasos (si Salud manda los de hoy) ·
// entrenos: los hechos esta semana frente a tus días de gym que ya han pasado (hoy cuenta si ya has ido).
function notaDia() {
  const f = hoy(), o = objetivos(), l = comidasHoy(), s = sumar(l), x = saludHoy(), meta = META_PASOS();
  const hechos = entrenosSemana(lunes(f)), fui = !!(S.dias[f] && S.dias[f].estado === 'fui');
  // Solo cuentan los días de gym desde que usas la app (con la app recién estrenada, los anteriores no son datos)
  const desde = [...Object.keys(S.dias), ...Object.keys(S.comidas || {}).filter(k => (S.comidas[k] || []).length), ...(S.pesos || []).map(p => p.f)].sort()[0] || f, l0 = +fdate(lunes(f));
  const esperados = diasGym().filter(d => d < diaSem(f) && fstr(new Date(l0 + d * 864e5)) >= desde).length + (fui ? 1 : 0), pasosHoy = x && !x.viejo;
  const partes = [
    { k: 'kcal', n: 'Kcal', c: 'var(--acc)', icono: 'llama', v: l.length ? (s.kcal <= o.kcal ? s.kcal / o.kcal : Math.max(0, 1 - 2 * (s.kcal - o.kcal) / o.kcal)) : null,
      txt: l.length ? `${miles(s.kcal)} de ${miles(o.kcal)}${s.kcal > o.kcal ? ' · te has pasado' : ''}` : 'Sin comidas hoy' },
    { k: 'prot', n: 'Proteína', c: 'var(--azul)', icono: 'rayo', v: l.length ? Math.min(1, s.p / o.prot) : null, txt: l.length ? `${Math.round(s.p)} de ${o.prot} g` : 'Sin comidas hoy' },
    { k: 'pasos', n: 'Pasos', c: 'var(--lila)', icono: 'pasos', v: pasosHoy ? Math.min(1, x.pasos / meta) : null, txt: pasosHoy ? `${miles(x.pasos)} de ${miles(meta)}` : x ? 'Aún no han llegado los de hoy' : 'Salud sin conectar' },
    { k: 'ent', n: 'Entrenos', c: 'var(--fuego)', icono: 'pesa', v: esperados || hechos ? Math.min(1, hechos / Math.max(1, esperados)) : null,
      txt: esperados || hechos ? `${hechos} de ${esperados} hasta hoy` : 'Esta semana aún no tocaba' },
  ];
  const con = partes.filter(p => p.v != null), nota = con.length ? Math.round(con.reduce((a, p) => a + p.v, 0) / con.length * 100) : null;
  return { nota, partes, palabra: nota == null ? 'Sin datos' : nota >= 85 ? 'Muy bien' : nota >= 65 ? 'Bien' : nota >= 40 ? 'A medias' : 'Por empezar' };
}
function hojaNota() {
  const n = notaDia();
  hoja(`<div class="eyebrow">Nota del día</div>
    <div class="nota-h">${anillo(n.nota || 0, 100, 84, 7, 'var(--acc)', `<b>${n.nota == null ? '–' : n.nota}</b>`)}<div class="sp"><div class="t2">${n.palabra}</div>
      <div class="mut sm">${n.nota == null ? 'Apunta una comida o entrena y aquí saldrá tu nota.' : `La media de ${n.partes.filter(p => p.v != null).length === 4 ? 'tus 4 objetivos' : 'lo que hay hoy'}`}</div></div></div>
    <div class="nota-l">${n.partes.map(p => `<div class="nota-f${p.v == null ? ' nc' : ''}" style="--c:${p.c}"><span class="nf-ic">${ic(p.icono, 16)}</span><div class="sp"><div class="row" style="gap:8px"><span class="t4 sp">${p.n}</span>
      <b class="nf-v">${p.v == null ? 'No cuenta' : Math.round(p.v * 100)}</b></div><div class="mut xs">${p.txt}</div>${p.v == null ? '' : `<div class="barra"><i style="width:${Math.round(p.v * 100)}%"></i></div>`}</div></div>`).join('')}</div>
    <p class="nota-como"><b>Cómo se calcula:</b> cada objetivo de hoy puntúa de 0 a 100 según lo que llevas (pasarte de kcal resta) y la nota es la media. Lo que no tiene datos no cuenta.</p>`, null, sh => llenar(sh));
}

// Héroe: cuatro anillos concéntricos con degradado y su icono al inicio del arco
function anillosDia(aros, centro) {
  const R = [140, 118, 96, 74];
  const defs = aros.map((a, i) => `<linearGradient id="hg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${a.c}"/><stop offset="1" style="stop-color:${a.c2}"/></linearGradient>`).join('');
  const pistas = aros.map((a, i) => `<circle cx="150" cy="150" r="${R[i]}" fill="none" style="stroke:${a.c}" stroke-opacity=".14" stroke-width="16"/>`).join('');
  const arcos = aros.map((a, i) => { const C = 2 * Math.PI * R[i], v = Math.max(0, Math.min(1, a.v || 0)); return v ? `<circle cx="150" cy="150" r="${R[i]}" fill="none" stroke="url(#hg${i})" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - v)}" transform="rotate(-90 150 150)" data-ms="1400" data-d="${i * 110}"/>` : ''; }).join('');
  const iconos = aros.map((a, i) => `<svg x="144" y="${150 - R[i] - 6}" width="12" height="12" viewBox="0 0 24 24" fill="none" style="stroke:${(a.v || 0) >= .03 ? 'var(--negro)' : a.c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${IC[a.ic]}</svg>`).join('');
  return `<div class="anillo ini-heroe" role="img" aria-label="${esc(aros.map(a => a.aria).join(', '))}"><svg viewBox="0 0 300 300" aria-hidden="true"><defs>${defs}
    <filter id="hbr" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur in="SourceGraphic" stdDeviation="4.5" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .38 0" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    ${pistas}<g filter="url(#hbr)">${arcos}</g>${iconos}</svg><div class="ini-centro">${centro}</div></div>`;
}

// Descanso o tiempo del entreno en curso (se actualiza cada segundo mientras se ve)
function textoCurso() {
  const a = S.activa; if (!a) return '';
  const tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
  const r = a.descansoFin ? Math.ceil((a.descansoFin - Date.now()) / 1000) : 0;
  if (r > 0) return `Descanso <span class="desc">${Math.floor(r / 60)}:${pad(r % 60)}</span>`;
  return `${he} de ${tot} series · ${Math.max(1, Math.round((Date.now() - a.inicio) / 60000))} min`;
}
// Cambio de peso de la semana: la cifra única vive en progreso.js (la misma en Inicio y Cuerpo)
function cambioPesoSemana() { const c = cambioPeso(); return c ? c.kg : null; }
let tIni = null;
// App recién estrenada: bienvenida con el primer entreno y 3 pasos que se tachan (con animación la primera vez que se cumplen)
function bienvenida(sig) {
  const pasos = [['ent', 'Haz tu primer entreno', false], ['com', 'Haz una foto a una comida', Object.values(S.comidas || {}).some(l => (l || []).length)], ['peso', 'Apunta tu peso', (S.pesos || []).length > 0]];
  let vistos = []; try { vistos = JSON.parse(localStorage.getItem('migym.pasos') || '[]'); } catch (e) {}
  const hechos = pasos.filter(p => p[2]).map(p => p[0]);
  try { localStorage.setItem('migym.pasos', JSON.stringify(hechos)); } catch (e) {}
  return `<div class="card hola"><div class="eyebrow">Hola</div><div class="t2">Tu primer entreno es ${esc(sig.nombre.toLowerCase())}</div>
    <div class="mut">Unos ${minutos(sig)} min · ${sig.ejercicios.length} máquinas</div>
    <button class="btn pri" id="iniHola">Empezar el primero ${ic('der', 18)}</button>
    <div class="pasos-ini">${pasos.map(([k, t, ok]) => `<button class="pi ${ok ? 'ok' : ''} ${ok && !vistos.includes(k) ? 'nuevo' : ''}" data-paso="${k}"><span class="pi-c">${ic('check', 14)}</span><span class="pi-t">${t}</span></button>`).join('')}</div></div>`;
}
const fotoEj = id => { const e = id && ej(id); return e && e.img ? `<div class="ini-foto"><img src="fotos/${esc(e.img)}" alt=""></div>` : ''; };

// Pesarse va arriba por la mañana solo si hace 3 días o más del último pesaje (2-3 veces por semana), y «Hoy no» la quita hasta mañana
const tocaPesarse = () => { const u = pesosTodos().slice(-1)[0]; return new Date().getHours() < 12 && !((S.avisosOcultos || {})[hoy()] || []).includes('peso') && (!u || diasEntre(u.f, hoy()) >= 3); };
const tarjetaPesarse = () => `<section class="card ini-w ancho ini-pesar"><div class="ini-et lima">${ic('bascula', 16)}Pesarte</div>${filaPeso('iniPw')}<button class="btn pri" id="iniPwOk">Guardar</button><button class="mini" id="iniPwNo" style="display:block;margin:10px auto 0">Hoy no</button></section>`;

// Widget de entreno: en curso (con el descanso en directo), hecho hoy o el próximo. toca: es lo que toca ahora (botón principal)
function widgetEntreno(f, dia, sig, nuevo, toca) {
  const meta = (a, b) => `<div class="ini-meta"><span>${ic('reloj', 14)}${a}</span><span>${ic('lista', 14)}${b}</span></div>`;
  if (S.activa) {
    const a = S.activa, tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
    const ya = a.items.find(it => it.sets.some(z => !z.hecho)) || a.items[0];
    return `<section class="card ini-w ancho ini-ent ini-curso"><span class="luz"></span>${fotoEj(ya && ya.ej)}<div class="ini-et lima"><i class="vivo"></i>En curso</div>
      <h3>${esc(nombreDia(a.rutina))}</h3><div class="ini-meta" id="iniDesc">${textoCurso()}</div><div class="prog"><i style="width:${tot ? he / tot * 100 : 0}%"></i></div>
      <button class="btn pri ini-btn" data-ir="hoy">${ic('play', 16)}Seguir</button></section>`;
  }
  if (dia && dia.estado === 'fui') {
    const r = diaRutina(dia.rutina);
    return `<section class="card ini-w ancho ini-ent"><span class="luz"></span>${fotoEj(r && r.ejercicios[0] && r.ejercicios[0].ej)}<div class="ini-et lima"><span data-pop>${ic('check', 16)}</span>Hecho hoy</div>
      <h3>${esc(nombreDia(dia.rutina))}</h3>${meta(dia.min != null ? `${durMin(dia.min)} min` : 'Hecho', `${+dia.series || 0} ${dia.series === 1 ? 'serie' : 'series'}`)}<div class="ini-prox">Próximo: ${esc(sig.nombre.toLowerCase())}</div>
      <button class="btn ini-btn vidrio" id="iniVer">Ver entreno ${ic('der', 16)}</button></section>`;
  }
  if (nuevo) return ''; // con la app recién estrenada ya lo enseña la bienvenida
  const et = tocaHoy(dia) ? 'Hoy toca' : etiquetaHoy(dia).replace(/^(Descanso|Hoy no vas) · (el )?/, 'Próximo · ').replace(/^(Descanso|Hoy no vas)$/, 'Próximo');
  return `<section class="card ini-w ancho ini-ent"><span class="luz"></span>${fotoEj(sig.ejercicios[0] && sig.ejercicios[0].ej)}<div class="ini-et fuego">${ic('pesa', 16)}${et}</div>
    <h3>${esc(sig.nombre)}</h3>${meta(`~${minutos(sig)} min`, `${sig.ejercicios.length} ejercicios`)}
    <button class="btn ${toca ? 'pri' : 'vidrio'} ini-btn" id="iniEmp">${ic('play', 16)}Empezar</button></section>`;
}

// Repetir lo de siempre: si el momento de ahora está vacío y tiene una habitual clara (3 usos o más), un toque y apuntada
function filaRepetir(l) {
  const k = momentoPorHora(); if (l.some(c => momentoDe(c) === k)) return '';
  const h = habituales().filter(x => x.t === k && x.usos >= 3).sort((a, b) => b.usos - a.usos)[0]; if (!h) return '';
  return `<div class="ini-repe">${h.foto ? `<img src="${esc(h.foto)}" alt="">` : `<span class="ph">${ic('estrella', 16)}</span>`}<div class="sp"><b>${esc(h.n)}</b><span>${nombreMomento(k)} · ${miles(h.kcal)} kcal</span></div>
    <button class="mini" data-repe="${esc(h.id)}" data-momento="${k}" aria-label="Apuntar ${esc(h.n)} en ${nombreMomento(k).toLowerCase()}">${ic('mas', 15)}Apuntar</button></div>`;
}
function repetirHabitual(id, momento) {
  const h = habituales().find(x => x.id === id); if (!h) return;
  apuntarConDeshacer(h, 1, momento, hoy());
  vInicio();
}

// Semana: entrenos frente al objetivo, racha (en positivo, sin "0 semanas") y la tira L-D
function widgetSemana(f) {
  const r = racha(), hechos = entrenosSemana(lunes(f)), obj = objetivoSemana(), l0 = fdate(lunes(f));
  let rVista = 0; try { rVista = +localStorage.getItem('migym.racha') || 0; localStorage.setItem('migym.racha', String(r)); } catch (e) {}
  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(l0); d.setDate(l0.getDate() + i); const fi = fstr(d), x = S.dias[fi];
    return `<span class="ini-d${x && x.estado === 'fui' ? ' h' : ''}${fi === f ? ' hoy' : ''}"><i>${x && x.estado === 'fui' ? ic('check', 10) : ''}</i>${'LMXJVSD'[i]}</span>`; }).join('');
  return `<button class="card ini-w peq" data-ir="cal" aria-label="Semana: ${hechos} de ${obj} entrenos"><div class="ini-et fuego">${ic('llama', 16)}Semana</div>
    <div class="ini-big"><span data-cuenta>${hechos}</span><small>/${obj}</small></div>
    <div class="ini-sub">${hechos >= obj ? 'Objetivo cumplido' : hechos ? `Te ${obj - hechos === 1 ? 'falta 1' : `faltan ${obj - hechos}`}` : `Objetivo: ${obj} entrenos`}</div>
    ${r ? `<span class="racha"><span class="${r > rVista ? 'llama-on' : ''}">${ic('trofeo', 14)}</span>${r} ${r === 1 ? 'semana seguida' : 'semanas seguidas'}</span>` : '<span class="racha cero">Empieza tu racha</span>'}
    <div class="ini-dias">${dias}</div></button>`;
}

// Cuerpo: último peso, cambio de la semana (el mismo dato que en Cuerpo), minigráfica de 30 días y grasa de la última prueba
function widgetCuerpo(f) {
  const ps = pesosTodos(), u = ultimaPrueba(), dSem = cambioPesoSemana(), modo = (S.perfil || {}).modo;
  const bueno = dSem ? (modo === 'recomposicion' ? null : (dSem < 0) === (modo !== 'volumen')) : null, col = bueno == null ? 'var(--sec)' : bueno ? 'var(--ok)' : 'var(--mal)';
  const pts = ps.filter(x => x.f >= fstr(new Date(fdate(f) - 30 * 864e5)));
  let spark = '';
  if (pts.length > 1) {
    const vs = pts.map(x => x.kg), mn = Math.min(...vs), mx = Math.max(...vs), rg = mx - mn || 1, t0 = +fdate(pts[0].f), t1 = +fdate(pts[pts.length - 1].f) - t0 || 1;
    const xy = pts.map(x => [Math.round((+fdate(x.f) - t0) / t1 * 136 * 10) / 10 + 2, Math.round((4 + (mx - x.kg) / rg * 32) * 10) / 10]);
    const d = 'M' + xy.map(p => p.join(' ')).join(' L'), [lx, ly] = xy[xy.length - 1];
    spark = `<svg class="ini-spark" viewBox="0 0 140 42" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="gSp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${col}" stop-opacity=".32"/><stop offset="1" style="stop-color:${col}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${lx} 42 L2 42 Z" fill="url(#gSp)"/><path d="${d}" fill="none" style="stroke:${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${lx}" cy="${ly}" r="3" style="fill:${col}"/></svg>`;
  } else spark = `<div class="ini-vacio-t">${ps.length ? 'Con otro pesaje verás la curva' : 'Pésate 2-3 veces por semana'}</div>`;
  const chip = dSem == null ? '' : dSem === 0 ? '<span class="delta neu">igual esta semana</span>'
    : `<span class="delta ${bueno == null ? 'neu' : bueno ? 'ok' : 'mal'}">${ic(dSem > 0 ? 'sube' : 'baja', 11)}${kg(Math.abs(dSem))} esta semana</span>`;
  return `<section class="card ini-w peq ini-cuerpo"><div class="ini-et"><button class="ini-ver" data-ir="cuerpo">${ic('bascula', 16)}Cuerpo${ic('der', 14)}</button><button class="ini-mas" id="iniPeso" aria-label="Apuntar peso">${ic('mas', 16)}</button></div>
    ${ps.length ? `<div class="ini-big"><span data-cuenta>${kg(pesoActual())}</span><small>kg</small></div>${chip}` : '<div class="ini-big ini-nada">–<small>kg</small></div><div class="ini-sub">Sin peso apuntado</div>'}
    ${spark}<div class="ini-pie"><span>Grasa</span>${u && u.grasa != null ? `<b>${kg(u.grasa)} %</b>` : '<span>Sin prueba</span>'}</div></section>`;
}

function vInicio() {
  const f = hoy(), o = objetivos(), l = comidasHoy(), s = sumar(l), dia = S.dias[f], sig = proximo(), x = saludHoy(), meta = META_PASOS();
  const nuevo = !S.activa && !Object.values(S.dias).some(d => d.estado === 'fui'), n = notaDia();
  const hechos = entrenosSemana(lunes(f)), obj = objetivoSemana(), pasos = x && !x.viejo ? x.pasos : null, pasa = s.kcal > o.kcal;

  // Cabecera: fecha, "Tu día" y la pastilla de la nota
  let h = `<div class="head ini-head"><div><div class="eyebrow">${fbonita(f)}</div><div class="titulo">Tu día</div></div>
    <button class="ini-nota" id="iniNota" aria-label="Nota del día: ${n.nota == null ? 'sin datos' : n.nota + ', ' + n.palabra}">${anillo(n.nota || 0, 100, 34, 3.5, 'var(--acc)', n.nota == null ? '<b>–</b>' : `<b data-cuenta>${n.nota}</b>`)}
      <span class="t">Nota del día<b>${n.palabra}</b></span></button></div>`;
  if (nuevo) h += bienvenida(sig);
  // Lo que toca ahora, arriba: una sola acción principal
  const ahora = nuevo ? '' : S.activa ? 'ent' : tocaPesarse() ? 'peso' : tocaHoy(dia) ? 'ent' : '';
  const entreno = widgetEntreno(f, dia, sig, nuevo, ahora === 'ent');
  if (ahora) h += `<div class="ini-rej ini-ahora">${ahora === 'peso' ? tarjetaPesarse() : entreno}</div>`;
  h += tarjetaSemana(); // resumen del domingo (auto.js), arriba hasta que lo marca como visto

  // Héroe: cuatro anillos y, en el centro, las kcal que quedan (o las que sobran)
  h += anillosDia([
    { v: s.kcal / o.kcal, c: 'var(--acc)', c2: 'var(--lima-2)', ic: 'llama', aria: `${s.kcal} de ${o.kcal} kcal` },
    { v: s.p / o.prot, c: 'var(--azul)', c2: 'var(--azul-2)', ic: 'rayo', aria: `${Math.round(s.p)} de ${o.prot} g de proteína` },
    { v: pasos != null ? pasos / meta : 0, c: 'var(--lila)', c2: 'var(--lila-2)', ic: 'pasos', aria: pasos != null ? `${pasos} pasos` : 'pasos sin datos' },
    { v: hechos / obj, c: 'var(--fuego)', c2: 'var(--fuego-2)', ic: 'pesa', aria: `${hechos} de ${obj} entrenos esta semana` },
  ], `<span class="q${pasa ? ' mas' : ''}">${pasa ? 'DE MÁS' : 'QUEDAN'}</span><span class="n" data-cuenta data-ms="1100">${miles(Math.abs(o.kcal - s.kcal))}</span><span class="s">kcal ${pasa ? 'sobre' : 'de'} ${miles(o.kcal)}</span>`);

  // Leyenda de los anillos (las kcal ya están en el centro)
  const dato = (c, et, v, extra = '') => `<div class="ini-dato" style="--c:${c}"${extra}><b>${v}</b><span class="et"><i></i>${et}</span></div>`;
  h += `<div class="ini-ley">${dato('var(--azul)', 'Proteína', `<span data-cuenta>${Math.round(s.p)}</span><small>/${o.prot} g</small>`)}
    ${dato('var(--lila)', 'Pasos', pasos != null ? `<span data-cuenta>${miles(pasos)}</span>` : '–', x ? ` data-actividad="${esc(x.f)}" role="button" aria-label="Ver la actividad por días"` : '')}${dato('var(--fuego)', 'Entrenos', `<span data-cuenta>${hechos}</span><small>/${obj}</small>`)}</div>`;

  // Consejo calculado aquí (sin IA); al tocarlo se abre el chat del entrenador
  h += `<button class="ini-consejo" id="iniIA"><span class="ic-ia">${ic('ia', 20)}</span><p>${consejoDia(l, s, o)}</p>${ic('der', 18)}</button>` + lineaAjuste();

  // Widgets
  const mom = MOMENTOS.map(([k, nombre, icono]) => {
    const it = l.filter(c => momentoDe(c) === k), kc = it.reduce((a, c) => a + (+c.kcal || 0), 0), ft = it.find(c => c.foto);
    return `<button class="ini-mo${it.length ? ' hecho' : ''}" data-mom="${k}"><span class="f">${ft ? `<img src="${esc(ft.foto)}" alt="">` : ic(it.length ? icono : 'mas', it.length ? 22 : 20)}</span><span class="t">${nombre}</span><span class="k">${it.length ? `${miles(kc)} kcal` : 'Añadir'}</span></button>`;
  }).join('');
  const peq = [widgetSemana(f), widgetCuerpo(f), tarjetaActividad(), tarjetaSueno(), tarjetaAgua(), tarjetaPendientes(ahora === 'peso' ? 'peso' : '')].filter(Boolean);
  if (peq.length % 2) peq[peq.length - 1] = peq[peq.length - 1].replace('ini-w peq', 'ini-w peq ancho');
  h += `<div class="ini-rej"><section class="card ini-w ancho"><div class="ini-et lima">${ic('comida', 16)}Comidas<button class="ini-ver der" data-ir="comida">Ver${ic('der', 14)}</button></div>
      <div class="ini-mos">${mom}</div>${filaRepetir(l)}</section>
    ${ahora === 'ent' ? '' : entreno}${peq.join('')}</div>`;

  $('#app').innerHTML = h;
  cablearPendientes();
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  const ir = t => { tab = t; render(); scrollTo(0, 0); };
  $$('#app [data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
  $$('#app [data-mom]').forEach(b => b.onclick = () => anadirComida(vInicio, b.dataset.mom));
  $$('#app [data-repe]').forEach(b => b.onclick = () => repetirHabitual(b.dataset.repe, b.dataset.momento));
  const arrancar = () => { tab = 'hoy'; empezar(S.siguiente % S.rutina.length); };
  on('iniEmp', arrancar); on('iniHola', arrancar);
  $$('#app [data-paso]').forEach(b => b.onclick = () => ({ ent: arrancar, com: () => anadirComida(vInicio), peso: () => apuntarPeso(vInicio) })[b.dataset.paso]());
  on('iniVer', () => abrirSesion(f, 'inicio'));
  on('iniPeso', () => apuntarPeso(vInicio));
  const pw = $('#iniPwOk'), antes = S.pesos;
  if (pw) cablearPeso($('.ini-pesar'), 'iniPw', pw, v => { render(); avisoDeshacerPend(`Peso apuntado: ${kg(v)} kg`, () => { S.pesos = antes; guardar(); render(); }); });
  on('iniPwNo', () => { const f = hoy(); S.avisosOcultos = { [f]: [...((S.avisosOcultos || {})[f] || []), 'peso'] }; guardar(); render(); });
  on('iniNota', hojaNota);
  on('iniIA', () => abrirEntrenador());
  on('iniSalud', () => hojaAjuste('salud'));
  on('iniSueno', () => hojaSueno());
  on('iniSuenoHoy', e => { e.stopPropagation(); hojaSueno(); }); // dentro del widget que abre la actividad
  cablearAgua();
  on('iniMandar', e => { e.stopPropagation(); mandarPasosAhora(); }); // dentro del widget que abre la actividad: solo manda
  // Descanso en directo en el widget del entreno en curso
  clearInterval(tIni);
  if (S.activa) tIni = setInterval(() => { const el = $('#iniDesc'); if (!el || !S.activa) { clearInterval(tIni); return; } el.innerHTML = textoCurso(); }, 1000);
}
