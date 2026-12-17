'use strict';
// ================= Estado =================
const KEY = 'migym.v1';
const clone = o => JSON.parse(JSON.stringify(o));
function cargar() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.rutina && s.version === VERSION_RUTINA) return s; if (s && s.rutina) return migrar(s); } catch (e) {}
  return { version: VERSION_RUTINA, rutina: clone(RUTINA_INICIAL), siguiente: 0, dias: {}, logs: {}, activa: null, propios: [] };
}
// Si cambia el catálogo, conserva historial y marcas pero pone la rutina nueva.
function migrar(s) {
  // Máquinas que no hay en el gimnasio -> su sustituta (también en un entreno a medias si aún no se hizo ninguna serie).
  const QUITADAS = { fondos_maq: 'triceps_maq', triceps_plate: 'triceps_maq' };
  (s.rutina || []).forEach(d => d.ejercicios.forEach(x => { if (QUITADAS[x.ej]) x.ej = QUITADAS[x.ej]; }));
  if (s.activa) s.activa.items.forEach(it => { if (QUITADAS[it.ej] && !it.sets.some(z => z.hecho)) { it.ej = QUITADAS[it.ej]; const o = (CATALOGO.find(e => e.id === it.ej) || {}).ori; it.sets.forEach(z => { z.kg = o ?? ''; z.ant = '—'; }); } });
  const ids = new Set(CATALOGO.map(e => e.id).concat((s.propios || []).map(e => e.id)));
  const ok = s.rutina.every(d => d.ejercicios.every(x => ids.has(x.ej)));
  const rutina = ok ? s.rutina : clone(RUTINA_INICIAL);
  // v3: todo a 6-8 reps (objetivo 8) y accesorios con 90 s de descanso mínimo.
  if ((s.version || 0) < 3) rutina.forEach(d => d.ejercicios.forEach(x => { x.r = [6, 8]; x.d = Math.max(x.d, 90); }));
  // v4: descanso máximo 2 min (en máquinas basta).
  if ((s.version || 0) < 4) rutina.forEach(d => d.ejercicios.forEach(x => { x.d = Math.min(x.d, 120); }));
  // v7: un entreno ya empezado adopta el orden/ejercicios actuales de su día (conserva lo hecho).
  if ((s.version || 0) < 7 && s.activa) {
    const d = rutina.find(x => x.id === s.activa.rutina);
    if (d) {
      const viejos = s.activa.items, usados = new Set();
      const nuevos = d.ejercicios.map(x => {
        const k = viejos.findIndex((it, i) => !usados.has(i) && it.ej === x.ej);
        if (k >= 0) { usados.add(k); return viejos[k]; }
        const o = (CATALOGO.find(e => e.id === x.ej) || {}).ori;
        return { ...clone(x), sets: Array.from({ length: x.s }, () => ({ kg: o ?? '', reps: '', hecho: false, ant: '—', ph: x.r[1] })) };
      });
      viejos.forEach((it, i) => { if (!usados.has(i) && it.sets.some(z => z.hecho)) nuevos.push(it); }); // lo ya hecho nunca se pierde
      s.activa.items = nuevos;
    }
  }
  // v9: su primera prueba de composición corporal (vídeo de la app del gym, 17-12-2026).
  if ((s.version || 0) < 9 && !(s.cuerpo || []).length) s.cuerpo = [{ fecha: '2026-12-17', peso: 82, grasa: 21.5, musculo: 36.3, tmb: 1928, visceral: 4, edadMet: 29, agua: 55.4 }];
  // v6: día A alternando pecho y tríceps.
  if ((s.version || 0) < 6) { const A = rutina.find(d => d.id === 'A'), nA = RUTINA_INICIAL.find(d => d.id === 'A'); if (A && nA) A.ejercicios = clone(nA.ejercicios); }
  return Object.assign(s, { version: VERSION_RUTINA, propios: s.propios || [], rutina, siguiente: ok ? s.siguiente : 0, activa: ok ? s.activa : null });
}
let S = cargar();
S.ajustes = S.ajustes || {}; // ajustes de cada máquina: { ejId: 'Asiento 5, respaldo 2' }
function guardar() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar'); } }
guardar();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const fstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoy = () => fstr(new Date());
const fdate = f => new Date(f + 'T12:00');
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const fbonita = f => { const d = fdate(f); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const fcorta = f => { const d = fdate(f); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
const kg = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
const lunes = f => { const d = fdate(f); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fstr(d); };

const catalogo = () => CATALOGO.concat(S.propios);
const ej = id => catalogo().find(e => e.id === id) || { id, nombre: id, grupo: '—', tipo: '', inc: 2.5 };
const diaRutina = id => S.rutina.find(d => d.id === id);
const proximo = () => S.rutina[S.siguiente % S.rutina.length];

const SVG = {
  hoy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  pesos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16M6 15l4-5 3 3 6-7"/></svg>',
  cuerpo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M5 9l7 1.5L19 9M12 10.5V15M9 21l3-6 3 6"/></svg>',
  rut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  rayo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  izq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  der: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  maq: '<svg viewBox="0 0 24 24" fill="none" stroke="#9a9aa5" stroke-width="1.6" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>',
};
function foto(id, cls = '') {
  const e = ej(id);
  return `<div class="foto ${cls}">${e.img ? `<img src="fotos/${e.img}" alt="" loading="lazy">` : `<div style="display:grid;place-items:center;height:100%">${SVG.maq}</div>`}</div>`;
}
function ajusteHTML(id) {
  const t = S.ajustes[id], sug = ej(id).aj;
  return `<button class="ajuste ${t || sug ? 'on' : ''}" data-ajuste="${esc(id)}">⚙️ ${t ? esc(t) : sug ? esc(sug) : 'Apuntar asiento / ajustes'}</button>`;
}
function editarAjuste(id, luego) {
  hoja(`<div class="eyebrow">${esc(ej(id).nombre)}</div><div class="t2" style="margin:6px 0 12px">Ajustes de la máquina</div>
    <input class="campo" id="aj" value="${esc(S.ajustes[id] || ej(id).aj || '')}" placeholder="Ej.: asiento 5, respaldo 2, agarre neutro" autocomplete="off">
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${['Asiento ', 'Respaldo ', 'Rodillo ', 'Agarre neutro', 'Polea a la altura '].map(p => `<button class="chip" data-p="${p}">${p.trim()}</button>`).join('')}</div>
    <button class="btn pri" id="ajok" style="margin-top:14px">Guardar</button>`, null, sh => {
    const i = $('#aj', sh); setTimeout(() => i.focus(), 250);
    $$('[data-p]', sh).forEach(b => b.onclick = () => { i.value = (i.value ? i.value.replace(/\s*$/, ', ') : '') + b.dataset.p; i.focus(); });
    $('#ajok', sh).onclick = () => { const v = i.value.trim(); if (v) S.ajustes[id] = v; else delete S.ajustes[id]; guardar(); cerrarHoja(); luego && luego(); };
  });
}
function videoBtn(id) { return ej(id).video ? `<button class="vbtn" data-video="${esc(id)}">▶ Cómo se hace</button>` : ''; }
function verVideo(id) {
  const e = ej(id), v = e.video;
  hoja(`<div class="eyebrow">${esc(e.grupo)}</div><div class="t2" style="margin:6px 0 12px">${esc(e.nombre)}</div>
    <div class="video ${e.vv ? 'vert' : ''}"><iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&mute=1&playsinline=1&rel=0&loop=1&playlist=${v}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
    <a class="btn sec2" style="margin-top:12px;text-decoration:none" href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener">Abrir en YouTube</a>`);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-video]'); if (b) { e.stopPropagation(); verVideo(b.dataset.video); } }, true);
function toast(m) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }

// ================= Progresión =================
function ultimo(id, antesDe) {
  const l = (S.logs[id] || []).filter(x => !antesDe || x.fecha < antesDe);
  return l.length ? l[l.length - 1] : null;
}
// Doble progresión: si todas las series llegan al tope de reps, sube peso; si no, mismo peso y más reps.
// Entrenador: mira la última sesión (reps por serie, tendencia y comentarios) y propone qué hacer hoy.
const MOLESTIA = /dolor|duele|molest|pincha|tir[oó]n|lesi/i;
function sugerencia(item, fecha) {
  const e = ej(item.ej), logs = (S.logs[item.ej] || []).filter(x => !fecha || x.fecha < fecha), u = logs[logs.length - 1];
  if (!u || !u.sets.length) return e.ori
    ? { kg: e.ori, txt: `Peso orientativo: <b>${kg(e.ori)} kg</b>${porLado(e, e.ori)}. Si sacas más de ${item.r[1]} fácil, sube; si no llegas a ${item.r[0]}, baja.` }
    : { kg: null, txt: `Primera vez: busca un peso con el que llegues <b>justo a ${item.r[1]} reps</b>.` };
  const [r0, r1] = item.r, base = Math.max(...u.sets.map(s => +s.kg || 0));
  const reps = u.sets.filter(s => (+s.kg || 0) === base).map(s => +s.reps || 0);
  const lista = reps.join(', '), extra = [];
  if (u.nota && MOLESTIA.test(u.nota)) extra.push(`Apuntaste «${esc(u.nota)}»: si sigue molestando, baja un 10 % y revisa la técnica en el vídeo.`);
  // Estancamiento: 3 sesiones con el mismo peso sin ganar reps
  const ult3 = logs.slice(-3);
  if (ult3.length === 3 && ult3.every(x => Math.max(...x.sets.map(s => s.kg)) === base)) {
    const tot = ult3.map(x => x.sets.filter(s => s.kg === base).reduce((t, s) => t + s.reps, 0));
    if (tot[2] <= tot[0]) extra.push('Llevas 3 sesiones sin progresar con este peso: añade una serie o cambia a otra máquina del mismo músculo un par de semanas.');
  }
  const fin = h => ({ ...h, txt: h.txt + (extra.length ? '<br>' + extra.join('<br>') : '') });
  if (reps.length >= item.s && reps.every(r => r >= r1)) {
    const n = e.asistida ? Math.max(0, base - e.inc) : base + e.inc;
    return fin({ kg: n, sube: true, txt: e.asistida ? `Hiciste ${lista}: quita asistencia, <b>${kg(n)} kg</b>.` : `Hiciste ${lista}: ¡todo completo! Sube a <b>${kg(n)} kg</b>${porLado(e, n)}.` });
  }
  // Bajo el mínimo, o empezando justo en el mínimo y cayendo por debajo (p. ej. 6, 6, 5): el peso está alto.
  if (Math.max(...reps) < r0 || (reps[0] <= r0 && reps[reps.length - 1] < r0)) {
    const n = e.asistida ? base + e.inc : Math.max(0, base - e.inc);
    return fin({ kg: n, baja: true, txt: `Hiciste ${lista}: el peso es demasiado alto para ${r1}. Baja a <b>${kg(n)} kg</b>${porLado(e, n)} y busca ${r1} limpias.` });
  }
  if (reps[0] >= r1 && reps[reps.length - 1] < r0)
    return fin({ kg: base, txt: `Hiciste ${lista}: empiezas bien pero te caes al final. Repite <b>${kg(base)} kg</b>${porLado(e, base)} y <b>descansa 30 s más</b> entre series.` });
  return fin({ kg: base, txt: `Hiciste ${lista}: repite <b>${kg(base)} kg</b>${porLado(e, base)} e intenta sacar alguna rep más (objetivo ${r1} en todas).` });
}
// Duración real: 45 s por serie + descansos entre series + 2 min por cambio de máquina + 10 min de calentamiento.
const conDiscos = e => e.tipo === 'Discos' || e.tipo === 'Multipower';
const porLado = (e, n) => conDiscos(e) && n ? ` (<b>${kg(n / 2)} kg por lado</b>, sin contar la barra)` : '';
const tdesc = s => s % 60 ? `${Math.floor(s / 60)}:${pad(s % 60)} min` : `${s / 60} min`;
const minutos = d => Math.round((d.ejercicios.reduce((a, x) => a + x.s * 45 + (x.s - 1) * x.d, 0) / 60 + d.ejercicios.length * 2 + 10) / 5) * 5;
const grupos = d => [...new Set(d.ejercicios.map(x => ej(x.ej).grupo))];

// ================= Navegación =================
const TABS = [['hoy', 'Hoy'], ['cal', 'Calendario'], ['pesos', 'Progreso'], ['cuerpo', 'Cuerpo'], ['rut', 'Rutina']];
let tab = 'hoy';
function nav() { $('#nav').innerHTML = TABS.map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${SVG[k]}${n}</button>`).join(''); }
document.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; render(); scrollTo(0, 0); } });
function render() { nav(); ({ hoy: vHoy, cal: vCal, pesos: vPesos, cuerpo: vCuerpo, rut: vRut })[tab](); }

// ================= HOY =================
function racha() {
  const sem = new Set(Object.keys(S.dias).filter(f => S.dias[f].estado === 'fui').map(lunes));
  let n = 0; const d = fdate(lunes(hoy()));
  if (!sem.has(fstr(d))) d.setDate(d.getDate() - 7);
  while (sem.has(fstr(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}
function tiraSemana() {
  const l = fdate(lunes(hoy())), f0 = hoy();
  return '<div class="semana">' + Array.from({ length: 7 }, (_, i) => {
    const d = new Date(l); d.setDate(l.getDate() + i); const f = fstr(d), x = S.dias[f];
    return `<div class="d ${x ? x.estado : ''} ${f === f0 ? 'hoy' : ''}"><span>${'LMXJVSD'[i]}</span><b>${d.getDate()}</b></div>`;
  }).join('') + '</div>';
}
function cabecera(sub, tit) { return `<div class="head"><div><div class="eyebrow">${sub}</div><div class="titulo" style="margin-top:6px">${tit}</div></div><div class="racha">🔥 <b>${racha()}</b> sem.</div></div>`; }

function vHoy() {
  if (S.activa) return vEntreno();
  const f = hoy(), dia = S.dias[f], sig = proximo();
  const fotos = sig.ejercicios.slice(0, 3).map(x => `<div>${ej(x.ej).img ? `<img src="fotos/${ej(x.ej).img}" alt="">` : ''}</div>`).join('');
  const total = Object.values(S.dias).filter(x => x.estado === 'fui').length;
  const semana = Object.keys(S.dias).filter(x => S.dias[x].estado === 'fui' && lunes(x) === lunes(f)).length;
  let h = cabecera(fbonita(f), dia && dia.estado === 'fui' ? 'Hecho' : 'A entrenar') + tiraSemana();

  if (dia && dia.estado === 'fui') {
    const r = diaRutina(dia.rutina);
    h += `<div class="hecho-hero"><div class="eyebrow" style="color:#3d4d12">Entreno completado</div><div class="titulo" style="font-size:38px;margin:6px 0 10px">${esc(r ? r.nombre : 'Entreno')}</div>
      <div class="meta"><div><b>${dia.series || 0}</b><span class="mut">series</span></div><div><b>${kg(dia.volumen || 0)}</b><span class="mut">kg movidos</span></div>${dia.min ? `<div><b>${dia.min}</b><span class="mut">min</span></div>` : ''}</div></div>
      <div class="sec"><span class="t2">Próximo día</span></div>
      <div class="ejr"><div class="foto">${ej(sig.ejercicios[0]?.ej).img ? `<img src="fotos/${ej(sig.ejercicios[0].ej).img}">` : ''}</div><div class="sp"><div class="t3">Día ${esc(sig.id)} · ${esc(sig.nombre)}</div><div class="mut sm">${sig.ejercicios.length} ejercicios · ~${minutos(sig)} min</div></div></div>
      <button class="btn sec2" style="margin-top:12px" id="otro-mas">Hacer otro entreno hoy</button>`;
  } else {
    h += `<div class="hero"><div class="fotos">${fotos}</div><span class="tag">${dia && dia.estado === 'no' ? 'Marcado: no vas' : 'Hoy toca'}</span>
      <div class="info"><div class="eyebrow">Día ${esc(sig.id)}</div><div class="titulo" style="font-size:40px;margin-top:4px">${esc(sig.nombre)}</div>
      <div class="chips">${grupos(sig).map(g => `<span class="chip l">${esc(g)}</span>`).join('')}</div>
      <div class="meta"><div><b>${sig.ejercicios.length}</b><span>ejercicios</span></div><div><b>${sig.ejercicios.reduce((a, x) => a + x.s, 0)}</b><span>series</span></div><div><b>~${minutos(sig)}</b><span>minutos</span></div></div></div></div>
      <div style="margin-top:14px"><button class="btn pri" id="empezar">${SVG.rayo.replace('<svg', '<svg width="18" height="18"')} Empezar entreno</button>
      ${dia && dia.estado === 'no' ? '' : '<button class="btn sec2" id="nofui">Hoy no voy al gym</button>'}</div>
      <div class="sec"><span class="t2">Ejercicios</span><button class="mini" id="cambiar">Cambiar día</button></div>
      <div class="ejs">${sig.ejercicios.map((x, i) => `<div class="ejr" data-info="${esc(x.ej)}"><span class="num">${i + 1}</span>${foto(x.ej)}<div class="sp"><div class="t3">${esc(ej(x.ej).nombre)}</div><div class="mut sm">${x.s} series × ${x.r[1]} reps${S.ajustes[x.ej] ? ` · ⚙️ ${esc(S.ajustes[x.ej])}` : ''}${ultimo(x.ej) ? ` · <span class="lima">${kg(Math.max(...ultimo(x.ej).sets.map(s => s.kg)))} kg</span>` : ej(x.ej).ori ? ` · ~${kg(ej(x.ej).ori)} kg` : ''}</div></div></div>`).join('')}</div>`;
  }
  h += tarjetaComidaHoy();
  h += `<div class="sec"><span class="t2">Tus números</span></div><div class="stats"><div class="stat"><b>${semana}</b><span>esta semana</span></div><div class="stat"><b class="lima">${racha()}</b><span>semanas seguidas</span></div><div class="stat"><b>${total}</b><span>entrenos</span></div></div>`;
  $('#app').innerHTML = h;
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('empezar', () => empezar(S.siguiente % S.rutina.length));
  on('otro-mas', () => empezar(S.siguiente % S.rutina.length));
  on('nofui', () => { S.dias[f] = { estado: 'no' }; guardar(); vHoy(); toast('Vale, día de descanso'); });
  on('cambiar', () => hoja(`<div class="t2" style="margin-bottom:12px">¿Qué día quieres hacer?</div>` + S.rutina.map((d, i) => `<button class="ejr" style="width:100%;margin-bottom:8px;text-align:left" data-pick="${i}">${foto(d.ejercicios[0]?.ej)}<div class="sp"><div class="t3">Día ${esc(d.id)} · ${esc(d.nombre)}</div><div class="mut sm">${grupos(d).join(' · ')}</div></div></button>`).join(''), null, sh => $$('[data-pick]', sh).forEach(b => b.onclick = () => { S.siguiente = +b.dataset.pick; guardar(); cerrarHoja(); vHoy(); })));
  cablearComidaHoy();
  $$('[data-info]').forEach(b => b.onclick = () => ficha(b.dataset.info));
}

function empezar(idx) {
  const d = S.rutina[idx], f = hoy();
  S.activa = {
    fecha: f, rutina: d.id, idx, inicio: Date.now(),
    items: d.ejercicios.map(x => {
      const sg = sugerencia(x, f), u = ultimo(x.ej, f);
      return { ...clone(x), sets: Array.from({ length: x.s }, (_, i) => ({ kg: sg.kg ?? '', reps: '', hecho: false, ant: u && u.sets[i] ? `${kg(u.sets[i].kg)}×${u.sets[i].reps}` : '—', ph: u && u.sets[i] ? u.sets[i].reps : x.r[1] })) };
    }),
  };
  guardar(); render(); scrollTo(0, 0);
}

let crono = null;
function vEntreno() {
  const a = S.activa, d = diaRutina(a.rutina) || { nombre: '' };
  const tot = a.items.reduce((x, it) => x + it.sets.length, 0), hechas = a.items.reduce((x, it) => x + it.sets.filter(s => s.hecho).length, 0);
  let h = `<div class="top"><div class="row"><div class="sp"><div class="eyebrow">Día ${esc(a.rutina)} · <span class="crono" id="crono"></span></div><div class="titulo" style="font-size:32px;margin-top:4px">${esc(d.nombre)}</div></div><button class="mini" id="cancel">Salir</button></div>
    <div class="prog"><i style="width:${tot ? hechas / tot * 100 : 0}%"></i></div><div class="xs mut" style="margin-top:6px">${hechas} de ${tot} series</div></div>`;
  a.items.forEach((it, i) => {
    const e = ej(it.ej), sg = sugerencia(it, a.fecha), ok = it.sets.every(s => s.hecho);
    h += `<div class="ej ${ok ? 'hecho' : ''}"><div class="cab" data-info="${esc(it.ej)}">${foto(it.ej, 'g')}<div class="sp"><div class="t3">${esc(e.nombre)}</div>
        <div class="objetivo"><span class="chip">${it.sets.length} series × ${it.r[1]} reps</span><span class="chip">${tdesc(it.d)} entre series</span></div></div></div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${videoBtn(it.ej)}${ajusteHTML(it.ej)}<button class="ajuste ${it.nota ? 'on' : ''}" data-nota="${i}">💬 ${it.nota ? esc(it.nota) : 'Comentario'}</button></div>
      <div class="consejo">${sg.sube ? SVG.flecha : SVG.rayo}<span>${sg.txt}</span></div>
      <div class="tabla"><div class="h">Serie</div><div class="h">Anterior</div><div class="h">Kg</div><div class="h">Reps</div><div></div>
      ${it.sets.map((s, j) => `<div class="n">${j + 1}</div><div class="ant">${s.ant || '—'}</div>
        <div class="${s.hecho ? 'ok' : ''}"><input type="number" inputmode="decimal" step="0.25" value="${s.kg}" placeholder="0" data-i="${i}" data-j="${j}" data-k="kg"></div>
        <div class="${s.hecho ? 'ok' : ''}"><input type="number" inputmode="numeric" value="${s.reps}" placeholder="${s.ph}" data-i="${i}" data-j="${j}" data-k="reps"></div>
        <button class="chk ${s.hecho ? 'on' : ''}" data-i="${i}" data-j="${j}">${SVG.check}</button>`).join('')}</div>
      <div class="acciones"><button class="mini" data-add="${i}">+ Serie</button>${it.sets.length > 1 ? `<button class="mini" data-del="${i}">− Serie</button>` : ''}<span class="sp"></span><button class="mini" data-swap="${i}">Cambiar máquina</button></div></div>`;
  });
  h += `<button class="btn pri" id="fin">Terminar entreno</button><div style="height:100px"></div>`;
  const y = scrollY; $('#app').innerHTML = h; scrollTo(0, y);

  const tc = () => { const el = $('#crono'); if (!el || !S.activa) { clearInterval(crono); return; } const s = Math.floor((Date.now() - S.activa.inicio) / 1000); el.textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`; };
  clearInterval(crono); tc(); crono = setInterval(tc, 1000);
  $$('input[data-k]').forEach(inp => inp.oninput = () => { a.items[inp.dataset.i].sets[inp.dataset.j][inp.dataset.k] = inp.value; guardar(); });
  $$('.chk').forEach(b => b.onclick = () => {
    const it = a.items[b.dataset.i], j = +b.dataset.j, s = it.sets[j];
    if (!s.hecho && s.reps === '') s.reps = String(s.ph);
    if (!s.hecho && (s.kg === '' || s.kg == null)) { toast('Pon el peso primero'); $(`input[data-i="${b.dataset.i}"][data-j="${j}"][data-k=kg]`).focus(); return; }
    s.hecho = !s.hecho;
    if (s.hecho) it.sets.forEach((x, k) => { if (k > j && !x.hecho) x.kg = s.kg; });
    guardar(); vEntreno();
    if (s.hecho) { if (navigator.vibrate) navigator.vibrate(30); iniciarTimer(it.d); }
  });
  $$('[data-add]').forEach(b => b.onclick = () => { const it = a.items[b.dataset.add], l = it.sets[it.sets.length - 1]; it.sets.push({ kg: l ? l.kg : '', reps: '', hecho: false, ant: '—', ph: it.r[1] }); guardar(); vEntreno(); });
  $$('[data-del]').forEach(b => b.onclick = () => { a.items[b.dataset.del].sets.pop(); guardar(); vEntreno(); });
  $$('[data-swap]').forEach(b => b.onclick = () => elegirEjercicio(id => {
    const it = a.items[b.dataset.swap]; it.ej = id; const sg = sugerencia(it, a.fecha), u = ultimo(id, a.fecha);
    it.sets.forEach((s, k) => { if (!s.hecho) { s.kg = sg.kg ?? ''; s.ant = u && u.sets[k] ? `${kg(u.sets[k].kg)}×${u.sets[k].reps}` : '—'; } });
    guardar(); vEntreno();
  }, ej(a.items[b.dataset.swap].ej).grupo));
  $$('[data-info]').forEach(b => b.onclick = () => ficha(b.dataset.info));
  $$('[data-ajuste]').forEach(b => b.onclick = () => editarAjuste(b.dataset.ajuste, vEntreno));
  $$('[data-nota]').forEach(b => b.onclick = () => {
    const it = a.items[b.dataset.nota];
    hoja(`<div class="eyebrow">${esc(ej(it.ej).nombre)}</div><div class="t2" style="margin:6px 0 12px">¿Cómo ha ido?</div>
      <textarea class="campo" id="nt" rows="4" style="height:auto;padding:12px" placeholder="Ej.: la última serie me costó mucho, me molesta el hombro, la máquina estaba ocupada…">${esc(it.nota || '')}</textarea>
      <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${['Muy fácil', 'Justo', 'Muy duro', 'Me molesta ', 'No noté el músculo', 'Máquina ocupada'].map(p => `<button class="chip" data-p="${p}">${p.trim()}</button>`).join('')}</div>
      <button class="btn pri" id="ntok" style="margin-top:14px">Guardar</button>`, null, sh => {
      const t = $('#nt', sh); setTimeout(() => t.focus(), 250);
      $$('[data-p]', sh).forEach(x => x.onclick = () => { t.value = (t.value ? t.value.replace(/\s*$/, '. ') : '') + x.dataset.p; t.focus(); });
      $('#ntok', sh).onclick = () => { it.nota = t.value.trim(); guardar(); cerrarHoja(); vEntreno(); };
    });
  });
  $('#cancel').onclick = () => hoja(`<div class="t2">¿Salir del entreno?</div><p class="mut" style="margin:8px 0 16px">Puedes guardar lo que llevas o descartarlo.</p>
    <button class="btn pri" id="sg">Guardar lo hecho y terminar</button><button class="btn" id="sd" style="color:var(--rojo)">Descartar entreno</button>`, null, sh => {
    $('#sg', sh).onclick = () => { cerrarHoja(); terminar(); };
    $('#sd', sh).onclick = () => { S.activa = null; guardar(); pararTimer(); cerrarHoja(); render(); };
  });
  $('#fin').onclick = () => terminar();
}

