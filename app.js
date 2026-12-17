'use strict';
// ---------- Estado ----------
const KEY = 'migym.v1';
const clone = o => JSON.parse(JSON.stringify(o));
function cargar() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.rutina) return s; } catch (e) {}
  return { rutina: clone(RUTINA_INICIAL), siguiente: 0, dias: {}, logs: {}, activa: null, propios: [] };
}
let S = cargar();
S.propios = S.propios || [];
function guardar() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar'); } }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

const $ = (sel, el = document) => el.querySelector(sel);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const fstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoy = () => fstr(new Date());
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const fbonita = f => { const d = new Date(f + 'T12:00'); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const fcorta = f => { const d = new Date(f + 'T12:00'); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
const kg = n => (Math.round(n * 100) / 100).toString().replace('.', ',');

function catalogo() { return CATALOGO.concat(S.propios); }
function ej(id) { return catalogo().find(e => e.id === id) || { id, nombre: id, grupo: '—', tipo: '', inc: 2.5 }; }
function diaRutina(id) { return S.rutina.find(d => d.id === id); }

function toast(m) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = m;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}

// ---------- Progresión ----------
function ultimo(ejId, antesDe) {
  const l = (S.logs[ejId] || []).filter(x => !antesDe || x.fecha < antesDe);
  return l.length ? l[l.length - 1] : null;
}
// Doble progresión: si todas las series llegan al tope de reps, sube peso; si no, mismo peso y más reps.
function sugerencia(item) {
  const e = ej(item.ej), u = ultimo(item.ej, S.activa ? S.activa.fecha : null);
  if (!u || !u.sets.length) return { kg: null, txt: 'Primera vez: busca un peso con el que llegues justo a ' + item.r[1] + ' reps.' };
  const base = Math.max(...u.sets.map(s => +s.kg || 0));
  const top = u.sets.filter(s => (+s.kg || 0) === base);
  const todas = top.length >= item.s && top.every(s => (+s.reps || 0) >= item.r[1]);
  if (todas) {
    const n = e.asistida ? Math.max(0, base - e.inc) : base + e.inc;
    return { kg: n, sube: true, txt: (e.asistida ? 'Quita asistencia: ' : 'Sube a ') + `<b>${kg(n)} kg</b> (la última vez completaste todas las series)` };
  }
  return { kg: base, txt: `Mantén <b>${kg(base)} kg</b> e intenta sacar más reps (objetivo ${item.r[1]})` };
}

// ---------- Navegación ----------
const ICON = {
  hoy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  pesos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 20h18M6 16l4-5 3 3 6-8"/></svg>',
  rut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
};
const TABS = [['hoy', 'Hoy'], ['cal', 'Calendario'], ['pesos', 'Pesos'], ['rut', 'Rutina']];
let tab = 'hoy';
function nav() {
  $('#nav').innerHTML = TABS.map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${ICON[k]}${n}</button>`).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) { tab = b.dataset.tab; render(); window.scrollTo(0, 0); }
});
function render() { nav(); ({ hoy: vHoy, cal: vCal, pesos: vPesos, rut: vRut })[tab](); }

// ---------- HOY ----------
function racha() {
  // Semanas seguidas (hasta la actual) con al menos un entreno.
  const fui = Object.keys(S.dias).filter(f => S.dias[f].estado === 'fui');
  const sem = new Set(fui.map(f => lunes(f)));
  let n = 0, d = new Date(lunes(hoy()) + 'T12:00');
  if (!sem.has(fstr(d))) d.setDate(d.getDate() - 7);
  while (sem.has(fstr(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}
function lunes(f) { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fstr(d); }

function vHoy() {
  const f = hoy(), dia = S.dias[f], app = $('#app');
  if (S.activa) return vEntreno();
  const sig = S.rutina[S.siguiente % S.rutina.length];
  const semana = Object.keys(S.dias).filter(x => S.dias[x].estado === 'fui' && lunes(x) === lunes(f)).length;
  let h = `<div class="mut small">${fbonita(f)}</div><h1>Hoy</h1>
    <div class="stats"><div class="stat"><b>${semana}</b><span>esta semana</span></div>
    <div class="stat"><b>${racha()}</b><span>semanas seguidas</span></div>
    <div class="stat"><b>${Object.values(S.dias).filter(x => x.estado === 'fui').length}</b><span>entrenos</span></div></div>`;
  if (dia && dia.estado === 'fui') {
    const r = diaRutina(dia.rutina);
    h += `<div class="card hero"><div class="big">✅ Entreno hecho</div><div class="mut">${esc(r ? r.nombre : '')} · ${dia.series || 0} series · ${kg(dia.volumen || 0)} kg movidos</div></div>
      <div class="card"><div class="mut small">El próximo día toca</div><div class="big">${esc(sig.id)} · ${esc(sig.nombre)}</div></div>
      <button class="ghost full" id="rehacer">Hacer otro entreno hoy</button>`;
  } else if (dia && dia.estado === 'no') {
    h += `<div class="card"><div class="big">😴 Hoy no vas</div><div class="mut">Marcado como día sin gym. Toca <b>${esc(sig.nombre)}</b> la próxima vez.</div></div>
      <button class="pri full" id="empezar">Al final sí voy: empezar ${esc(sig.id)}</button>`;
  } else {
    h += `<div class="card hero"><div class="mut small">Hoy toca</div><div class="big">Día ${esc(sig.id)} · ${esc(sig.nombre)}</div>
      <div class="mut small">${sig.ejercicios.length} ejercicios · ${sig.ejercicios.reduce((a, x) => a + x.s, 0)} series</div></div>
      <div class="card">${sig.ejercicios.map(x => `<div class="row" style="padding:4px 0"><span class="sp">${esc(ej(x.ej).nombre)}</span><span class="mut small">${x.s}×${x.r[0]}-${x.r[1]}</span></div>`).join('')}</div>
      <button class="pri full" id="empezar">Empezar entreno</button>
      <div class="row" style="margin-top:10px"><select id="otro" class="sp">${S.rutina.map((d, i) => `<option value="${i}" ${i === S.siguiente % S.rutina.length ? 'selected' : ''}>Cambiar a: ${esc(d.id)} · ${esc(d.nombre)}</option>`).join('')}</select></div>
      <button class="ghost full" style="margin-top:10px" id="nofui">Hoy no voy al gym</button>`;
  }
  app.innerHTML = h;
  const b = $('#empezar'); if (b) b.onclick = () => empezar(S.siguiente % S.rutina.length);
  const o = $('#otro'); if (o) o.onchange = () => { S.siguiente = +o.value; guardar(); vHoy(); };
  const n = $('#nofui'); if (n) n.onclick = () => { S.dias[f] = { estado: 'no' }; guardar(); vHoy(); };
  const r = $('#rehacer'); if (r) r.onclick = () => empezar(S.siguiente % S.rutina.length);
}

function empezar(idx) {
  const d = S.rutina[idx];
  S.activa = {
    fecha: hoy(), rutina: d.id, idx, inicio: Date.now(),
    items: d.ejercicios.map(x => {
      const sg = sugerencia(x), u = ultimo(x.ej);
      return { ...clone(x), sets: Array.from({ length: x.s }, (_, i) => ({ kg: sg.kg ?? '', reps: '', hecho: false, ph: u && u.sets[i] ? u.sets[i].reps : x.r[1] })) };
    }),
  };
  guardar(); render();
}

function vEntreno() {
  const a = S.activa, d = diaRutina(a.rutina) || { nombre: '' };
  let h = `<div class="row"><div class="sp"><div class="mut small">Entrenando · ${fbonita(a.fecha)}</div><h1>Día ${esc(a.rutina)}</h1><div class="mut">${esc(d.nombre)}</div></div>
    <button class="mini ghost" id="cancel">Cancelar</button></div>`;
  a.items.forEach((it, i) => {
    const e = ej(it.ej), u = ultimo(it.ej, a.fecha), sg = sugerencia(it);
    const hechas = it.sets.filter(s => s.hecho).length;
    h += `<div class="card ej"><div class="row"><h3 class="sp">${esc(e.nombre)}</h3><span class="pill ${hechas === it.sets.length ? 'ok' : 'acc'}">${hechas}/${it.sets.length}</span></div>
      <div class="mut small">${esc(e.grupo)} · ${esc(e.tipo)} · ${it.r[0]}-${it.r[1]} reps · descanso ${Math.round(it.d / 60 * 10) / 10} min</div>
      ${u ? `<div class="small mut" style="margin-top:6px">Última (${fcorta(u.fecha)}): ${u.sets.map(s => `${kg(s.kg)}×${s.reps}`).join(' · ')}</div>` : ''}
      <div class="sug">${sg.txt}</div>
      <div class="sets"><div class="hd">#</div><div class="hd">kg</div><div class="hd">reps</div><div></div>
      ${it.sets.map((s, j) => `<div class="n">${j + 1}</div>
        <input type="number" inputmode="decimal" step="0.25" value="${s.kg}" data-i="${i}" data-j="${j}" data-k="kg" class="${s.hecho ? 'done' : ''}">
        <input type="number" inputmode="numeric" value="${s.reps}" placeholder="${s.ph}" data-i="${i}" data-j="${j}" data-k="reps" class="${s.hecho ? 'done' : ''}">
        <button class="chk ${s.hecho ? 'on' : ''}" data-i="${i}" data-j="${j}">✓</button>`).join('')}
      </div>
      <div class="row" style="margin-top:8px"><button class="mini ghost" data-add="${i}">+ serie</button><button class="mini ghost" data-del="${i}">− serie</button><span class="sp"></span><button class="mini ghost" data-swap="${i}">Cambiar máquina</button></div>
    </div>`;
  });
  h += `<button class="ok full" id="fin">Terminar entreno</button><div style="height:90px"></div>`;
  $('#app').innerHTML = h;

  $('#app').querySelectorAll('input[data-k]').forEach(inp => inp.oninput = () => {
    const s = a.items[inp.dataset.i].sets[inp.dataset.j]; s[inp.dataset.k] = inp.value; guardar();
  });
  $('#app').querySelectorAll('.chk').forEach(b => b.onclick = () => {
    const it = a.items[b.dataset.i], s = it.sets[b.dataset.j];
    if (!s.hecho && s.reps === '') s.reps = String(s.ph);
    if (!s.hecho && (s.kg === '' || s.kg == null)) { toast('Pon el peso primero'); return; }
    s.hecho = !s.hecho;
    // Copia el peso a las series siguientes vacías
    if (s.hecho) it.sets.forEach((x, k) => { if (k > +b.dataset.j && !x.hecho) x.kg = s.kg; });
    guardar(); vEntreno();
    if (s.hecho) iniciarTimer(it.d);
  });
  $('#app').querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const it = a.items[b.dataset.add]; const l = it.sets[it.sets.length - 1]; it.sets.push({ kg: l ? l.kg : '', reps: '', hecho: false, ph: it.r[1] }); guardar(); vEntreno(); });
  $('#app').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const it = a.items[b.dataset.del]; if (it.sets.length > 1) it.sets.pop(); guardar(); vEntreno(); });
  $('#app').querySelectorAll('[data-swap]').forEach(b => b.onclick = () => elegirEjercicio(id => {
    const it = a.items[b.dataset.swap]; it.ej = id; const sg = sugerencia(it); it.sets.forEach(s => { if (!s.hecho) s.kg = sg.kg ?? ''; }); guardar(); vEntreno();
  }, ej(a.items[b.dataset.swap].ej).grupo));
  $('#cancel').onclick = () => { if (confirm('¿Descartar este entreno? No se guardará nada.')) { S.activa = null; guardar(); pararTimer(); render(); } };
  $('#fin').onclick = terminar;
}

function terminar() {
  const a = S.activa;
  let series = 0, vol = 0;
  a.items.forEach(it => {
    const sets = it.sets.filter(s => s.hecho && s.kg !== '').map(s => ({ kg: +s.kg, reps: +s.reps || 0 }));
    if (!sets.length) return;
    series += sets.length; vol += sets.reduce((x, s) => x + s.kg * s.reps, 0);
    const l = S.logs[it.ej] = S.logs[it.ej] || [];
    const prev = l.findIndex(x => x.fecha === a.fecha);
    if (prev >= 0) l[prev].sets = l[prev].sets.concat(sets); else l.push({ fecha: a.fecha, sets });
    l.sort((x, y) => x.fecha < y.fecha ? -1 : 1);
  });
  if (!series && !confirm('No has marcado ninguna serie como hecha. ¿Terminar igualmente?')) return;
  S.dias[a.fecha] = { estado: series ? 'fui' : (S.dias[a.fecha] || {}).estado || 'no', rutina: a.rutina, series, volumen: Math.round(vol), min: Math.round((Date.now() - a.inicio) / 60000) };
  if (series) S.siguiente = (a.idx + 1) % S.rutina.length;
  S.activa = null; guardar(); pararTimer(); render();
  if (series) toast(`💪 Guardado: ${series} series`);
}

// ---------- Temporizador de descanso ----------
let tEnd = 0, tInt = null;
function iniciarTimer(seg) {
  tEnd = Date.now() + seg * 1000; pararTimer(true);
  let el = $('.timer');
  if (!el) { el = document.createElement('div'); el.className = 'timer'; document.body.appendChild(el); }
  el.innerHTML = `<span>Descanso</span><span class="t"></span><span class="sp"></span><button class="mini" id="t30">+30s</button><button class="mini" id="tx">✕</button>`;
  $('#t30').onclick = () => { tEnd += 30000; tick(); };
  $('#tx').onclick = () => pararTimer();
  tick(); tInt = setInterval(tick, 250);
}
function tick() {
  const el = $('.timer'); if (!el) return;
  const r = Math.max(0, Math.ceil((tEnd - Date.now()) / 1000));
  $('.t', el).textContent = `${Math.floor(r / 60)}:${pad(r % 60)}`;
  if (r <= 0) { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); beep(); el.querySelector('span').textContent = '¡A por la siguiente!'; clearInterval(tInt); tInt = null; setTimeout(() => pararTimer(), 4000); }
}
function pararTimer(keep) { if (tInt) clearInterval(tInt); tInt = null; if (!keep) { const el = $('.timer'); if (el) el.remove(); } }
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .2; o.start(); o.stop(c.currentTime + .4); } catch (e) {} }

// ---------- CALENDARIO ----------
let calMes = new Date(); calMes.setDate(1);
function vCal() {
  const y = calMes.getFullYear(), m = calMes.getMonth(), f0 = hoy();
  const primero = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  const delMes = Object.keys(S.dias).filter(f => f.startsWith(`${y}-${pad(m + 1)}`));
  const fui = delMes.filter(f => S.dias[f].estado === 'fui').length, no = delMes.filter(f => S.dias[f].estado === 'no').length;
  let h = `<h1>Calendario</h1><div class="row" style="margin:8px 0 12px"><button class="mini" id="prev">‹</button><div class="sp big" style="text-align:center;font-size:19px;text-transform:capitalize">${MESES[m]} ${y}</div><button class="mini" id="next">›</button></div>
    <div class="cal">${['L','M','X','J','V','S','D'].map(d => `<div class="dw">${d}</div>`).join('')}${'<div></div>'.repeat(primero)}`;
  for (let d = 1; d <= nd; d++) {
    const f = `${y}-${pad(m + 1)}-${pad(d)}`, x = S.dias[f];
    h += `<div class="d ${x ? x.estado : ''} ${f === f0 ? 'hoy' : ''} ${f > f0 ? 'fut' : ''}" data-f="${f}">${d}${x && x.rutina && x.estado === 'fui' ? `<small>${esc(x.rutina)}</small>` : ''}</div>`;
  }
  h += `</div><div class="stats" style="margin-top:14px"><div class="stat"><b>${fui}</b><span>días que fui</span></div><div class="stat"><b>${no}</b><span>días que no</span></div><div class="stat"><b>${racha()}</b><span>semanas seguidas</span></div></div>
    <p class="mut small">Toca un día pasado para marcar si fuiste o no. Verde = fui · rojo = no fui.</p><div id="detalle"></div>`;
  $('#app').innerHTML = h;
  $('#prev').onclick = () => { calMes.setMonth(calMes.getMonth() - 1); vCal(); };
  $('#next').onclick = () => { calMes.setMonth(calMes.getMonth() + 1); vCal(); };
  $('#app').querySelectorAll('.d[data-f]').forEach(c => c.onclick = () => detalleDia(c.dataset.f));
}
function detalleDia(f) {
  if (f > hoy()) return;
  const x = S.dias[f], hechos = Object.entries(S.logs).filter(([, l]) => l.some(e => e.fecha === f));
  let h = `<div class="card"><div class="big" style="font-size:18px;text-transform:capitalize">${fbonita(f)}</div>`;
  if (x && x.estado === 'fui') h += `<div class="mut">Día ${esc(x.rutina || '')} · ${x.series || 0} series · ${kg(x.volumen || 0)} kg${x.min ? ` · ${x.min} min` : ''}</div>`;
  h += hechos.map(([id, l]) => `<div class="small" style="margin-top:6px"><b>${esc(ej(id).nombre)}</b>: ${l.find(e => e.fecha === f).sets.map(s => `${kg(s.kg)}×${s.reps}`).join(' · ')}</div>`).join('');
  h += `<div class="grid2" style="margin-top:12px"><button class="ok" id="mfui">Fui</button><button id="mno">No fui</button></div>${x ? '<button class="ghost full" style="margin-top:8px" id="mborra">Quitar marca</button>' : ''}</div>`;
  $('#detalle').innerHTML = h;
  $('#mfui').onclick = () => { S.dias[f] = Object.assign(S.dias[f] || {}, { estado: 'fui' }); guardar(); vCal(); };
  $('#mno').onclick = () => { S.dias[f] = Object.assign(S.dias[f] || {}, { estado: 'no' }); guardar(); vCal(); };
  const b = $('#mborra'); if (b) b.onclick = () => { delete S.dias[f]; guardar(); vCal(); };
  $('#detalle').scrollIntoView({ behavior: 'smooth' });
}

// ---------- PESOS ----------
function e1rm(s) { return s.kg * (1 + s.reps / 30); }
function vPesos() {
  const ids = Object.keys(S.logs).filter(id => S.logs[id].length);
  let h = `<h1>Pesos</h1><p class="mut small">Lo último que moviste en cada máquina. Toca una para ver cómo has progresado.</p>`;
  if (!ids.length) h += `<div class="empty">Aún no hay pesos guardados.<br>Termina tu primer entreno y aparecerán aquí.</div>`;
  const grupos = {};
  ids.forEach(id => { const g = ej(id).grupo; (grupos[g] = grupos[g] || []).push(id); });
  Object.keys(grupos).forEach(g => {
    h += `<h2>${esc(g)}</h2><div class="card list">` + grupos[g].map(id => {
      const l = S.logs[id], u = l[l.length - 1], top = Math.max(...u.sets.map(s => s.kg));
      const best = Math.max(...l.flatMap(x => x.sets.map(s => s.kg)));
      const prev = l.length > 1 ? Math.max(...l[l.length - 2].sets.map(s => s.kg)) : null;
      const tend = prev == null ? '' : top > prev ? '<span style="color:var(--ok)">▲</span>' : top < prev ? '<span style="color:var(--no)">▼</span>' : '<span class="mut">=</span>';
      return `<div class="it" data-ej="${esc(id)}"><div class="sp"><div>${esc(ej(id).nombre)}</div><div class="mut small">${fcorta(u.fecha)} · máx ${kg(best)} kg</div></div><div class="big" style="font-size:19px">${kg(top)} <span class="small mut">kg</span> ${tend}</div></div>`;
    }).join('') + `</div>`;
  });
  $('#app').innerHTML = h;
  $('#app').querySelectorAll('[data-ej]').forEach(it => it.onclick = () => historial(it.dataset.ej));
}
function historial(id) {
  const l = S.logs[id] || [], pts = l.map(x => Math.max(...x.sets.map(s => s.kg)));
  let svg = '';
  if (pts.length > 1) {
    const mn = Math.min(...pts), mx = Math.max(...pts), W = 300, H = 110, rg = (mx - mn) || 1;
    const xy = pts.map((p, i) => [10 + i * (W - 20) / (pts.length - 1), H - 12 - (p - mn) / rg * (H - 30)]);
    svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline fill="none" stroke="#ff5a1f" stroke-width="3" stroke-linejoin="round" points="${xy.map(p => p.join(',')).join(' ')}"/>${xy.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#ff8a4c"/>`).join('')}<text x="10" y="14" fill="#9aa0ad" font-size="12">${kg(mx)} kg</text><text x="10" y="${H - 1}" fill="#9aa0ad" font-size="12">${kg(mn)} kg</text></svg>`;
  }
  const best = l.flatMap(x => x.sets).reduce((a, s) => e1rm(s) > a ? e1rm(s) : a, 0);
  hoja(`<h2 style="margin-top:0">${esc(ej(id).nombre)}</h2><div class="mut small">${esc(ej(id).grupo)} · ${esc(ej(id).tipo)} · 1RM estimado ${kg(Math.round(best * 2) / 2)} kg</div>
    ${svg}<div class="list hist">${l.slice().reverse().map(x => `<div class="it"><span class="mut" style="width:58px">${fcorta(x.fecha)}</span><span class="sp">${x.sets.map(s => `${kg(s.kg)}×${s.reps}`).join(' · ')}</span></div>`).join('')}</div>`);
}

// ---------- RUTINA ----------
function vRut() {
  let h = `<h1>Rutina</h1><p class="mut small">Se va rotando: cuando terminas un día, el siguiente pasa a ser el de la lista. Solo máquinas y poleas, sin pierna.</p>`;
  S.rutina.forEach((d, i) => {
    h += `<div class="card"><div class="row"><div class="sp"><span class="pill ${i === S.siguiente % S.rutina.length ? 'acc' : ''}">${i === S.siguiente % S.rutina.length ? 'Próximo' : 'Día ' + esc(d.id)}</span>
      <div class="big" style="font-size:19px;margin-top:4px">${esc(d.id)} · ${esc(d.nombre)}</div></div><button class="mini" data-edit="${i}">Editar</button></div>
      ${d.ejercicios.map(x => `<div class="row small" style="padding:3px 0"><span class="sp">${esc(ej(x.ej).nombre)}</span><span class="mut">${x.s}×${x.r[0]}-${x.r[1]}</span></div>`).join('')}</div>`;
  });
  h += `<button class="ghost full" id="nuevodia">+ Añadir día</button>
    <h2>Copia de seguridad</h2><p class="mut small">Los datos se guardan en este móvil. Haz una copia de vez en cuando por si cambias de teléfono.</p>
    <div class="grid2"><button id="exp">Exportar copia</button><button id="imp">Importar copia</button></div>
    <input type="file" id="fimp" accept="application/json,.json" hidden>
    <button class="ghost full" style="margin-top:10px" id="reset">Restaurar rutina inicial</button>`;
  $('#app').innerHTML = h;
  $('#app').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editarDia(+b.dataset.edit));
  $('#nuevodia').onclick = () => { const ids = 'ABCDEFGHIJ'; const id = ids[S.rutina.length] || String(S.rutina.length + 1); S.rutina.push({ id, nombre: 'Nuevo día', ejercicios: [] }); guardar(); editarDia(S.rutina.length - 1); };
  $('#exp').onclick = exportar;
  $('#imp').onclick = () => $('#fimp').click();
  $('#fimp').onchange = importar;
  $('#reset').onclick = () => { if (confirm('¿Volver a la rutina inicial? Tus pesos e historial se mantienen.')) { S.rutina = clone(RUTINA_INICIAL); S.siguiente = 0; guardar(); vRut(); } };
}

function editarDia(i) {
  const d = S.rutina[i];
  const pintar = () => {
    hoja(`<h2 style="margin-top:0">Editar día ${esc(d.id)}</h2>
      <input id="dn" value="${esc(d.nombre)}" style="width:100%">
      <div class="list" style="margin-top:8px">${d.ejercicios.map((x, k) => `<div class="it" style="flex-wrap:wrap">
        <div class="sp" style="min-width:60%"><b>${esc(ej(x.ej).nombre)}</b></div>
        <button class="mini" data-up="${k}">↑</button><button class="mini" data-rm="${k}">✕</button>
        <div class="row small" style="width:100%">Series <input type="number" data-s="${k}" value="${x.s}" style="width:56px;font-size:15px"> Reps <input type="number" data-r0="${k}" value="${x.r[0]}" style="width:56px;font-size:15px">–<input type="number" data-r1="${k}" value="${x.r[1]}" style="width:56px;font-size:15px"> Desc. <input type="number" data-d="${k}" value="${x.d}" style="width:66px;font-size:15px">s</div>
      </div>`).join('')}</div>
      <button class="pri full" id="addej" style="margin-top:10px">+ Añadir ejercicio</button>
      <div class="grid2" style="margin-top:10px"><button id="sig">Que sea el próximo</button><button id="deldia" style="color:var(--no)">Borrar día</button></div>`, () => vRut());
    const sh = $('.sheet');
    $('#dn', sh).oninput = e => { d.nombre = e.target.value; guardar(); };
    sh.querySelectorAll('[data-s]').forEach(n => n.oninput = () => { d.ejercicios[n.dataset.s].s = Math.max(1, +n.value || 1); guardar(); });
    sh.querySelectorAll('[data-r0]').forEach(n => n.oninput = () => { d.ejercicios[n.dataset.r0].r[0] = +n.value || 1; guardar(); });
    sh.querySelectorAll('[data-r1]').forEach(n => n.oninput = () => { d.ejercicios[n.dataset.r1].r[1] = +n.value || 1; guardar(); });
    sh.querySelectorAll('[data-d]').forEach(n => n.oninput = () => { d.ejercicios[n.dataset.d].d = +n.value || 60; guardar(); });
    sh.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { d.ejercicios.splice(+b.dataset.rm, 1); guardar(); pintar(); });
    sh.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const k = +b.dataset.up; if (k > 0) { [d.ejercicios[k - 1], d.ejercicios[k]] = [d.ejercicios[k], d.ejercicios[k - 1]]; guardar(); pintar(); } });
    $('#addej', sh).onclick = () => elegirEjercicio(id => { d.ejercicios.push({ ej: id, s: 3, r: [8, 12], d: 90 }); guardar(); pintar(); });
    $('#sig', sh).onclick = () => { S.siguiente = i; guardar(); cerrarHoja(); vRut(); toast('Será el próximo entreno'); };
    $('#deldia', sh).onclick = () => { if (S.rutina.length > 1 && confirm('¿Borrar este día?')) { S.rutina.splice(i, 1); S.siguiente = 0; guardar(); cerrarHoja(); vRut(); } };
  };
  pintar();
}

function elegirEjercicio(cb, grupoIni) {
  const grupos = [...new Set(catalogo().map(e => e.grupo))];
  let g = grupoIni && grupos.includes(grupoIni) ? grupoIni : grupos[0];
  const pintar = () => {
    hoja(`<h2 style="margin-top:0">Elegir máquina</h2>
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px">${grupos.map(x => `<button class="mini ${x === g ? 'pri' : ''}" data-g="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <div class="list">${catalogo().filter(e => e.grupo === g).map(e => `<div class="it" data-pick="${esc(e.id)}"><span class="sp">${esc(e.nombre)}</span><span class="pill">${esc(e.tipo)}</span></div>`).join('')}</div>
      <h2>¿No está tu máquina?</h2><div class="row"><input id="pn" class="sp" placeholder="Nombre de la máquina"><button class="pri" id="padd">Crear</button></div>`);
    const sh = $('.sheet');
    sh.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { g = b.dataset.g; pintar(); });
    sh.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { cerrarHoja(); cb(b.dataset.pick); });
    $('#padd', sh).onclick = () => {
      const n = $('#pn', sh).value.trim(); if (!n) return;
      const id = 'p_' + Date.now(); S.propios.push({ id, nombre: n, grupo: g, tipo: 'Máquina', inc: 2.5 }); guardar(); cerrarHoja(); cb(id);
    };
  };
  pintar();
}

// ---------- Hoja inferior ----------
let alCerrar = null;
function hoja(html, onClose) {
  cerrarHoja(true);
  if (onClose !== undefined) alCerrar = onClose;
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet"><div class="bar"></div>${html}<button class="ghost full" style="margin-top:14px" id="cerrar">Cerrar</button></div>`;
  bg.onclick = e => { if (e.target === bg) cerrarHoja(); };
  document.body.appendChild(bg);
  $('#cerrar', bg).onclick = () => cerrarHoja();
}
function cerrarHoja(silencio) {
  const bg = $('.sheet-bg'); if (bg) bg.remove();
  if (!silencio && alCerrar) { const f = alCerrar; alCerrar = null; f(); }
}

// ---------- Copias ----------
async function exportar() {
  const txt = JSON.stringify(S, null, 1), nombre = `migym-${hoy()}.json`;
  const file = new File([txt], nombre, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Copia Mi Gym' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = nombre; a.click();
}
function importar(e) {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => {
    const d = JSON.parse(t);
    if (!d.rutina || !d.logs) throw new Error();
    if (confirm('Esto sustituye los datos de este móvil por los de la copia. ¿Seguir?')) { S = d; S.propios = S.propios || []; guardar(); render(); toast('Copia importada'); }
  }).catch(() => toast('Ese archivo no es una copia válida'));
}

// ---------- Arranque ----------
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