function terminar() {
  const a = S.activa; let series = 0, vol = 0;
  a.items.forEach(it => {
    const sets = it.sets.filter(s => s.hecho && s.kg !== '').map(s => ({ kg: +s.kg, reps: +s.reps || 0 }));
    if (!sets.length) return;
    series += sets.length; vol += sets.reduce((x, s) => x + s.kg * s.reps, 0);
    const l = S.logs[it.ej] = S.logs[it.ej] || [];
    const p = l.findIndex(x => x.fecha === a.fecha);
    if (p >= 0) { l[p].sets = l[p].sets.concat(sets); if (it.nota) l[p].nota = [l[p].nota, it.nota].filter(Boolean).join(' · '); }
    else l.push(it.nota ? { fecha: a.fecha, sets, nota: it.nota } : { fecha: a.fecha, sets });
    l.sort((x, y) => x.fecha < y.fecha ? -1 : 1);
  });
  if (series) {
    S.dias[a.fecha] = { estado: 'fui', rutina: a.rutina, series, volumen: Math.round(vol), min: Math.round((Date.now() - a.inicio) / 60000) };
    S.siguiente = (a.idx + 1) % S.rutina.length;
  }
  const hechos = a.items.filter(it => it.sets.some(s => s.hecho));
  S.activa = null; guardar(); pararTimer(); clearInterval(crono); render(); scrollTo(0, 0);
  if (!series) { toast('Entreno vacío, no se guardó nada'); return; }
  revision(a.fecha, a.rutina, hechos);
}

// Resumen del entreno con la propuesta del entrenador para la próxima vez, y envío a Claude.
function revision(fecha, rutinaId, items) {
  const filas = items.map(it => {
    const e = ej(it.ej), l = (S.logs[it.ej] || []).find(x => x.fecha === fecha), sg = sugerencia(it, null);
    return { e, it, l, sg };
  });
  hoja(`<div class="eyebrow">Revisión del entrenador</div><div class="titulo" style="font-size:32px;margin:4px 0 14px">Para la próxima</div>
    <div class="lista">${filas.map(({ e, it, l, sg }) => `<div class="it" style="align-items:flex-start">${foto(it.ej)}<div class="sp"><div class="t3" style="font-size:14px">${esc(e.nombre)}</div>
      <div class="mut xs">${l ? l.sets.map(s => `${kg(s.kg)}×${s.reps}`).join(' · ') : ''}${l && l.nota ? ` · 💬 ${esc(l.nota)}` : ''}</div>
      <div class="sm" style="margin-top:6px">${sg.sube ? '⬆️ ' : sg.baja ? '⬇️ ' : '➡️ '}${sg.txt}</div></div></div>`).join('')}</div>
    <button class="btn pri" id="aclaude" style="margin-top:16px">📩 Mandar a Claude para revisar</button>
    <p class="mut xs" style="margin-top:8px;text-align:center">Te llega a tu correo; cuando me digas «revisa mis entrenos», lo leo y te propongo cambios.</p>`, null, sh => {
    $('#aclaude', sh).onclick = () => mandarAClaude(fecha);
  });
}
function resumenTexto(fecha) {
  const d = S.dias[fecha] || {}, r = diaRutina(d.rutina) || { nombre: '' };
  let t = `MI GYM · ENTRENO ${fecha} · Día ${d.rutina || ''} ${r.nombre}\n${d.series || 0} series · ${d.volumen || 0} kg · ${d.min ?? '?'} min\n\n`;
  Object.entries(S.logs).forEach(([id, l]) => {
    const x = l.find(z => z.fecha === fecha); if (!x) return;
    const prev = l.filter(z => z.fecha < fecha).slice(-1)[0];
    t += `- ${ej(id).nombre}: ${x.sets.map(s => `${kg(s.kg)}x${s.reps}`).join(', ')}` + (prev ? ` (anterior ${prev.fecha}: ${prev.sets.map(s => `${kg(s.kg)}x${s.reps}`).join(', ')})` : '') + (x.nota ? `\n  Comentario: ${x.nota}` : '') + (S.ajustes[id] ? `\n  Ajustes: ${S.ajustes[id]}` : '') + '\n';
  });
  t += `\nDATOS: ${JSON.stringify({ fecha, dia: d, logs: Object.fromEntries(Object.entries(S.logs).map(([id, l]) => [id, l.filter(z => z.fecha === fecha)]).filter(([, l]) => l.length)) })}`;
  return t;
}
function mandarAClaude(fecha) {
  let to = S.correo;
  if (!to) { to = (prompt('¿A qué correo te lo mando? (el tuyo; solo se pregunta una vez)') || '').trim(); if (!/.+@.+\..+/.test(to)) return; S.correo = to; guardar(); }
  location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent('[Mi Gym] Entreno ' + fecha)}&body=${encodeURIComponent(resumenTexto(fecha))}`;
}

// ================= Descanso =================
let tEnd = 0, tInt = null;
function iniciarTimer(seg) {
  tEnd = Date.now() + seg * 1000; if (tInt) clearInterval(tInt);
  let el = $('.timer'); if (!el) { el = document.createElement('div'); el.className = 'timer'; document.body.appendChild(el); }
  el.innerHTML = `<div class="sp"><div class="xs" id="tl">Descanso hasta la serie siguiente</div><div class="t"></div></div><button id="t30">+30 s</button><button id="tx">Saltar</button>`;
  $('#t30').onclick = () => { tEnd += 30000; tick(); }; $('#tx').onclick = pararTimer;
  tick(); tInt = setInterval(tick, 250);
}
function tick() {
  const el = $('.timer'); if (!el) return;
  const r = Math.max(0, Math.ceil((tEnd - Date.now()) / 1000));
  $('.t', el).textContent = `${Math.floor(r / 60)}:${pad(r % 60)}`;
  if (r <= 0) { clearInterval(tInt); tInt = null; if (navigator.vibrate) navigator.vibrate([300, 150, 300]); beep(); $('#tl').textContent = '¡Siguiente serie!'; setTimeout(pararTimer, 3500); }
}
function pararTimer() { if (tInt) clearInterval(tInt); tInt = null; const el = $('.timer'); if (el) el.remove(); }
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .2; o.start(); o.stop(c.currentTime + .35); } catch (e) {} }

// ================= Calendario =================
let calMes = new Date(); calMes.setDate(1);
function vCal() {
  const y = calMes.getFullYear(), m = calMes.getMonth(), f0 = hoy();
  const ini = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  const delMes = Object.keys(S.dias).filter(f => f.startsWith(`${y}-${pad(m + 1)}`));
  const fui = delMes.filter(f => S.dias[f].estado === 'fui').length, no = delMes.filter(f => S.dias[f].estado === 'no').length;
  let h = cabecera('Constancia', 'Calendario') + `<div class="mes"><button class="icono" id="prev">${SVG.izq}</button><div class="t2" style="font-size:26px">${MESES[m]} ${y}</div><button class="icono" id="next">${SVG.der}</button></div>
    <div class="cal">${'LMXJVSD'.split('').map(d => `<div class="dw">${d}</div>`).join('')}${'<div></div>'.repeat(ini)}`;
  for (let d = 1; d <= nd; d++) {
    const f = `${y}-${pad(m + 1)}-${pad(d)}`, x = S.dias[f];
    h += `<button class="d ${x ? x.estado : ''} ${f === f0 ? 'hoy' : ''} ${f > f0 ? 'fut' : ''}" data-f="${f}">${d}${x && x.estado === 'fui' && x.rutina ? `<small>${esc(x.rutina)}</small>` : ''}</button>`;
  }
  h += `</div><div class="leyenda"><span><i style="background:var(--lima)"></i>Fui</span><span><i style="background:rgba(255,92,108,.5)"></i>No fui</span><span class="sp" style="text-align:right">Toca un día para editarlo</span></div>
    <div class="sec"><span class="t2">Este mes</span></div><div class="stats"><div class="stat"><b class="lima">${fui}</b><span>días entrenados</span></div><div class="stat"><b>${no}</b><span>días sin ir</span></div><div class="stat"><b>${racha()}</b><span>semanas seguidas</span></div></div>`;
  $('#app').innerHTML = h;
  $('#prev').onclick = () => { calMes.setMonth(m - 1); vCal(); };
  $('#next').onclick = () => { calMes.setMonth(m + 1); vCal(); };
  $$('.d[data-f]').forEach(c => c.onclick = () => detalleDia(c.dataset.f));
}
function detalleDia(f) {
  if (f > hoy()) return;
  const x = S.dias[f], hechos = Object.entries(S.logs).filter(([, l]) => l.some(e => e.fecha === f));
  hoja(`<div class="eyebrow">${x && x.estado === 'fui' ? 'Entrenaste' : x && x.estado === 'no' ? 'No fuiste' : 'Sin marcar'}</div><div class="titulo" style="font-size:34px;margin:4px 0 14px">${fbonita(f)}</div>
    ${x && x.estado === 'fui' && x.series ? `<div class="meta" style="margin:0 0 14px"><div><b>${x.series}</b><span>series</span></div><div><b>${kg(x.volumen || 0)}</b><span>kg</span></div>${x.min ? `<div><b>${x.min}</b><span>min</span></div>` : ''}</div>` : ''}
    ${hechos.length ? `<div class="lista">${hechos.map(([id, l]) => `<div class="it">${foto(id)}<div class="sp"><div class="t3" style="font-size:14px">${esc(ej(id).nombre)}</div><div class="mut sm">${l.find(e => e.fecha === f).sets.map(s => `${kg(s.kg)}×${s.reps}`).join(' · ')}</div></div></div>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:16px"><button class="btn pri sp" id="mf">Fui</button><button class="btn sp" id="mn" style="margin:0">No fui</button></div>
    ${hechos.length ? '<button class="btn" style="margin-top:10px" id="mrev">Ver revisión / mandar a Claude</button>' : ''}
    ${x ? '<button class="btn sec2" style="margin-top:10px" id="mb">Quitar marca</button>' : ''}`, null, sh => {
    const rv = $('#mrev', sh); if (rv) rv.onclick = () => revision(f, x && x.rutina, hechos.map(([id]) => ({ ej: id, s: 3, r: [6, 8] })));
    $('#mf', sh).onclick = () => { S.dias[f] = Object.assign(S.dias[f] || {}, { estado: 'fui' }); guardar(); cerrarHoja(); vCal(); };
    $('#mn', sh).onclick = () => { S.dias[f] = Object.assign(S.dias[f] || {}, { estado: 'no' }); guardar(); cerrarHoja(); vCal(); };
    const b = $('#mb', sh); if (b) b.onclick = () => { delete S.dias[f]; guardar(); cerrarHoja(); vCal(); };
  });
}

// ================= Progreso =================
const e1rm = s => s.kg * (1 + s.reps / 30);
function vPesos() {
  const ids = Object.keys(S.logs).filter(id => S.logs[id].length);
  let h = cabecera('Tus pesos', 'Progreso');
  if (!ids.length) { $('#app').innerHTML = h + `<div class="vacio"><div class="titulo">Aún nada</div>Termina tu primer entreno y aquí verás el peso de cada máquina y cómo vas subiendo.</div>`; return; }
  const gr = {}; ids.forEach(id => (gr[ej(id).grupo] = gr[ej(id).grupo] || []).push(id));
  Object.keys(gr).forEach(g => {
    h += `<div class="sec"><span class="t2">${esc(g)}</span></div><div class="card lista" style="padding:6px 14px">` + gr[g].map(id => {
      const l = S.logs[id], top = Math.max(...l[l.length - 1].sets.map(s => s.kg)), prim = Math.max(...l[0].sets.map(s => s.kg)), dif = top - prim;
      return `<div class="it" data-info="${esc(id)}">${foto(id)}<div class="sp"><div class="t3" style="font-size:14.5px">${esc(ej(id).nombre)}</div><div class="mut xs">${l.length} sesiones · últ. ${fcorta(l[l.length - 1].fecha)}</div></div>
        <div><div class="peso">${kg(top)}<small>kg</small></div>${dif ? `<div class="${dif > 0 ? 'sube' : 'baja'}" style="text-align:right">${dif > 0 ? '+' : ''}${kg(dif)} kg</div>` : ''}</div></div>`;
    }).join('') + '</div>';
  });
  $('#app').innerHTML = h;
  $$('[data-info]').forEach(b => b.onclick = () => ficha(b.dataset.info));
}

// Ficha de ejercicio: foto grande + historial
function ficha(id) {
  const e = ej(id), l = S.logs[id] || [], pts = l.map(x => Math.max(...x.sets.map(s => s.kg)));
  let svg = '';
  if (pts.length > 1) {
    const mn = Math.min(...pts), mx = Math.max(...pts), W = 320, H = 130, rg = (mx - mn) || 1;
    const xy = pts.map((p, i) => [12 + i * (W - 24) / (pts.length - 1), H - 16 - (p - mn) / rg * (H - 36)]);
    svg = `<svg class="chart" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c8ff3d" stop-opacity=".35"/><stop offset="1" stop-color="#c8ff3d" stop-opacity="0"/></linearGradient></defs>
      <path d="M${xy[0][0]},${H} L${xy.map(p => p.join(',')).join(' L')} L${xy[xy.length - 1][0]},${H} Z" fill="url(#g)"/>
      <polyline fill="none" stroke="#c8ff3d" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${xy.map(p => p.join(',')).join(' ')}"/>
      ${xy.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#09090c" stroke="#c8ff3d" stroke-width="2.5"/>`).join('')}
      <text x="${W - 4}" y="14" text-anchor="end" fill="#8b8b97" font-size="12" font-family="Inter">${kg(mx)} kg</text></svg>`;
  }
  const best = l.flatMap(x => x.sets).reduce((a, s) => Math.max(a, e1rm(s)), 0);
  hoja(`<div class="fotogrande">${e.img ? `<img src="fotos/${e.img}" alt="">` : ''}</div>
    <div class="eyebrow">${esc(e.grupo)} · ${esc(e.tipo)}</div><div class="titulo" style="font-size:32px;margin:4px 0 12px">${esc(e.nombre)}</div><div class="row" style="margin:-4px 0 14px;gap:8px;flex-wrap:wrap">${videoBtn(id)}${ajusteHTML(id)}</div>
    ${l.length ? `<div class="meta" style="margin:0 0 6px"><div><b>${kg(Math.max(...pts))}</b><span>máx kg</span></div><div><b>${kg(Math.round(best * 2) / 2)}</b><span>1RM estimado</span></div><div><b>${l.length}</b><span>sesiones</span></div></div>${svg}
      <div class="lista">${l.slice().reverse().map(x => `<div class="it"><span class="mut sm" style="width:52px">${fcorta(x.fecha)}</span><span class="sp sm">${x.sets.map(s => `<b>${kg(s.kg)}</b>×${s.reps}`).join(' · ')}${x.nota ? `<br><span class="mut">💬 ${esc(x.nota)}</span>` : ''}</span></div>`).join('')}</div>`
      : `<p class="mut">Todavía no lo has hecho.${e.ori ? ` Peso orientativo para empezar: <b class="lima">${kg(e.ori)} kg</b>${porLado(e, e.ori)}.` : ''}</p>`}`);
  $$('.sheet [data-ajuste]').forEach(b => b.onclick = () => editarAjuste(id, () => ficha(id)));
}

// ================= Rutina =================
function vRut() {
  let h = cabecera('Torso · máquinas y poleas', 'Rutina') + `<p class="mut sm" style="margin:-6px 0 16px">Los días van rotando: al terminar uno pasa el siguiente. Toca un día para editarlo.</p>`;
  S.rutina.forEach((d, i) => {
    const prox = i === S.siguiente % S.rutina.length, n = d.ejercicios.length;
    h += `<div class="dia ${prox ? 'prox' : ''}" data-edit="${i}"><div class="row"><div class="sp"><div class="eyebrow ${prox ? 'lima' : ''}">${prox ? 'Próximo · ' : ''}Día ${esc(d.id)}</div><div class="t2" style="font-size:27px;margin-top:4px">${esc(d.nombre)}</div></div><div class="mut sm">~${minutos(d)} min</div></div>
      <div class="chips">${grupos(d).map(g => `<span class="chip">${esc(g)}</span>`).join('')}</div>
      <div class="pila">${d.ejercicios.slice(0, 5).map(x => foto(x.ej)).join('')}${n > 5 ? `<div class="mas">+${n - 5}</div>` : ''}</div></div>`;
  });
  h += `<button class="btn sec2" id="nuevodia">${SVG.mas.replace('<svg', '<svg width="18"')} Añadir día</button>
    <div class="sec"><span class="t2">Copia de seguridad</span></div><p class="mut sm" style="margin-bottom:12px">Tus datos viven en este móvil. Exporta una copia de vez en cuando por si cambias de teléfono.</p>
    <div class="row"><button class="btn sp" id="exp">Exportar</button><button class="btn sp" id="imp" style="margin:0">Importar</button></div>
    <input type="file" id="fimp" accept="application/json,.json" hidden>
    <div class="sec"><span class="t2">Revisión con Claude</span></div><p class="mut sm" style="margin-bottom:10px">Correo al que se mandan los resúmenes de entreno (con tus comentarios) para que Claude los revise.</p>
    <input class="campo" id="correo" type="email" placeholder="tu@correo.com" value="${esc(S.correo || '')}">
    <button class="btn sec2" style="margin-top:10px" id="reset">Restaurar rutina inicial</button>`;
  $('#app').innerHTML = h;
  $$('[data-edit]').forEach(b => b.onclick = () => editarDia(+b.dataset.edit));
  $('#nuevodia').onclick = () => { const id = 'ABCDEFGHIJ'[S.rutina.length] || String(S.rutina.length + 1); S.rutina.push({ id, nombre: 'Nuevo día', ejercicios: [] }); guardar(); editarDia(S.rutina.length - 1); };
  $('#correo').onchange = e => { S.correo = e.target.value.trim(); guardar(); toast('Correo guardado'); };
  $('#exp').onclick = exportar; $('#imp').onclick = () => $('#fimp').click(); $('#fimp').onchange = importar;
  $('#reset').onclick = () => { if (confirm('¿Volver a la rutina inicial? Tu historial de pesos se mantiene.')) { S.rutina = clone(RUTINA_INICIAL); S.siguiente = 0; guardar(); vRut(); } };
}

function editarDia(i) {
  const d = S.rutina[i];
  const pintar = () => hoja(`<div class="eyebrow">Editar día ${esc(d.id)}</div><input class="campo" id="dn" value="${esc(d.nombre)}" style="margin:8px 0 14px;font-weight:700;font-size:17px">
    <div class="ejs">${d.ejercicios.map((x, k) => `<div class="ejr" style="flex-wrap:wrap;padding:10px">${foto(x.ej)}<div class="sp"><div class="t3" style="font-size:14px">${esc(ej(x.ej).nombre)}</div></div>
      <button class="icono" data-up="${k}" style="transform:rotate(90deg)">${SVG.izq}</button><button class="icono" data-rm="${k}" style="color:var(--rojo)">✕</button>
      <div class="row xs mut" style="width:100%;gap:6px;margin-top:8px">Series<input type="number" class="num" data-s="${k}" value="${x.s}"> Reps<input type="number" class="num" data-r0="${k}" value="${x.r[0]}">–<input type="number" class="num" data-r1="${k}" value="${x.r[1]}"> Desc.<input type="number" class="num" data-d="${k}" value="${x.d}" style="width:64px">s</div></div>`).join('')}</div>
    <button class="btn pri" id="addej" style="margin-top:12px">Añadir ejercicio</button>
    <div class="row" style="margin-top:10px"><button class="btn sp" id="sig">Que sea el próximo</button><button class="btn sp" id="deldia" style="margin:0;color:var(--rojo)">Borrar día</button></div>`, () => vRut(), sh => {
    $('#dn', sh).oninput = e => { d.nombre = e.target.value; guardar(); };
    const num = (sel, fn) => $$(sel, sh).forEach(n => n.oninput = () => { fn(d.ejercicios[n.getAttribute(sel.slice(1, -1))], +n.value); guardar(); });
    num('[data-s]', (x, v) => x.s = Math.max(1, v || 1)); num('[data-r0]', (x, v) => x.r[0] = v || 1); num('[data-r1]', (x, v) => x.r[1] = v || 1); num('[data-d]', (x, v) => x.d = v || 60);
    $$('[data-rm]', sh).forEach(b => b.onclick = () => { d.ejercicios.splice(+b.dataset.rm, 1); guardar(); pintar(); });
    $$('[data-up]', sh).forEach(b => b.onclick = () => { const k = +b.dataset.up; if (k > 0) { [d.ejercicios[k - 1], d.ejercicios[k]] = [d.ejercicios[k], d.ejercicios[k - 1]]; guardar(); pintar(); } });
    $('#addej', sh).onclick = () => elegirEjercicio(id => { d.ejercicios.push({ ej: id, s: 3, r: [6, 8], d: 90 }); guardar(); pintar(); });
    $('#sig', sh).onclick = () => { S.siguiente = i; guardar(); cerrarHoja(); toast('Será el próximo entreno'); };
    $('#deldia', sh).onclick = () => { if (S.rutina.length > 1 && confirm('¿Borrar este día?')) { S.rutina.splice(i, 1); S.siguiente = 0; guardar(); cerrarHoja(); } };
  });
  pintar();
}

function elegirEjercicio(cb, grupoIni) {
  const gs = [...new Set(catalogo().map(e => e.grupo))];
  let g = gs.includes(grupoIni) ? grupoIni : gs[0];
  const volver = alCerrar; alCerrar = null;
  const pintar = () => hoja(`<div class="t2" style="margin-bottom:12px">Elige máquina</div>
    <div class="tabs">${gs.map(x => `<button class="${x === g ? 'on' : ''}" data-g="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div class="grid-ej">${catalogo().filter(e => e.grupo === g).map(e => `<button class="gi" data-pick="${esc(e.id)}">${foto(e.id)}<div class="t">${esc(e.nombre)}</div><div class="xs mut" style="margin:0 4px 4px">${esc(e.tipo)}</div></button>`).join('')}</div>
    <div class="sec" style="margin-top:22px"><span class="t2" style="font-size:18px">¿No está tu máquina?</span></div>
    <div class="row"><input class="campo sp" id="pn" placeholder="Nombre de la máquina"><button class="mini l" id="padd" style="height:50px">Crear</button></div>`, volver, sh => {
    $$('[data-g]', sh).forEach(b => b.onclick = () => { g = b.dataset.g; pintar(); });
    $$('[data-pick]', sh).forEach(b => b.onclick = () => { alCerrar = null; cerrarHoja(); cb(b.dataset.pick); });
    $('#padd', sh).onclick = () => { const n = $('#pn', sh).value.trim(); if (!n) return; const id = 'p_' + Date.now(); S.propios.push({ id, nombre: n, grupo: g, tipo: 'Máquina', inc: 2.5 }); guardar(); alCerrar = null; cerrarHoja(); cb(id); };
  });
  pintar();
}

// ================= Hoja inferior =================
let alCerrar = null;
function hoja(html, onClose, wire) {
  const old = $('.sheet-bg'); if (old) old.remove();
  alCerrar = onClose || null;
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet"><div class="bar"></div>${html}<button class="btn sec2" style="margin-top:16px" data-cerrar>Cerrar</button></div>`;
  bg.onclick = e => { if (e.target === bg) cerrarHoja(); };
  document.body.appendChild(bg);
  $('[data-cerrar]', bg).onclick = () => cerrarHoja();
  if (wire) wire($('.sheet', bg));
}
function cerrarHoja() { const bg = $('.sheet-bg'); if (bg) bg.remove(); const f = alCerrar; alCerrar = null; if (f) f(); }

// ================= Copias =================
async function exportar() {
  const nombre = `migym-${hoy()}.json`, file = new File([JSON.stringify(S)], nombre, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Copia Mi Gym' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = nombre; a.click();
}
function importar(e) {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => { const d = JSON.parse(t); if (!d.rutina || !d.logs) throw 0; if (confirm('Esto sustituye los datos de este móvil por los de la copia. ¿Seguir?')) { S = migrar(d); guardar(); render(); toast('Copia importada'); } })
    .catch(() => toast('Ese archivo no es una copia válida'));
}

// ================= Actualización automática =================
// En el móvil la app se reanuda sin recargar: al abrirla o volver a ella mira si hay versión nueva y se recarga.
// Es seguro: todo (incluido el entreno en curso) está guardado en localStorage.
async function comprobarVersion() {
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.text()).trim();
    if (!v || v === BUILD) return;
    const k = 'migym.recarga.' + v, n = +(sessionStorage.getItem(k) || 0);
    if (n >= 2) return; // evita bucles si GitHub aún sirve la versión vieja
    sessionStorage.setItem(k, n + 1);
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update().catch(() => {});
    location.reload();
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') comprobarVersion(); });
setInterval(comprobarVersion, 5 * 60 * 1000);

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
comprobarVersion();
