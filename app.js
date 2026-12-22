'use strict';
// ================= Estado =================
const KEY = 'migym.v1', ROTO = KEY + '.roto';
const clone = o => JSON.parse(JSON.stringify(o));
let roto = null, enDisco = null; // lo guardado que no se pudo leer o migrar, tal cual · lo último escrito o leído del disco
function cargar() {
  let t = null; try { t = localStorage.getItem(KEY); } catch (e) {}
  if (t != null) {
    try { const s = JSON.parse(t); if (s && s.rutina) { enDisco = t; return s.version === VERSION_RUTINA ? s : migrar(s); } } catch (e) {}
    roto = t;
  }
  return { version: VERSION_RUTINA, rutina: clone(RUTINA_INICIAL), siguiente: 0, dias: {}, logs: {}, activa: null, propios: [], perfil: { modo: 'definicion' }, cuerpo: [{ fecha: '2026-12-17', peso: 82, grasa: 21.5, musculo: 36.3, tmb: 1928, visceral: 4, edadMet: 29, agua: 55.4 }] };
}
// Si cambia el catálogo, conserva historial y marcas pero pone la rutina nueva.
// Ordena un día de dos grupos alternándolos (espalda, bíceps, espalda, bíceps...): el grupo con más ejercicios marca
// el ritmo y lo que sobra va al final. Días de 3 o más grupos (torso completo) se dejan como están.
function alternar(lista, propios) {
  const g = x => ((CATALOGO.concat(propios || [])).find(e => e.id === x.ej) || {}).grupo || '?';
  const grupos = [...new Set(lista.map(g))]; if (grupos.length !== 2) return lista;
  const [a, b] = grupos.map(k => lista.filter(x => g(x) === k)).sort((x, y) => y.length - x.length), r = [];
  for (let i = 0; i < a.length || i < b.length; i++) { if (a[i]) r.push(a[i]); if (b[i]) r.push(b[i]); }
  return r;
}
RUTINA_INICIAL.forEach(d => { d.ejercicios = alternar(d.ejercicios, []); });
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
  // v13: no quiere máquinas de discos si hay una guiada sin discos -> se cambian por la equivalente (sin repetir en el mismo día)
  if ((s.version || 0) < 13) {
    const SIN_DISCOS = { remo_alto_plate: ['remo_maq', 'remo_uni_maq', 'remo_martillo'], remo_plate: ['remo_maq', 'remo_martillo', 'remo_freemo'], curl_plate: ['curl_pred_maq', 'curl_maq'],
      hombro_plate: ['hombro_egym', 'hombro_mp'], abs_plate: ['abs_maq', 'abs_egym'], pecho_plate: ['pecho_maq', 'pecho_martillo'], pecho_cerrado: ['pecho_martillo', 'pecho_maq'],
      pecho_alt: ['pecho_martillo', 'pecho_maq'], cruce_plate: ['mariposa', 'cruce_alta'], pullover_plate: ['pullover_maq', 'pullover_polea'] };
    const elegir = (id, usados) => (SIN_DISCOS[id] || []).find(x => !usados.includes(x)) || (SIN_DISCOS[id] || [])[0];
    const cambiar = d => { const usados = d.ejercicios.map(x => x.ej); d.ejercicios.forEach(x => { if (SIN_DISCOS[x.ej]) { x.ej = elegir(x.ej, usados); usados.push(x.ej); } }); };
    rutina.forEach(cambiar);
    { const D = rutina.find(d => d.id === 'D'), B = rutina.find(d => d.id === 'B'); // que el remo de máquina no se repita en espalda y torso
      if (D && B && B.ejercicios.some(x => x.ej === 'remo_maq') && !D.ejercicios.some(x => x.ej === 'remo_martillo')) D.ejercicios.forEach(x => { if (x.ej === 'remo_maq') x.ej = 'remo_martillo'; }); }
    if (s.activa) { const usados = s.activa.items.map(it => it.ej); s.activa.items.forEach(it => { if (SIN_DISCOS[it.ej] && !it.sets.some(z => z.hecho)) { it.ej = elegir(it.ej, usados); usados.push(it.ej); const o = (CATALOGO.find(e => e.id === it.ej) || {}).ori; it.sets.forEach(z => { z.kg = o ?? ''; z.ant = '—'; }); } }); }
  }
  // v14: todos los días de dos grupos, alternados (también el entreno de hoy si aún no ha hecho ninguna serie)
  if ((s.version || 0) < 14) {
    rutina.forEach(d => { d.ejercicios = alternar(d.ejercicios, s.propios); });
    if (s.activa && !s.activa.items.some(it => it.sets.some(z => z.hecho))) s.activa.items = alternar(s.activa.items, s.propios);
  }
  // v12: quiere quitarse la tripa -> objetivo "Perder grasa" (déficit de 500 kcal)
  if ((s.version || 0) < 12) { s.perfil = s.perfil || {}; if (!s.perfil.modo) s.perfil.modo = 'definicion'; }
  // v11: la memoria se asocia a la conversación de la que salió (la actual, para lo ya apuntado)
  if ((s.version || 0) < 11 && (s.chat || []).length) { s.chatId = s.chatId || 'c1'; (s.memoria || []).forEach(m => { if (!m.chat) m.chat = s.chatId; }); }
  // v10: memoria permanente del entrenador; los cambios ya aceptados en el chat pasan al historial
  if ((s.version || 0) < 10) { s.memoria = s.memoria || []; s.cambiosHechos = s.cambiosHechos || []; (s.chat || []).forEach(m => (m.cambios || []).forEach((c, i) => { if ((m.aplicados || []).includes(i)) s.cambiosHechos.push({ f: '2026-12-17', t: c.tipo === 'peso' ? `${c.ej}: próxima vez ${c.kg} kg` : `${c.tipo} ${c.ej} (${c.dia || ''})` }); })); }
  // v9: su primera prueba de composición corporal (vídeo de la app del gym, 17-12-2026).
  if ((s.version || 0) < 9 && !(s.cuerpo || []).length) s.cuerpo = [{ fecha: '2026-12-17', peso: 82, grasa: 21.5, musculo: 36.3, tmb: 1928, visceral: 4, edadMet: 29, agua: 55.4 }];
  // v6: día A alternando pecho y tríceps.
  if ((s.version || 0) < 6) { const A = rutina.find(d => d.id === 'A'), nA = RUTINA_INICIAL.find(d => d.id === 'A'); if (A && nA) A.ejercicios = clone(nA.ejercicios); }
  return Object.assign(s, { version: VERSION_RUTINA, propios: s.propios || [], rutina, siguiente: ok ? s.siguiente : 0, activa: ok ? s.activa : null });
}
let S = cargar();
S.ajustes = S.ajustes || {}; // ajustes de cada máquina: { ejId: 'Asiento 5, respaldo 2' }
// Lo ilegible se aparta antes de escribir nada: en otra clave o, si no cabe, en IndexedDB (y hasta entonces no se escribe encima)
let sinEscribir = false;
if (roto != null) {
  try { const k = localStorage.getItem(ROTO); if (k !== roto) localStorage.setItem(k == null ? ROTO : `${ROTO}.${Date.now()}`, roto); }
  catch (e) { sinEscribir = true; idb.put(`${ROTO}.${Date.now()}`, roto).then(() => { sinEscribir = false; guardar(); }, () => toast('No se pudo apartar lo antiguo: no guardo nada encima')); }
}
// Guardado a prueba de llenarse (Safari da ~5 MB por web): si no cabe se sueltan miniaturas (los datos se quedan),
// primero las comidas de hace más de una semana, luego chat y habituales y por último las recientes.
function soltables() {
  const corte = fMenos(hoy(), 7);
  const comidas = Object.keys(S.comidas || {}).sort().flatMap(f => (S.comidas[f] || []).filter(c => c.foto).map(c => ({ f, soltar: () => delete c.foto })));
  return [...comidas.filter(x => x.f < corte), ...(S.chat || []).filter(m => (m.fotos || []).length).map(m => ({ soltar: () => delete m.fotos })),
    ...(S.habituales || []).filter(h => h.foto).map(h => ({ soltar: () => { h.foto = ''; } })), ...comidas.filter(x => x.f >= corte)];
}
// Guardado diferido para lo que se escribe tecla a tecla (escribir el JSON entero en cada pulsación da tirones)
let tGuardar = null;
function guardarLuego() { clearTimeout(tGuardar); tGuardar = setTimeout(() => { tGuardar = null; guardar(); }, 400); }
addEventListener('pagehide', () => { if (tGuardar) { clearTimeout(tGuardar); guardar(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && tGuardar) { clearTimeout(tGuardar); tGuardar = null; guardar(); } });
function guardar() {
  if (tGuardar) { clearTimeout(tGuardar); tGuardar = null; }
  if (sinEscribir) return false;
  const escribir = () => { try { const t = JSON.stringify(S); localStorage.setItem(KEY, t); enDisco = t; return true; } catch (e) { return false; } };
  if (escribir()) return true;
  const l = soltables();
  for (let i = 0; i < l.length;) { for (const fin = i + 5; i < fin && i < l.length; i++) l[i].soltar(); if (escribir()) return true; }
  toast('No se pudo guardar: no queda sitio. Exporta una copia en Ajustes'); return false;
}
// Dos ventanas abiertas: lo que guarda la otra se mezcla aquí, en los mismos objetos; si las dos tocaron lo mismo, gana esta
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function mezclar(base, mio, suyo) {
  new Set([...Object.keys(mio), ...Object.keys(suyo)]).forEach(k => {
    const b = base && base[k], m = mio[k], s = suyo[k];
    if (igual(s, b)) return;
    if (m && s && typeof m === 'object' && typeof s === 'object' && (!Array.isArray(m) || m.length === s.length)) mezclar(b, m, s);
    else if (igual(m, b)) { if (s === undefined) delete mio[k]; else mio[k] = s; }
  });
}
let tAjeno = null; // la pantalla se pone al día cuando no esté escribiendo ni tenga nada abierto
const repintarAjeno = () => { clearTimeout(tAjeno); if (ocupado()) tAjeno = setTimeout(repintarAjeno, 2000); else render(); };
addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue || sinEscribir) return;
  try { mezclar(enDisco ? JSON.parse(enDisco) : {}, S, JSON.parse(e.newValue)); enDisco = e.newValue; } catch (x) { return; }
  repintarAjeno();
});

let raizDOM = document; // donde buscan $ y $$: pintable() (ia.js) la cambia un momento para pintar sin tocar lo que se ve
const $ = (s, el = raizDOM) => el.querySelector(s);
const $$ = (s, el = raizDOM) => [...el.querySelectorAll(s)];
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
// Ejercicios en el orden en que los estás haciendo: lo empezado primero (por orden), lo pendiente después
const ordenReal = items => items.map((it, i) => [it, i]).sort((x, y) => ((x[0].orden || 1e3 + x[1]) - (y[0].orden || 1e3 + y[1])));
// Nombre del entreno (nunca la letra interna A/B/C/D)
const nombreDia = id => (diaRutina(id) || {}).nombre || 'Entreno';
const cortoDia = id => nombreDia(id).split(/\s+y\s+|\s/)[0];
const proximo = () => S.rutina[S.siguiente % S.rutina.length];

const SVG = {
  hoy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  pesos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16M6 15l4-5 3 3 6-7"/></svg>',
  inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
  comida: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3v11"/></svg>',
  cuerpo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M5 9l7 1.5L19 9M12 10.5V15M9 21l3-6 3 6"/></svg>',
  rut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  rayo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  izq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  der: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  maq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>',
};
function foto(id, cls = '') {
  const e = ej(id);
  return `<div class="foto ${cls}">${e.img ? `<img src="fotos/${esc(e.img)}" alt="" loading="lazy">` : `<div style="display:grid;place-items:center;height:100%;color:var(--ter)">${SVG.maq}</div>`}</div>`;
}
function ajusteHTML(id) {
  const t = S.ajustes[id], sug = ej(id).aj;
  return `<button class="ajuste ${t || sug ? 'on' : ''}" data-ajuste="${esc(id)}">${ic('ajustes', 14)}<span>${t ? esc(t) : sug ? esc(sug) : 'Ajustes de la máquina'}</span></button>`;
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
const videoHTML = e => { const v = encodeURIComponent(e.video); return `<div class="video ${e.vv ? 'vert' : ''}"><iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&mute=1&playsinline=1&rel=0&loop=1&playlist=${v}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
    <a class="btn sec2" style="margin-top:12px;text-decoration:none" href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener">Abrir en YouTube</a>`; };
function verVideo(id) {
  const e = ej(id);
  hoja(`<div class="eyebrow">${esc(e.grupo)}</div><div class="t2" style="margin:6px 0 12px">${esc(e.nombre)}</div>${videoHTML(e)}`);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-video]'); if (b) { e.stopPropagation(); verVideo(b.dataset.video); } }, true);
// Avisos en cola: uno detrás de otro (nunca dos encima), más tiempo cuanto más largos
var colaToast; // var: guardar() puede avisar antes de llegar aquí
function toast(m) { colaToast = colaToast || []; if (colaToast[colaToast.length - 1] === m) return; if (colaToast.push(m) === 1) verToast(); }
// Pastilla con icono según el mensaje: ✓ (hecho), ⚠ (aviso o error) o trofeo (récord). Entra desde arriba con muelle y sale hacia arriba.
const tipoToast = m => /r[ée]cord/i.test(m) ? 'record' : /tope de|no se pudo|error|falta|sin conexi|no parece|no es una|pon el|deja al menos|pégalo|vac[íi]o|no ha llegado/i.test(m) ? 'aviso' : 'ok';
function verToast() {
  const m = colaToast[0]; if (m == null) return;
  const tipo = tipoToast(m), t = document.createElement('div'); t.className = 'toast ' + tipo; t.setAttribute('role', 'status');
  t.innerHTML = `<span class="toast-ic">${ic({ ok: 'check', aviso: 'aviso', record: 'trofeo' }[tipo], 15)}</span><span></span>`; t.lastChild.textContent = m; document.body.appendChild(t);
  setTimeout(() => {
    const fin = () => { t.remove(); colaToast.shift(); verToast(); };
    if (typeof reducido === 'function' && reducido()) fin(); else { t.classList.add('sale'); setTimeout(fin, 200); }
  }, Math.min(4500, 1800 + m.length * 35));
}
// Números con coma (teclado del iPhone en España): se guardan con punto y se enseñan con coma
const leerNum = v => { const n = String(v ?? '').trim().replace(',', '.'); return n === '' || isFinite(+n) ? n : ''; }; // texto que no es un número no se guarda
const verNum = v => String(v ?? '').replace('.', ',');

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
  const ia = (S.proxPeso || {})[item.ej];
  if (ia != null) return { kg: ia, txt: `Tu entrenador IA propone <b>${kg(ia)} kg</b>${porLado(e, ia)}${u ? ` (la última vez: ${u.sets.map(s => +s.reps || 0).join(', ')} reps con ${kg(topKg(u.sets, item.ej))} kg${e.asistida ? ' de ayuda' : ''})` : ''}.` };
  if (!u || !u.sets.length) return e.ori
    ? { kg: e.ori, txt: `Peso orientativo: <b>${kg(e.ori)} kg</b>${porLado(e, e.ori)}. Si sacas más de ${+item.r[1]} fácil, sube; si no llegas a ${+item.r[0]}, baja.` }
    : { kg: null, txt: `Primera vez: busca un peso con el que llegues <b>justo a ${+item.r[1]} reps</b>.` };
  const [r0, r1] = item.r.map(Number), base = topKg(u.sets, item.ej);
  const reps = u.sets.filter(s => (+s.kg || 0) === base).map(s => +s.reps || 0);
  const lista = reps.join(', '), extra = [];
  if (u.nota && MOLESTIA.test(u.nota)) extra.push(`Apuntaste «${esc(u.nota)}»: si sigue molestando, baja un 10 % y revisa la técnica en el vídeo.`);
  // Estancamiento: 3 sesiones con el mismo peso sin ganar reps
  const ult3 = logs.slice(-3);
  if (ult3.length === 3 && ult3.every(x => topKg(x.sets, item.ej) === base)) {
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
    return fin({ kg: base, masDescanso: 30, txt: `Hiciste ${lista}: empiezas bien pero te caes al final. Repite <b>${kg(base)} kg</b>${porLado(e, base)} y <b>descansa 30 s más</b> entre series.` });
  return fin({ kg: base, txt: `Hiciste ${lista}: repite <b>${kg(base)} kg</b>${porLado(e, base)} e intenta sacar alguna rep más (objetivo ${r1} en todas).` });
}
// Duración real: 45 s por serie + descansos entre series + 2 min por cambio de máquina + 10 min de calentamiento.
const conDiscos = e => e.tipo === 'Discos' || e.tipo === 'Multipower';
const porLado = (e, n) => conDiscos(e) && n ? ` (<b>${kg(n / 2)} kg por lado</b>, sin contar la barra)` : '';
const tdesc = s => s % 60 ? `${Math.floor(s / 60)}:${pad(s % 60)} min` : `${s / 60} min`;
const minutos = d => Math.round((d.ejercicios.reduce((a, x) => a + x.s * 45 + (x.s - 1) * x.d, 0) / 60 + d.ejercicios.length * 2 + 10) / 5) * 5;
const grupos = d => [...new Set(d.ejercicios.map(x => ej(x.ej).grupo))];

// ================= Navegación =================
const TABS = [['inicio', 'Inicio'], ['hoy', 'Entreno'], ['comida', 'Comida'], ['cal', 'Calendario'], ['pesos', 'Progreso'], ['ajustes', 'Ajustes']];
const PROGRESO = [['pesos', 'Fuerza'], ['cuerpo', 'Cuerpo']];
let tab = 'inicio';
const ICONO_TAB = { inicio: 'casa', hoy: 'pesa', comida: 'comida', cal: 'calendario', pesos: 'grafica', ajustes: 'ajustes' };
// Pestaña activa en lima; su icono hace pop solo cuando cambia (no en cada repintado)
let tabNav = null;
function nav() {
  const t0 = tab === 'sesion' && vista ? vista.volver : tab, t = PROGRESO.some(([k]) => k === t0) ? 'pesos' : t0, cambia = t !== tabNav; tabNav = t;
  $('#nav').innerHTML = TABS.map(([k, n]) => `<button class="${k === t ? 'on' + (cambia ? ' pop' : '') : ''}" data-tab="${k}"${k === t ? ' aria-current="page"' : ''}>${ic(ICONO_TAB[k], 22)}${n}</button>`).join(''); fab();
}
// Cambio de pestaña: solo CSS/WAAPI (startViewTransition colgaba WebKit). La entrada (fundido + cascada) la pone render().
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  tab = b.dataset.tab; render(); scrollTo(0, 0);
});
// Pantalla pintada la última vez: la cascada y los datos que se llenan solo salen al entrar en otra pestaña, no al repintar
let tabPintada = null;
function render() {
  const nueva = tab !== tabPintada; tabPintada = tab;
  nav(); ({ inicio: vInicio, hoy: vHoy, comida: vComida, cal: vCal, pesos: vPesos, cuerpo: vCuerpo, ajustes: vAjustes, sesion: vSesion })[tab]();
  franjaEnCurso();
  pantallaEncendida();
  if (nueva && tab === 'hoy' && S.activa) setTimeout(verSerie, 350);
  // Progreso agrupa Fuerza / Cuerpo / Calendario con un selector arriba
  if (PROGRESO.some(([k]) => k === tab)) {
    const d = document.createElement('div'); d.className = 'tabs seg'; d.style.margin = '0 0 14px';
    d.innerHTML = PROGRESO.map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('');
    const head = $('#app .head'); head ? head.after(d) : $('#app').prepend(d);
  }
  if (nueva) entrada($('#app'));
  barraTitulo();
}

// ================= HOY =================
function racha() { return rachaObjetivo(); }
function tiraSemana() {
  const l = fdate(lunes(hoy())), f0 = hoy();
  return '<div class="semana">' + Array.from({ length: 7 }, (_, i) => {
    const d = new Date(l); d.setDate(l.getDate() + i); const f = fstr(d), x = S.dias[f];
    return `<div class="d ${x ? esc(x.estado) : ''} ${f === f0 ? 'hoy' : ''}"><span>${'LMXJVSD'[i]}</span><b>${d.getDate()}</b></div>`;
  }).join('') + '</div>';
}
function cabecera(sub, tit) { return `<div class="head"><div><div class="eyebrow">${sub}</div><div class="titulo">${tit}</div></div></div>`; }

function vHoy() {
  if (S.activa) return vEntreno();
  const f = hoy(), dia = S.dias[f], sig = proximo();
  let h = cabecera(fbonita(f), dia && dia.estado === 'fui' ? 'Hecho' : 'A entrenar');

  if (dia && dia.estado === 'fui') {
    const r = diaRutina(dia.rutina), rec = recordsDia(f);
    h += `<section class="hecho-hero hecho-v"><div class="row"><span class="hecho-ok">${SVG.check}</span><div class="sp"><div class="eyebrow lima">Entreno completado</div><div class="t2">${esc(r ? r.nombre : 'Entreno')}</div></div></div>
      <div class="meta"><div><b>${+dia.series || 0}</b><span class="mut">${dia.series === 1 ? 'serie' : 'series'}</span></div><div><b>${miles(dia.volumen)}</b><span class="mut">kg movidos</span></div>${dia.min != null ? `<div><b>${durMin(dia.min)}</b><span class="mut">min</span></div>` : ''}${rec ? `<div class="hv-rec"><b>${rec}</b><span class="mut">${rec === 1 ? 'récord' : 'récords'}</span></div>` : ''}</div></section>
      <div class="sec"><span class="t2">Próximo día</span></div>
      <div class="card ent-lista"><div class="ej-fila">${foto(sig.ejercicios[0] && sig.ejercicios[0].ej)}<div class="sp"><div class="ej-nom">${esc(sig.nombre)}</div><div class="ej-res">${sig.ejercicios.length} ejercicios · ~${minutos(sig)} min</div></div></div></div>
      <button class="btn" style="margin-top:12px" id="verHoy">${ic('pesa', 18)}Ver entreno de hoy</button>
      <button class="btn sec2" id="otro-mas">Hacer otro entreno hoy</button>`;
  } else {
    h += foco(sig, 'empezar', etiquetaHoy(dia)) + `
      <div class="plan-acc"><button class="btn" id="justo">${ic('reloj', 16)}Voy justo</button>${dia && dia.estado === 'no' ? '' : `<button class="btn" id="nofui">${ic('x', 16)}Hoy no voy</button>`}</div>
      <div class="sec"><span class="t2">Ejercicios</span><button class="mini" id="cambiar">Cambiar día</button></div>
      <div class="card ent-lista">${sig.ejercicios.map((x, i) => { const u = ultimo(x.ej), e = ej(x.ej), p = u ? topKg(u.sets, x.ej) : e.ori;
        return `<button class="ej-fila" data-info="${esc(x.ej)}">${foto(x.ej)}<div class="sp"><div class="ej-nom">${esc(e.nombre)}</div><div class="ej-res">${esc(x.s)} × ${esc(x.r[1])}${p ? ` · ${u ? '' : '~'}${kg(p)} kg` : ' · primera vez'}${S.ajustes[x.ej] ? ` · ${esc(S.ajustes[x.ej])}` : ''}</div></div><span class="ej-est num">${i + 1}</span></button>`; }).join('')}</div>`;
  }
  h += planHTML();
  $('#app').innerHTML = h;
  cablearPlan();
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('empezar', () => empezar(S.siguiente % S.rutina.length));
  on('otro-mas', () => empezar(S.siguiente % S.rutina.length));
  on('verHoy', () => abrirSesion(f, 'hoy'));
  on('justo', justoDeTiempo);
  on('nofui', () => { S.dias[f] = { estado: 'no' }; guardar(); vHoy(); toast('Vale, día de descanso'); });
  on('cambiar', () => hoja(`<div class="t2" style="margin-bottom:12px">¿Qué día quieres hacer?</div>` + S.rutina.map((d, i) => `<button class="ejr" style="width:100%;margin-bottom:8px;text-align:left" data-pick="${i}">${foto(d.ejercicios[0]?.ej)}<div class="sp"><div class="t3">${esc(d.nombre)}</div><div class="mut sm">${grupos(d).join(' · ')}</div></div></button>`).join(''), null, sh => $$('[data-pick]', sh).forEach(b => b.onclick = () => { S.siguiente = +b.dataset.pick; guardar(); cerrarHoja(); vHoy(); })));
  $$('[data-info]').forEach(b => b.onclick = () => ficha(b.dataset.info));
}
// Duración: nunca desaparece; un entreno de menos de un minuto sale como "<1"
const durMin = m => m >= 1 ? String(Math.round(m)) : '<1';
// Récords de un día: ejercicios cuya mejor serie supera todo lo anterior (mismo criterio que esRecord, por 1RM estimado)
function recordsDia(f) {
  return Object.entries(S.logs).filter(([id, l]) => { const x = l.find(y => y.fecha === f); if (!x) return false; const prev = mejorMarca(id, f); return prev > 0 && Math.max(0, ...x.sets.map(s => e1(s, id))) > prev + 0.01; }).length;
}

// El entreno en curso de un día del plan, sin tocar la pantalla (también sirve para comprobar lo que pide el chat)
function crearActiva(idx) {
  const d = S.rutina[idx], f = hoy();
  S.activa = {
    fecha: f, rutina: d.id, idx, inicio: Date.now(),
    items: d.ejercicios.map(x => {
      const sg = sugerencia(x, f), u = ultimo(x.ej, f);
      return { ...clone(x), sets: Array.from({ length: x.s }, (_, i) => ({ kg: sg.kg ?? '', reps: '', hecho: false, ant: u && u.sets[i] ? `${kg(u.sets[i].kg)}×${u.sets[i].reps}` : '—', ph: u && u.sets[i] ? u.sets[i].reps : x.r[1] })) };
    }),
  };
}
function empezar(idx) {
  crearActiva(idx);
  ejAbierto = undefined;
  guardar(); render(); scrollTo(0, 0); setTimeout(verSerie, 350);
  entrenadorEnDirecto('inicio');
}

let crono = null;
// Acordeón: índice del ejercicio desplegado (undefined = el que toca; -1 = ninguno, p. ej. con todo hecho)
let ejAbierto;
const icl = (d, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PUNTOS = '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>';
const IC_MENOS = '<path d="M5 12h14"/>', IC_CAMBIO = '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>';
// El que toca: el empezado sin acabar; si no, el primero sin terminar (en el orden fijo)
function ejActual(a) {
  const t = a.items.findIndex(it => it.sets.some(s => s.hecho) && !it.sets.every(s => s.hecho));
  return t >= 0 ? t : a.items.findIndex(it => !it.sets.every(s => s.hecho));
}
// Siguiente ejercicio sin terminar después de i (y si no, desde el principio); -1 si está todo hecho
function ejSiguiente(a, i) {
  const n = a.items.length;
  for (let k = 1; k <= n; k++) { const x = (i + k) % n; if (!a.items[x].sets.every(s => s.hecho)) return x; }
  return -1;
}
// Próxima serie pendiente empezando por el ejercicio abierto: para el descanso ("Luego 52,5 kg × 8")
function siguienteSerie() {
  const a = S.activa; if (!a || !a.items.length) return null;
  const n = a.items.length, i0 = ejAbierto >= 0 && ejAbierto < n ? ejAbierto : 0;
  for (let k = 0; k < n; k++) {
    const i = (i0 + k) % n, j = a.items[i].sets.findIndex(s => !s.hecho);
    if (j >= 0) { const s = a.items[i].sets[j], peso = s.kg !== '' && s.kg != null ? `${kg(+s.kg)} kg × ` : ''; return { i, j, n: j + 1, txt: `${peso}${s.reps || s.ph}` }; }
  }
  return null;
}
// Otras máquinas del mismo músculo para cuando la suya está ocupada: primero las que ya ha usado (la más reciente)
function sustitutas(a, it) {
  const g = ej(it.ej).grupo, puestas = new Set(a.items.map(x => x.ej)), visto = id => (ultimo(id) || {}).fecha || '';
  return catalogo().filter(e => e.grupo === g && e.tipo !== 'Discos' && !noHay(e.id) && !puestas.has(e.id)).sort((x, y) => visto(y.id).localeCompare(visto(x.id))).slice(0, 3);
}
// La serie que toca, con sus botones de un toque, siempre entera por encima de la barra y del botón de IA
function verSerie() {
  const r = $('.ej-act .rapido'); if (!r || tab !== 'hoy' || hojaAbierta()) return;
  const lim = innerHeight - parseFloat(getComputedStyle(document.body).paddingBottom) - 56, b = r.getBoundingClientRect().bottom; // 56: justo encima del botón de IA
  if (b > lim) irA(r, b - lim);
}
// Scroll suave que sigue al elemento aunque la página cambie de alto mientras tanto (las tarjetas se pliegan a la vez)
let scrollAnim = 0;
// delta: desplazar tantos px; abajo: dejar el borde inferior del elemento a esa distancia del fondo de la pantalla
function irA(el, delta, abajo) {
  if (!el) return;
  const top = () => { const t = $('.top'); return (t ? t.getBoundingClientRect().bottom : 0) + 10; };
  const destino = () => Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, delta != null ? y0 + delta
    : abajo != null ? scrollY + el.getBoundingClientRect().bottom - (innerHeight - abajo) : scrollY + el.getBoundingClientRect().top - top()));
  const y0 = scrollY, t0 = performance.now(), ms = 420, id = ++scrollAnim;
  if (reducido()) { setTimeout(() => moverA(destino()), 340); return; }
  const paso = t => {
    if (id !== scrollAnim) return;
    const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
    moverA(y0 + (destino() - y0) * e);
    if (p < 1) requestAnimationFrame(paso); else setTimeout(() => { if (id === scrollAnim) moverA(destino()); }, 0);
  };
  requestAnimationFrame(paso);
}
// Animación con WAAPI que no rompe nada si el navegador no la tiene o el usuario pide menos movimiento
const animar = (el, kf, op) => { if (!el || reducido() || !el.animate) return null; try { return el.animate(kf, op); } catch (e) { return null; } };
// Giro de número: la cifra vieja sube y se va, la nueva entra desde abajo
function girar(el, v) {
  if (!el || el.textContent === String(v)) return;
  const sube = +v > +el.textContent; el.textContent = v;
  animar(el, [{ transform: `translateY(${sube ? 50 : -50}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: E_OUT });
}
// Peso para la siguiente serie según las reps que acabas de hacer (objetivo 6-8): al momento, sin preguntar a la IA
function pesoSiguiente(it, s) {
  const inc = ej(it.ej).inc || 2.5, kg0 = +s.kg, r = +s.reps, [r0, r1] = it.r;
  const redondea = v => Math.max(0, Math.round(v / inc) * inc);
  const as = ej(it.ej).asistida;
  if (!r || (as ? s.kg === '' || s.kg == null : !kg0)) return null;
  if (as) { // el número es ayuda (puede ser 0): con reps de sobra se quita, y si no llega se pone más
    const pasos = r >= r1 + 3 ? -2 : r > r1 ? -1 : r >= r0 ? 0 : r <= r0 - 3 ? 2 : 1, n = pasos ? redondea(kg0 + pasos * inc) : kg0;
    return n === kg0 ? { kg: n, dir: 'igual', txt: `<b>Mantén ${kg(n)} kg de ayuda</b> en la siguiente` }
      : n < kg0 ? { kg: n, dir: 'sube', txt: `Has hecho ${r}: <b>quita ayuda, ${kg(n)} kg</b>` }
      : { kg: n, dir: 'baja', txt: `Solo ${r}: <b>sube la ayuda a ${kg(n)} kg</b> para llegar a ${r0}-${r1}` };
  }
  if (r >= r1 + 3) return { kg: redondea(kg0 + 2 * inc), dir: 'sube', txt: `Has hecho ${r}, sobra peso: <b>sube a ${kg(redondea(kg0 + 2 * inc))} kg</b>` };
  if (r > r1) return { kg: redondea(kg0 + inc), dir: 'sube', txt: `Has hecho ${r}: <b>sube a ${kg(redondea(kg0 + inc))} kg</b>` };
  if (r >= r0) return { kg: kg0, dir: 'igual', txt: `<b>Mantén ${kg(kg0)} kg</b> en la siguiente` };
  const baja = r <= r0 - 3 ? 2 : 1, nk = redondea(Math.max(inc, kg0 - baja * inc));
  return { kg: nk, dir: 'baja', txt: `Solo ${r}: <b>baja a ${kg(nk)} kg</b> para llegar a ${r0}-${r1}` };
}
// Marcar una serie (con el ✓, con los botones de reps o dictándosela al entrenador): hora, orden, récord, peso de las siguientes y aviso
function marcarSerie(a, i, j) {
  const it = a.items[i], s = it.sets[j];
  s.hecho = true; s.t = Date.now(); if (it.orden == null) it.orden = 1 + Math.max(0, ...a.items.map(x => x.orden || 0)); s.pr = esRecord(it, j, a.fecha) && e1(s, it.ej) > mejorMarca(it.ej) + 0.01; // con un entreno anterior hoy, también tiene que superarlo
  // por brazos manda el que menos reps ha hecho de los dos
  const par = it.lados && j % 2 ? it.sets[j - 1] : null, peor = par && par.hecho && +par.reps < +s.reps ? par : s;
  const p = pesoSiguiente(it, peor), quedan = it.sets.some((x, k) => k > j && !x.hecho);
  const otro = it.lados && j % 2 === 0 && it.sets[j + 1] && !it.sets[j + 1].hecho; // por brazos: el derecho va con el mismo peso que el izquierdo; se ajusta después de los dos
  it.sets.forEach((x, k) => { if (k > j && !x.hecho) x.kg = p && !otro ? String(p.kg) : s.kg; });
  it.aviso = p && quedan && !otro && p.dir !== 'igual' ? `<span class="av-ic ${p.dir}">${ic(p.dir, 14)}</span><span>${p.txt}</span>` : '';
}
// Segundos de descanso tras esa serie: 0 si era la última de todo; null si va por brazos y toca el otro sin descansar
function descansoTras(a, i, j) {
  const it = a.items[i];
  if (ejSiguiente(a, i) < 0) return 0;
  if (it.lados && j % 2 === 0 && j + 1 < it.sets.length && !it.sets[j + 1].hecho) return null;
  return it.d + (sugerencia(it, a.fecha).masDescanso || 0);
}
// Consejo de hoy en una línea ("Sube a 55 kg"); el texto largo del entrenador sale al tocarla
function consejoHTML(it, sg, fecha) {
  const e = ej(it.ej), ia = (S.proxPeso || {})[it.ej] != null, nuevo = !ultimo(it.ej, fecha), ojo = /<br>/.test(sg.txt), k = sg.kg != null ? `<b>${kg(sg.kg)} kg</b>` : '';
  const corto = sg.kg == null ? `Primera vez: busca tu peso para <b>${esc(it.r[1])} reps</b>`
    : ia ? `Tu entrenador propone ${k}`
    : sg.sube ? (e.asistida ? `Quita asistencia: ${k}` : `Sube a ${k}`)
    : sg.baja ? `Baja a ${k}`
    : sg.masDescanso ? `Repite ${k} · descansa ${sg.masDescanso} s más`
    : nuevo ? `Empieza con ${k}` : `Repite ${k} · a por más reps`;
  const [ico, cls] = ojo ? ['aviso', 'c-ojo'] : sg.sube ? ['sube', 'c-sube'] : sg.baja ? ['baja', 'c-baja'] : ['rayo', ''];
  return `<div class="consejo"${it.sets.some(s => s.hecho) ? ' hidden' : ''}><button class="consejo-l" data-consejo aria-expanded="false"><span class="consejo-ic ${cls}">${ic(ico, 16)}</span><span class="sp">${corto}</span><span class="consejo-v">${ic('der', 16)}</span></button><div class="consejo-mas"><div><p>${sg.txt}</p></div></div></div>`;
}
// Calentamiento de los ejercicios pesados (descanso ≥ 2 min) en una línea: 50 % × 10 y 70 % × 5. No cuenta como serie.
function calentamientoLinea(it) {
  const e = ej(it.ej), k0 = (it.sets[0] || {}).kg, base = +k0; if (it.d < 120 || (e.asistida ? k0 === '' || k0 == null : !base)) return '';
  const paso = e.inc || 2.5, red = v => Math.max(paso, Math.round(v / paso) * paso);
  // En las asistidas calentar es MÁS ayuda: la que deja mover el 50 % y el 70 % de lo de hoy
  const lleva = e.asistida ? pesoActual() - base : base; if (!(lleva > 0)) return '';
  const series = [[0.5, 10], [0.7, 5]].map(([p, r]) => { const k = red(e.asistida ? pesoActual() - lleva * p : lleva * p); return e.asistida ? `${kg(k)} kg de ayuda × ${r}` : conDiscos(e) ? `${kg(k / 2)} por lado × ${r}` : `${kg(k)} kg × ${r}`; });
  return `<p class="cal-linea"${it.sets.some(s => s.hecho) ? ' hidden' : ''}>${ic('llama', 16)}<span>Calienta: <b>${series.join(' · ')}</b></span></p>`;
}
// Fila de "A continuación" / "Hechos": foto, nombre y resumen (hecho: "52,5 kg × 8, 8, 7")
function resumenEj(it) {
  const h = it.sets.filter(s => s.hecho), n = it.sets.length;
  if (!h.length) { const k0 = it.sets[0] && it.sets[0].kg; return `${n} × ${esc(it.r[1])}${k0 !== '' && k0 != null ? ` · ${kg(+k0)} kg` : ''}`; }
  return esc(h.every(s => +s.kg === +h[0].kg) ? `${kg(+h[0].kg)} kg × ${h.map(s => s.reps).join(', ')}` : h.map(s => `${kg(+s.kg)}×${s.reps}`).join(' · '));
}
// A la derecha de la fila: ✓ si está hecho, anillo h/n si va a medias y, si no, su número en el orden
function estadoEj(it, k) {
  const n = it.sets.length, h = it.sets.filter(s => s.hecho).length;
  if (n && h === n) return `<span class="ej-est ok">${SVG.check}</span>`;
  if (!h) return `<span class="ej-est num">${k + 1}</span>`;
  return `<span class="ej-est"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5"/><circle cx="18" cy="18" r="15.5" style="stroke-dashoffset:${(97.4 * (1 - h / n)).toFixed(1)}"/></svg><b>${h}/${n}</b></span>`;
}
const filaEj = (it, k) => `${foto(it.ej)}<div class="sp"><div class="ej-nom">${esc(ej(it.ej).nombre)}</div><div class="ej-res">${resumenEj(it)}</div></div>${estadoEj(it, k)}`;
const IC_ABAJO = '<path d="M6 9.5l6 6 6-6"/>', IC_SALTAR = '<path d="M6 6l8.5 6L6 18z"/><path d="M18 6v12"/>';
const verAnt = a => a && a !== '—' ? esc(a).replace('×', ' × ') : '—';
// El aviso de una serie se guarda ya como HTML: al pintarlo solo pasan sus etiquetas y atributos (nada que ejecute)
function avisoSeguro(h) {
  const t = document.createElement('template'); t.innerHTML = String(h || ''); // inerte: no carga ni ejecuta nada
  t.content.querySelectorAll('*').forEach(e => {
    if (!['span', 'b', 'br', 'svg', 'path', 'circle', 'rect'].includes(e.localName)) return e.remove();
    [...e.attributes].forEach(a => { if (!/^(class|d|cx|cy|r|rx|x|y|width|height|viewBox|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|aria-hidden)$/.test(a.name)) e.removeAttribute(a.name); });
  });
  return t.innerHTML;
}
// Ejercicios a una mano (lados): 1I, 1D, 2I, 2D… para saber qué brazo toca
const numSerie = (s, j, lados) => s.pr ? `<span class="n-pr" title="Récord">${ic('trofeo', 16)}</span>` : lados ? `${Math.floor(j / 2) + 1}<small class="n-lado">${j % 2 ? 'D' : 'I'}</small>` : j + 1;

// Entreno en curso: el ejercicio que toca en grande (foto, descanso, series y consejo) y debajo lo que viene y lo hecho.
// ejAbierto = el ejercicio en foco (−1 con todo hecho). Tocar una fila de la lista lo pone en foco.
function vEntreno() {
  const a = S.activa, d = diaRutina(a.rutina) || { nombre: '' }, n = a.items.length;
  if (ejAbierto === undefined || ejAbierto >= n || ejAbierto < 0) ejAbierto = ejActual(a);
  const cuenta = () => [a.items.reduce((x, it) => x + it.sets.length, 0), a.items.reduce((x, it) => x + it.sets.filter(s => s.hecho).length, 0)];
  const hechoEj = it => it.sets.length > 0 && it.sets.every(s => s.hecho);
  const [tot, hechas] = cuenta(), i0 = ejAbierto;
  const seg = (it, k) => { const t = it.sets.length, hh = it.sets.filter(s => s.hecho).length; return `<i class="${t && hh === t ? 'h' : ''}${k === i0 ? ' a' : ''}"><b style="transform:scaleX(${t ? (hh / t).toFixed(3) : 0})"></b></i>`; };
  let h = `<div class="top ent-top"><div class="ent-bar"><button class="ent-r" id="entMin" aria-label="Minimizar el entreno">${icl(IC_ABAJO, 22)}</button>
      <div class="ent-tit"><div class="ent-nom">${esc(d.nombre)}</div><div class="ent-sub"><span class="crono" id="crono"></span><span class="ent-pt">·</span><span id="eCuenta"><span class="gira" id="eHechas">${hechas}</span> de <span id="eTot">${tot}</span> series</span></div></div>
      <button class="ent-fin ${tot && hechas === tot ? 'listo' : ''}" id="fin">Terminar</button></div>
    <div class="segs" id="eProg" role="progressbar" aria-label="Series hechas" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${hechas}">${a.items.map(seg).join('')}</div></div>`;
  const filaSerie = (i, s, j, jA) => `<div class="fila ${s.hecho ? 'hecha' : j === jA ? 'ahora' : 'luego'}" data-f="${i}:${j}"><span class="n" data-n="${i}:${j}"${a.items[i].lados ? ` aria-label="Serie ${Math.floor(j / 2) + 1}, brazo ${j % 2 ? 'derecho' : 'izquierdo'}"` : ''}>${numSerie(s, j, a.items[i].lados)}</span><span class="ant">${verAnt(s.ant)}</span>
      <div class="celda ${s.hecho ? 'ok' : ''}" data-c="${i}:${j}"><input type="text" inputmode="decimal" autocomplete="off" value="${esc(verNum(s.kg))}" placeholder="0" data-i="${i}" data-j="${j}" data-k="kg" aria-label="Kilos serie ${j + 1}"></div>
      <div class="celda ${s.hecho ? 'ok' : ''}" data-c="${i}:${j}"><input type="number" inputmode="numeric" value="${esc(s.reps)}" placeholder="${esc(s.ph)}" data-i="${i}" data-j="${j}" data-k="reps" aria-label="Repeticiones serie ${j + 1}"></div>
      <button class="chk ${s.hecho ? 'on' : ''}" data-i="${i}" data-j="${j}" aria-label="Serie ${j + 1} hecha" aria-pressed="${!!s.hecho}">${SVG.check}</button></div>`;
  // La serie que toca, en un toque: el peso con −/+ (salto de la máquina) y las reps, que además la marcan
  const rapidoHTML = (i, j) => {
    const it = a.items[i], inc = kg(ej(it.ej).inc || 2.5), [r0, r1] = it.r, ph = +it.sets[j].ph, u = (ultimo(it.ej, a.fecha) || { sets: [] }).sets[j];
    const obj = !ph || (u && u.reps === ph) ? r1 : ph; // si el gris es lo de la última vez, el objetivo es el tope; si lo cambió la IA, el suyo
    const reps = [...new Set([...Array.from({ length: r1 - r0 + 3 }, (_, k) => r0 - 1 + k), obj])].filter(r => r > 0).sort((x, y) => x - y);
    return `<div class="rapido" data-rap="${i}:${j}" role="group" aria-label="Serie ${j + 1} en un toque">
      <span aria-hidden="true">Peso</span><div class="rap-kg"><button data-paso="-1" aria-label="Quitar ${inc} kg">${icl(IC_MENOS, 16)}${inc} kg</button><button data-paso="1" aria-label="Sumar ${inc} kg">${ic('mas', 16)}${inc} kg</button></div>
      <span aria-hidden="true">Reps</span><div class="rap-reps">${reps.map(r => `<button data-reps="${r}" class="${r === obj ? 'obj' : ''}" aria-label="Serie hecha con ${r} repeticiones${r === obj ? ' (objetivo)' : ''}">${r}</button>`).join('')}</div></div>`;
  };
  // El ejercicio en foco (mismo orden que la maqueta: ficha grande, descanso, series y consejo)
  const tarjeta = (it, i) => {
    const e = ej(it.ej), sg = sugerencia(it, a.fecha), aj = S.ajustes[it.ej] || e.aj, jA = it.sets.findIndex(s => !s.hecho);
    return `<div class="ej ej-act abierto ${hechoEj(it) ? 'hecho' : ''}" data-ej="${i}">
      <section class="eh ${e.img ? '' : 'sin-foto'}"><button class="eh-foto" data-info="${esc(it.ej)}" aria-label="Ficha de ${esc(e.nombre)}">${e.img ? `<img src="fotos/${esc(e.img)}" alt="">` : `<span class="eh-sin">${ic('pesa', 40)}</span>`}</button><span class="eh-luz" aria-hidden="true"></span>
        <div class="cab eh-txt"><div class="eh-chips"><span class="eh-n">${i + 1} de ${n}</span>${aj ? `<button class="eh-aj" data-aj="${i}" aria-label="Ajustes de la máquina: ${esc(aj)}">${ic('ajustes', 14)}<span>${esc(aj)}</span></button>` : ''}</div>
          <div class="t3 eh-t">${esc(e.nombre)}</div><div class="eh-meta">${it.sets.length} × ${esc(it.r[1])} · ${tdesc(it.d + (sg.masDescanso || 0))} de descanso</div></div>
        <button class="eh-mas" data-mas="${i}" aria-label="Más opciones de ${esc(e.nombre)}">${PUNTOS}</button>
        <button class="eh-ocup" data-ocupada="${i}" aria-label="Máquina ocupada: dejar para luego o cambiar">${icl(IC_CAMBIO, 15)}Ocupada</button></section>
      <div id="descSlot">${descansoHTML()}</div>
      ${calentamientoLinea(it)}
      <section class="ser"><div class="ser-h"><h3 class="t3">Series</h3><span class="pr-chip ${it.sets.some(s => s.pr) ? 'on' : ''}" data-prc>${ic('trofeo', 14)}Récord nuevo</span></div>
        <div class="fila fila-h" aria-hidden="true"><span>Serie</span><span>Anterior</span><span>Kg</span><span>Reps</span><span></span></div>
        ${it.sets.map((s, j) => filaSerie(i, s, j, jA) + (j === jA ? rapidoHTML(i, j) : '')).join('')}
        <div class="aviso-serie" data-av="${i}">${avisoSeguro(it.aviso)}</div>
        <button class="mas-s" data-add="${i}">${ic('mas', 16)}Serie</button></section>
      ${consejoHTML(it, sg, a.fecha)}
      ${it.nota ? `<div class="ej-nota">${ic('nota', 14)}<span>«${esc(it.nota)}»</span></div>` : ''}</div>`;
  };
  const fila = k => `<div class="ej ej-li ${hechoEj(a.items[k]) ? 'hecho' : ''}" data-ej="${k}"><button class="ej-fila" data-abrir="${k}">${filaEj(a.items[k], k)}</button></div>`;
  if (i0 >= 0) h += tarjeta(a.items[i0], i0);
  else if (n) {
    const vol = a.items.reduce((x, it) => x + kgMovidos(it.sets.filter(s => s.hecho), it.ej), 0);
    h += `<section class="ent-todo"><span class="ent-todo-ok">${SVG.check}</span><div class="t2">Todo hecho</div><div class="mut">${hechas} ${hechas === 1 ? 'serie' : 'series'} · ${miles(Math.round(vol))} kg movidos</div><button class="btn pri" id="finTodo">Terminar entreno</button></section>`;
  } else h += vacio('pesa', 'Sin ejercicios', 'Este entreno se ha quedado sin ejercicios.', 'Salir del entreno', 'finVacio');
  // Lo que viene, en el orden en que toca después del que tienes en foco; y lo hecho, para corregirlo
  const orden = Array.from({ length: n }, (_, k) => (Math.max(0, i0) + k) % n);
  const pend = orden.filter(k => k !== i0 && !hechoEj(a.items[k])), hech = a.items.map((_, k) => k).filter(k => k !== i0 && hechoEj(a.items[k]));
  if (pend.length) h += `<div class="sec ent-sec"><span class="t2">A continuación</span><span class="mut">${pend.length} ${pend.length === 1 ? 'ejercicio' : 'ejercicios'}</span></div><div class="card ent-lista">${pend.map(fila).join('')}</div>`;
  if (hech.length) h += `<div class="sec ent-sec"><span class="t2">Hechos</span><span class="mut">${hech.length} de ${n}</span></div><div class="card ent-lista">${hech.map(fila).join('')}</div>`;
  h += `<div class="menu-acc ent-acc"><button id="recortar"><span class="m-ic">${ic('reloj', 18)}</span><span class="sp">Voy justo de tiempo<small>Recorta lo que te queda</small></span></button>
      <button id="cancel" class="m-peligro"><span class="m-ic">${ic('x', 18)}</span><span class="sp">Salir del entreno<small>Guarda lo hecho o descártalo</small></span></button></div>`;
  const y = scrollY; $('#app').innerHTML = h; scrollTo(0, y);
  pintarDescanso(); // cablea −15 s / +15 s / Ya y pone el anillo en su punto

  const tc = () => { const el = $('#crono'); if (!el || !S.activa) { clearInterval(crono); return; } const s = Math.floor((Date.now() - S.activa.inicio) / 1000); el.textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`; };
  clearInterval(crono); tc(); crono = setInterval(tc, 1000);
  // Pone un ejercicio en foco: se repinta la pantalla y sube hasta él
  const abrir = (k, centrar = true) => {
    ejAbierto = k; vEntreno();
    const c = $('.ej-act') || $('.ent-todo');
    animar(c, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: E_OUT });
    if (centrar && c) { irA(c); setTimeout(verSerie, 480); }
  };
  // Al marcar una serie solo se repinta lo que cambia (sin volver a dibujar toda la pantalla)
  const repintar = i => {
    const it = a.items[i], card = $(`.ej[data-ej="${i}"]`); if (!card) return vEntreno();
    if (card.classList.contains('ej-act')) {
      const jA = it.sets.findIndex(s => !s.hecho);
      it.sets.forEach((s, j) => {
        const f = $(`[data-f="${i}:${j}"]`, card); if (f) { f.classList.toggle('hecha', !!s.hecho); f.classList.toggle('ahora', !s.hecho && j === jA); f.classList.toggle('luego', !s.hecho && j !== jA); }
        $$(`[data-c="${i}:${j}"]`, card).forEach(c => c.classList.toggle('ok', !!s.hecho));
        const k = $(`input[data-i="${i}"][data-j="${j}"][data-k=kg]`, card); if (k && document.activeElement !== k && leerNum(k.value) !== String(s.kg ?? '')) k.value = verNum(s.kg);
        const r = $(`input[data-i="${i}"][data-j="${j}"][data-k=reps]`, card); if (r && document.activeElement !== r && r.value !== String(s.reps ?? '')) r.value = s.reps ?? '';
        const b = $(`.chk[data-i="${i}"][data-j="${j}"]`, card); if (b) { b.classList.toggle('on', !!s.hecho); b.setAttribute('aria-pressed', !!s.hecho); }
        const nn = $(`[data-n="${i}:${j}"]`, card); if (nn) nn.innerHTML = numSerie(s, j, a.items[i].lados);
      });
      const rap = $('.rapido', card), toca = jA >= 0 ? `${i}:${jA}` : ''; // el panel baja a la serie que toca
      if ((rap ? rap.dataset.rap : '') !== toca) {
        if (rap) rap.remove();
        if (toca) { $(`[data-f="${toca}"]`, card).insertAdjacentHTML('afterend', rapidoHTML(i, jA)); cablearRapido($('.rapido', card)); }
      }
      const pc = $('[data-prc]', card); if (pc) pc.classList.toggle('on', it.sets.some(s => s.pr));
      const av = $(`[data-av="${i}"]`, card); if (av) av.innerHTML = avisoSeguro(it.aviso);
      $$('.consejo, .cal-linea', card).forEach(x => { x.hidden = it.sets.some(s => s.hecho); }); // lo de antes de empezar
    } else { const f = $('.ej-fila', card); if (f) f.innerHTML = filaEj(it, i); }
    card.classList.toggle('hecho', hechoEj(it));
    const [tot, he] = cuenta(), sg = $$('#eProg i')[i];
    if (sg) { const t = it.sets.length, hh = it.sets.filter(s => s.hecho).length; sg.classList.toggle('h', !!t && hh === t); sg.firstChild.style.transform = `scaleX(${t ? (hh / t).toFixed(3) : 0})`; }
    $('#eProg').setAttribute('aria-valuenow', he); $('#eProg').setAttribute('aria-valuemax', tot);
    girar($('#eHechas'), he); $('#eTot').textContent = tot;
    $('#fin').classList.toggle('listo', !!tot && he === tot);
  };
  // Recompensa al marcar: el ✓ salta con una onda y la fila se ilumina de lado a lado
  const premio = (i, j) => {
    const b = $(`.chk[data-i="${i}"][data-j="${j}"]`); if (!b || reducido()) return;
    b.classList.remove('salta'); void b.offsetWidth; b.classList.add('salta');
    $$(`[data-c="${i}:${j}"]`).forEach(c => { c.classList.remove('destello'); void c.offsetWidth; c.classList.add('destello'); });
    setTimeout(() => { b.classList.remove('salta'); $$(`[data-c="${i}:${j}"]`).forEach(c => c.classList.remove('destello')); }, 700);
  };
  const accAdd = i => { const it = a.items[i], l = it.sets[it.sets.length - 1]; it.sets.push({ kg: l ? l.kg : '', reps: '', hecho: false, ant: '—', ph: it.r[1] }); guardar(); rehacer(i); };
  const accDel = i => { const it = a.items[i]; if (it.sets.length < 2) return; it.sets.pop(); guardar(); rehacer(i); };
  const cambiarA = (i, id) => {
    const it = a.items[i]; it.ej = id; const sg = sugerencia(it, a.fecha), u = ultimo(id, a.fecha);
    it.sets.forEach((s, k) => { if (!s.hecho) { s.kg = sg.kg ?? ''; s.ant = u && u.sets[k] ? `${kg(u.sets[k].kg)}×${u.sets[k].reps}` : '—'; s.ph = u && u.sets[k] ? u.sets[k].reps : it.r[1]; } });
    guardar(); rehacer(i);
  };
  const accSwap = i => elegirEjercicio(id => cambiarA(i, id), ej(a.items[i].ej).grupo);
  // «Ocupada»: dejarlo para luego o (si no lo ha empezado) hacerlo en otra del mismo músculo
  const accOcupada = i => {
    const it = a.items[i], sig = ejSiguiente(a, i), luego = sig >= 0 && sig !== i, otras = it.sets.some(s => s.hecho) ? [] : sustitutas(a, it);
    const peso = id => { const p = sugerencia({ ...it, ej: id }, a.fecha).kg; return p == null ? 'Primera vez: busca tu peso' : `${ultimo(id, a.fecha) ? '' : '~'}${kg(p)} kg`; };
    hoja(`<div class="eyebrow">Máquina ocupada</div><div class="t2" style="margin:2px 0 14px">${esc(ej(it.ej).nombre)}</div>
      ${luego ? `<div class="menu-acc ocup-luego"><button data-luego><span class="m-ic">${icl(IC_SALTAR, 18)}</span><span class="sp">Dejarlo para luego<small>Pasa a ${esc(ej(a.items[sig].ej).nombre)} y vuelves después</small></span></button></div>` : ''}
      ${otras.length ? `<div class="ocup-t">${luego ? 'O hazlo en otra' : 'Hazlo en otra'}</div><div class="menu-acc ocup-lista">${otras.map(o => `<button data-otra="${esc(o.id)}">${foto(o.id)}<span class="sp">${esc(o.nombre)}<small>${peso(o.id)}</small></span></button>`).join('')}</div>` : ''}
      ${luego || otras.length ? '' : '<p class="mut">No queda otro ejercicio al que pasar ni otra máquina para cambiar.</p>'}`, null, sh => {
      { const x = $('[data-luego]', sh); if (x) x.onclick = () => { cerrarHoja(); abrir(sig); }; }
      $$('[data-otra]', sh).forEach(b => b.onclick = () => { cerrarHoja(); cambiarA(i, b.dataset.otra); });
    });
  };
  const accNota = i => {
    const it = a.items[i];
    hoja(`<div class="eyebrow">${esc(ej(it.ej).nombre)}</div><div class="t2" style="margin:6px 0 12px">¿Cómo ha ido?</div>
      <textarea class="campo" id="nt" rows="4" style="height:auto;padding:12px" placeholder="Ej.: la última serie me costó mucho, me molesta el hombro, la máquina estaba ocupada…">${esc(it.nota || '')}</textarea>
      <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${['Muy fácil', 'Justo', 'Muy duro', 'Me molesta ', 'No noté el músculo', 'Máquina ocupada'].map(p => `<button class="chip" data-p="${p}">${p.trim()}</button>`).join('')}</div>
      <button class="btn pri" id="ntok" style="margin-top:14px">Guardar</button>`, null, sh => {
      const t = $('#nt', sh); setTimeout(() => t.focus(), 250);
      $$('[data-p]', sh).forEach(x => x.onclick = () => { t.value = (t.value ? t.value.replace(/\s*$/, '. ') : '') + x.dataset.p; t.focus(); });
      $('#ntok', sh).onclick = () => { it.nota = t.value.trim(); guardar(); cerrarHoja(); rehacer(i); };
    });
  };
  // Menú "…" de cada ejercicio: lo que no se usa en cada serie (vídeo, ficha, ajustes, nota, quitar serie, cambiar máquina, saltar)
  const menuEj = i => {
    const it = a.items[i], e = ej(it.ej), aj = S.ajustes[it.ej] || e.aj, sig = ejSiguiente(a, i);
    hoja(`<div class="eyebrow">${esc(e.grupo)}</div><div class="t2" style="margin:2px 0 14px">${esc(e.nombre)}</div><div class="menu-acc">
      ${e.video ? `<button data-video="${esc(it.ej)}"><span class="m-ic lima">${ic('play', 18)}</span><span class="sp">Cómo se hace</span></button>` : ''}
      <button data-mficha><span class="m-ic">${ic('idea', 18)}</span><span class="sp">Ficha y progreso</span></button>
      <button data-majuste><span class="m-ic">${ic('ajustes', 18)}</span><span class="sp">Ajustes de la máquina${aj ? `<small>${esc(aj)}</small>` : ''}</span></button>
      <button data-nota="${i}"><span class="m-ic">${ic('nota', 18)}</span><span class="sp">${it.nota ? 'Cambiar la nota' : 'Apuntar una nota'}</span></button>
      ${it.sets.length > 1 ? `<button data-del="${i}"><span class="m-ic">${icl(IC_MENOS, 18)}</span><span class="sp">Quitar una serie</span></button>` : ''}
      <button data-swap="${i}"><span class="m-ic">${icl(IC_CAMBIO, 18)}</span><span class="sp">Cambiar de máquina</span></button>
      ${sig >= 0 && sig !== i ? `<button data-saltar><span class="m-ic">${icl(IC_SALTAR, 18)}</span><span class="sp">Saltar por ahora<small>Pasa a ${esc(ej(a.items[sig].ej).nombre)}</small></span></button>` : ''}</div>`, null, sh => {
      $('[data-mficha]', sh).onclick = () => ficha(it.ej);
      $('[data-majuste]', sh).onclick = () => editarAjuste(it.ej, () => rehacer(i));
      $('[data-nota]', sh).onclick = () => accNota(i);
      { const x = $('[data-del]', sh); if (x) x.onclick = () => { cerrarHoja(); accDel(i); }; }
      $('[data-swap]', sh).onclick = () => accSwap(i);
      { const x = $('[data-saltar]', sh); if (x) x.onclick = () => { cerrarHoja(); abrir(sig); }; }
    });
  };
  // El peso de una serie; las siguientes sin hacer que estaban vacías, a 0 o con el mismo peso se ponen igual
  const ponerKg = (R, i, j, nuevo) => {
    const it = a.items[i], viejo = it.sets[j].kg;
    it.sets[j].kg = nuevo;
    it.sets.forEach((x, m) => { if (m > j && !x.hecho && (x.kg === '' || x.kg == null || +x.kg === 0 || String(x.kg) === String(viejo))) {
      x.kg = nuevo; const e = $(`input[data-i="${i}"][data-j="${m}"][data-k=kg]`, R); if (e) e.value = verNum(nuevo); } });
    const sg = siguienteSerie(), t = $('#descSlot .t-luego b'); if (sg && t) t.textContent = sg.txt;
    guardarLuego();
  };
  // Marcar o desmarcar una serie (el ✓ y los botones de reps pasan por aquí)
  const marcar = (i, j) => {
    const it = a.items[i], s = it.sets[j], acabado0 = it.sets.every(x => x.hecho), b = $(`.chk[data-i="${i}"][data-j="${j}"]`);
    if (!s.hecho && s.reps === '') s.reps = String(s.ph);
    if (!s.hecho && (s.kg === '' || s.kg == null)) { toast('Pon el peso primero'); $(`input[data-i="${i}"][data-j="${j}"][data-k=kg]`).focus(); return; }
    if (!s.hecho) marcarSerie(a, i, j);
    else { s.hecho = false; s.pr = false; if (!it.sets.some(x => x.hecho)) it.orden = null; it.aviso = ''; } // si desmarcas todo, vuelve a su sitio
    guardar(); repintar(i);
    entrenadorEnDirecto(s.hecho ? 'serie' : 'nada', i, j); // en segundo plano: la píldora junto al botón de IA (auto.js)
    if (!s.hecho) { pintarDescanso(); return; }
    premio(i, j);
    if (navigator.vibrate) navigator.vibrate(30);
    if (s.pr) celebrarRecord(it, s, b);
    const acabado = it.sets.every(x => x.hecho), sig = ejSiguiente(a, i);
    if (acabado && !acabado0) {
      // Ejercicio terminado: pasa al siguiente (o, si era el último, a "Todo hecho")
      setTimeout(() => { if (S.activa !== a || ejAbierto !== i) return; abrir(sig); }, 420);
    } else {
      setTimeout(verSerie, 60); // la siguiente serie, entera a la vista
    }
    const desc = descansoTras(a, i, j); // por brazos: tras el izquierdo va directo el derecho; el descanso, después de los dos
    if (desc === 0) pararTimer(); else if (desc) iniciarTimer(desc);
  };
  const cablearRapido = r => {
    if (!r) return;
    const [i, j] = r.dataset.rap.split(':').map(Number), it = a.items[i], s = it.sets[j], R = r.closest('.ej');
    const campo = k => $(`input[data-i="${i}"][data-j="${j}"][data-k=${k}]`, R);
    $$('[data-paso]', r).forEach(b => b.onclick = () => {
      const paso = +b.dataset.paso * (ej(it.ej).inc || 2.5);
      if (paso < 0 && (s.kg === '' || s.kg == null)) return;
      const v = String(Math.max(0, Math.round(((+s.kg || 0) + paso) * 100) / 100));
      ponerKg(R, i, j, v); campo('kg').value = verNum(v);
    });
    $$('[data-reps]', r).forEach(b => b.onclick = () => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
      s.reps = b.dataset.reps; campo('reps').value = s.reps;
      // el panel baja a la serie siguiente: un doble toque no debe pulsar lo que aparece bajo el dedo
      const ser = r.closest('.ser'); ser.classList.add('recien'); setTimeout(() => ser.classList.remove('recien'), 400);
      marcar(i, j);
    });
  };
  // Cablea los controles de una tarjeta (o de toda la pantalla): así +Serie, Nota, Cambiar máquina… repintan solo su tarjeta
  const cablear = R => {
  $$('input[data-k]', R).forEach(inp => inp.oninput = () => {
    const i = +inp.dataset.i, j = +inp.dataset.j, v = leerNum(inp.value);
    if (inp.dataset.k === 'kg') ponerKg(R, i, j, v); else { a.items[i].sets[j].reps = v; guardarLuego(); }
  });
  $$('.chk', R).forEach(b => b.onclick = () => marcar(+b.dataset.i, +b.dataset.j));
  cablearRapido($('.rapido', R));
  $$('[data-ocupada]', R).forEach(b => b.onclick = () => accOcupada(+b.dataset.ocupada));
  $$('[data-add]', R).forEach(b => b.onclick = () => accAdd(+b.dataset.add));
  $$('[data-abrir]', R).forEach(b => b.onclick = () => abrir(+b.dataset.abrir));
  $$('[data-mas]', R).forEach(b => b.onclick = () => menuEj(+b.dataset.mas));
  $$('[data-aj]', R).forEach(b => b.onclick = () => { const i = +b.dataset.aj; editarAjuste(a.items[i].ej, () => rehacer(i)); });
  $$('[data-consejo]', R).forEach(b => b.onclick = () => { const c = b.closest('.consejo'), on = c.classList.toggle('abierto'); b.setAttribute('aria-expanded', on); });
  $$('[data-info]', R).forEach(b => b.onclick = () => ficha(b.dataset.info));
  };
  const rehacer = i => { const c = $(`.ej[data-ej="${i}"]`); if (!c || !c.classList.contains('ej-act')) return vEntreno(); c.outerHTML = tarjeta(a.items[i], i); cablear($(`.ej[data-ej="${i}"]`)); pintarDescanso(); repintar(i); };
  cablear($('#app'));
  const salir = () => hoja(`<div class="t2">¿Salir del entreno?</div><p class="mut" style="margin:8px 0 16px">Puedes guardar lo que llevas o descartarlo.</p>
    <button class="btn pri" id="sg">Guardar lo hecho y terminar</button><button class="btn" id="sd" style="color:var(--mal)">Descartar entreno</button>`, null, sh => {
    $('#sg', sh).onclick = () => { cerrarHoja(); terminar(); };
    $('#sd', sh).onclick = () => { S.activa = null; guardar(); pararTimer(); cerrarHoja(); render(); setTimeout(comprobarVersion, 1000); };
  });
  $('#entMin').onclick = () => { tab = 'inicio'; render(); scrollTo(0, 0); };
  $('#recortar').onclick = justoDeTiempo;
  $('#cancel').onclick = salir;
  { const v = $('#finVacio'); if (v) v.onclick = salir; }
  const fin = () => {
    const quedan = a.items.reduce((x, it) => x + it.sets.filter(s => !s.hecho).length, 0);
    if (!quedan) return terminar();
    hoja(`<div class="t2">¿Terminar ya?</div><p class="mut" style="margin:8px 0 16px">Te ${quedan === 1 ? 'queda 1 serie' : `quedan ${quedan} series`} sin marcar. Se guarda solo lo que has hecho.</p>
      <button class="btn pri" id="fsi">Terminar entreno</button><button class="btn" id="fno">Seguir entrenando</button>`, null, sh => {
      $('#fsi', sh).onclick = () => { cerrarHoja(); terminar(); };
      $('#fno', sh).onclick = () => cerrarHoja();
    });
  };
  $('#fin').onclick = fin;
  { const t = $('#finTodo'); if (t) t.onclick = fin; }
}
// Récord: píldora lima que baja desde arriba con un brillo, y confeti que sale del ✓
function celebrarRecord(it, s, desde) {
  const old = $('#pr-pill'); if (old) old.remove();
  const p = document.createElement('div'); p.id = 'pr-pill'; p.setAttribute('role', 'status');
  p.innerHTML = `<span class="pr-ic">${ic('trofeo', 18)}</span><span class="sp"><b>Nuevo récord</b><span>${esc(ej(it.ej).nombre)} · ${kg(+s.kg)} kg × ${esc(s.reps)}</span></span>`;
  document.body.appendChild(p);
  setTimeout(() => { p.classList.add('sale'); setTimeout(() => p.remove(), 260); }, 2800);
  if (reducido() || !desde) return;
  const r = desde.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let k = 0; k < 24; k++) {
    const c = document.createElement('i'), ang = Math.random() * Math.PI * 2, v = 60 + Math.random() * 90; c.className = 'cf';
    c.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.cos(ang) * v).toFixed(1)}px;--dy:${(Math.sin(ang) * v - 80).toFixed(1)}px;--r:${Math.round(Math.random() * 540)}deg;background:${k % 3 ? 'var(--acc)' : 'var(--blanco)'}`;
    document.body.appendChild(c); setTimeout(() => c.remove(), 950);
  }
}

// Lo que Terminar escribe en el historial (sin pantalla: también sirve para comprobar lo que pide el chat)
function guardarSesion(a) {
  let series = 0, vol = 0;
  // orden real 1..n según cuándo empezaste cada ejercicio
  const hechosOrd = a.items.filter(it => it.sets.some(s => s.hecho)).sort((x, y) => (x.orden || 99) - (y.orden || 99));
  const delDia = () => Object.values(S.logs).flatMap(l => l.filter(x => x.fecha === a.fecha));
  const previos = Math.max(0, ...delDia().map(x => x.orden || 0)); // segundo entreno del día: sigue la numeración
  a.items.forEach(it => {
    const sets = it.sets.filter(s => s.hecho && s.kg !== '').map(s => ({ kg: +s.kg, reps: +s.reps || 0 }));
    if (!sets.length) return;
    series += sets.length; vol += kgMovidos(sets, it.ej);
    if (S.proxPeso) delete S.proxPeso[it.ej]; // la propuesta de la IA ya se ha usado
    const l = S.logs[it.ej] = S.logs[it.ej] || [];
    const p = l.findIndex(x => x.fecha === a.fecha);
    const orden = previos + hechosOrd.indexOf(it) + 1, t0 = Math.min(...it.sets.filter(s => s.hecho && s.t).map(s => s.t)), hora = isFinite(t0) ? new Date(t0).toTimeString().slice(0, 5) : undefined;
    if (p >= 0) { l[p].sets = l[p].sets.concat(sets); if (it.nota) l[p].nota = [l[p].nota, it.nota].filter(Boolean).join(' · '); if (it.lados) l[p].lados = true; }
    else l.push(Object.assign({ fecha: a.fecha, sets, orden }, it.nota ? { nota: it.nota } : {}, hora ? { hora } : {}, it.lados ? { lados: true } : {}));
    l.sort((x, y) => x.fecha < y.fecha ? -1 : 1);
  });
  let min = 0;
  if (series) {
    // si se quedó abierto de otro día, la duración llega hasta la última serie marcada
    const fin = a.fecha === hoy() ? Date.now() : Math.max(a.inicio, ...a.items.flatMap(it => it.sets.map(s => s.t || 0)));
    min = Math.round((fin - a.inicio) / 60000);
    // El día suma todos sus entrenos: series y kilos salen del historial (como recalcular en ia.js)
    const d = S.dias[a.fecha], otro = d && d.estado === 'fui';
    // `primera`: el entreno con el que empezó el día, adonde vuelve la rotación si se borra
    S.dias[a.fecha] = { estado: 'fui', rutina: a.rutina, series: delDia().flatMap(x => x.sets).length, volumen: Math.round(volHecho(a.fecha)), min: min + ((otro && d.min) || 0), ...(otro ? { primera: d.primera || d.rutina } : {}) };
    S.siguiente = (a.idx + 1) % S.rutina.length;
  }
  return { series, vol, min };
}
function terminar(silencioso) {
  const a = S.activa, { series, vol, min } = guardarSesion(a);
  const hechos = a.items.filter(it => it.sets.some(s => s.hecho));
  // Récords de hoy: la mejor serie marcada como récord de cada ejercicio
  const recs = hechos.map(it => { const b = it.sets.filter(s => s.hecho && s.pr).sort((x, y) => e1(y, it.ej) - e1(x, it.ej))[0]; return b && { ej: it.ej, kg: +b.kg, reps: +b.reps || 0 }; }).filter(Boolean);
  S.activa = null; ejAbierto = undefined; guardar(); pararTimer(); clearInterval(crono); render(); scrollTo(0, 0);
  if (!series) { entrenadorEnDirecto('nada'); toast('Entreno vacío, no se guardó nada'); return; }
  encolarAjuste(a.fecha, a.rutina, a.inicio); // la IA ajusta sola la próxima sesión, en segundo plano (auto.js)
  hacerCopia(false); // copia automática en Drive
  setTimeout(comprobarVersion, 1000); // si había versión nueva esperando, se aplica en cuanto se cierre el resumen
  if (silencioso) toast(`Entreno del ${DIAS[fdate(a.fecha).getDay()]} guardado`);
  else pantallaFin({ fecha: a.fecha, rutina: a.rutina, series, vol: Math.round(vol), min, recs, hechos });
}
// Entreno que se quedó "en curso" de otro día (se olvidó de terminarlo): al abrir la app pregunta qué hacer
function entrenoOlvidado() {
  const a = S.activa; if (!a || a.fecha >= hoy()) return;
  if (Date.now() - (a.inicio || 0) < 6 * 3600e3) return; // entreno que cruza la medianoche: sigue en curso
  if (!a.items.some(it => it.sets.some(s => s.hecho))) { S.activa = null; guardar(); render(); return; }
  const dif = Math.round((fdate(hoy()) - fdate(a.fecha)) / 864e5), cuando = dif === 1 ? 'de ayer' : `del ${DIAS[fdate(a.fecha).getDay()]} ${fdate(a.fecha).getDate()}`;
  hoja(`<div class="t2">¿Guardar el entreno ${cuando}?</div><p class="mut" style="margin:8px 0 16px">${esc(nombreDia(a.rutina))}: se quedó sin terminar. Se guarda en su día con las series que marcaste.</p>
    <button class="btn pri" id="eoG">Guardar lo hecho</button><button class="btn" id="eoD" style="color:var(--mal)">Descartarlo</button>`, null, sh => {
    $('#eoG', sh).onclick = () => { cerrarHoja(); terminar(true); };
    $('#eoD', sh).onclick = () => { S.activa = null; guardar(); pararTimer(); cerrarHoja(); render(); setTimeout(comprobarVersion, 1000); };
  });
}

// ================= Fin de entreno =================
// Cifra que cuenta de 0 a su valor (cifras tabulares, para que no baile)
function contarCifra(el, fin, ms = 900, retraso = 0) {
  const fmt = miles;
  if (reducido()) { el.textContent = fmt(fin); return; }
  el.textContent = '0';
  setTimeout(() => { const t0 = performance.now(); const paso = t => { const p = Math.min(1, (t - t0) / ms); el.textContent = fmt(fin * (1 - Math.pow(1 - p, 3))); if (p < 1 && el.isConnected) requestAnimationFrame(paso); }; requestAnimationFrame(paso); }, retraso);
}
// Confeti lima con canvas (sin librerías): sale de arriba, cae girando y se apaga solo
function confetiFin(cv, n = 110) {
  if (!cv || reducido()) return;
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, cx = cv.getContext('2d'); if (!cx || !W) return;
  cv.width = W * dpr; cv.height = H * dpr; cx.scale(dpr, dpr);
  const COL = ['#d4f24a', '#d4f24a', '#e6fb8a', '#f4f4f5', '#b9d63a'];
  const ps = Array.from({ length: n }, (_, k) => ({ x: W / 2 + (Math.random() - .5) * 60, y: H * .18, vx: (Math.random() - .5) * 9, vy: -6 - Math.random() * 7, g: .22 + Math.random() * .08,
    w: 5 + Math.random() * 5, h: 8 + Math.random() * 6, r: Math.random() * 6.3, vr: (Math.random() - .5) * .35, c: COL[k % COL.length], t: Math.random() * 6.3 }));
  const t0 = performance.now();
  const paso = t => {
    if (!cv.isConnected) return;
    const dt = t - t0; cx.clearRect(0, 0, W, H);
    let vivos = 0;
    ps.forEach(p => {
      p.vy += p.g; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.t += .12;
      if (p.y > H + 20) return; vivos++;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, Math.cos(p.t)); cx.globalAlpha = Math.max(0, Math.min(1, (2600 - dt) / 500));
      cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
    });
    if (vivos && dt < 2600) requestAnimationFrame(paso); else cx.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(paso);
}
// Volumen de un día (los días antiguos o editados a mano pueden no tenerlo guardado)
const volHecho = f => Object.entries(S.logs).reduce((t, [id, l]) => t + l.filter(x => x.fecha === f).reduce((a, x) => a + kgMovidos(x.sets, id), 0), 0);
const volDia = f => (S.dias[f] && S.dias[f].volumen) || volHecho(f);
// Pantalla completa al terminar: cifras que cuentan, comparación con la última vez, récords, confeti y la revisión del entrenador
function pantallaFin(r) {
  const old = $('#fin-ent'); if (old) old.remove();
  const prevF = Object.keys(S.dias).filter(f => f < r.fecha && S.dias[f].estado === 'fui' && S.dias[f].rutina === r.rutina).sort().pop();
  const prevV = prevF ? Math.round(volDia(prevF)) : 0, dif = prevV ? Math.round((r.vol - prevV) / prevV * 100) : null, mx = Math.max(r.vol, prevV, 1);
  const rach = rachaObjetivo(), cambios = r.hechos.map(it => ({ e: ej(it.ej), sg: sugerencia(it, null) })).filter(x => x.sg.sube || x.sg.baja);
  let n = 0; const A = () => `style="--i:${n++}"`;
  const el = document.createElement('div'); el.id = 'fin-ent'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Entreno hecho');
  el.innerHTML = `<canvas class="fin-cf" aria-hidden="true"></canvas><div class="fin-sc">
    <button class="icono fin-x" id="finX" aria-label="Cerrar">${ic('x', 18)}</button>
    <div class="fin-hero">
      <div class="fin-a" ${A()}><svg class="fin-check" viewBox="0 0 80 80" aria-hidden="true"><circle class="fc-o" cx="40" cy="40" r="36"/><circle class="fc-c" cx="40" cy="40" r="36"/><path class="fc-p" d="M25 41l10 10 20-21"/></svg></div>
      <div class="titulo fin-a" ${A()}>Entreno hecho</div>
      <div class="mut fin-a fin-sub" ${A()}>${esc(nombreDia(r.rutina))} · ${r.min >= 1 ? `${r.min} min` : 'menos de 1 min'}</div>
      ${rach ? `<div class="fin-a" ${A()}><span class="fin-racha">${ic('llama', 14)}${rach} ${rach === 1 ? 'semana' : 'semanas'} cumpliendo</span></div>` : ''}
    </div>
    <div class="fin-stats fin-a" ${A()}>
      <div><b data-cuenta="${r.series}">${r.series}</b><span>${r.series === 1 ? 'serie' : 'series'}</span></div>
      <div><b data-cuenta="${r.vol}">${miles(r.vol)}</b><span>kg movidos</span></div>
      <div><b ${r.min >= 1 ? `data-cuenta="${r.min}"` : ''}>${durMin(r.min)}</b><span>min</span></div>
    </div>
    ${prevV ? `<div class="fin-card fin-a" ${A()}><div class="fin-ct"><span class="t4">Frente a la última vez</span>${dif ? `<span class="delta ${dif > 0 ? 'ok' : 'mal'}">${ic(dif > 0 ? 'sube' : 'baja', 11)}${Math.abs(dif)} %</span>` : '<span class="delta">Igual</span>'}</div>
      <div class="fin-bar"><span class="xs">Hoy</span><div class="b"><i style="--p:${(r.vol / mx).toFixed(3)}"></i></div><b>${miles(r.vol)} kg</b></div>
      <div class="fin-bar ant"><span class="xs">${fcorta(prevF)}</span><div class="b"><i style="--p:${(prevV / mx).toFixed(3)}"></i></div><b>${miles(prevV)} kg</b></div></div>`
    : `<div class="fin-card fin-a fin-prim" ${A()}>${ic('rayo', 16)}<span>Primera vez con este entreno: la próxima podrás compararte.</span></div>`}
    ${r.recs.length ? `<div class="fin-sec fin-a" ${A()}>${r.recs.length === 1 ? 'Récord de hoy' : `${r.recs.length} récords hoy`}</div>${r.recs.map(x => `<div class="fin-rec fin-a" ${A()}><span class="fin-rec-ic">${ic('trofeo', 20)}</span><div class="sp"><div class="t4">${esc(ej(x.ej).nombre)}</div><div class="xs mut">Nuevo mejor: ${kg(x.kg)} kg${ej(x.ej).asistida ? ' de ayuda' : ''} × ${esc(x.reps)}</div></div></div>`).join('')}` : ''}
    <div class="fin-local fin-a" ${A()}><div class="fin-sec">Para la próxima</div><div class="fin-card">${cambios.map(({ e, sg }) => `<div class="fin-it"><span class="${sg.sube ? 'c-sube' : 'c-baja'}">${ic(sg.sube ? 'sube' : 'baja', 16)}</span><span class="sp">${esc(e.nombre)}</span><b>${e.asistida ? 'ayuda ' : ''}${kg(sg.kg)} kg</b></div>`).join('') || '<div class="fin-it"><span class="sp">Mismos pesos: a por más reps.</span></div>'}</div></div>
  </div>
  <div class="fin-pie"><button class="btn pri" id="finOk">Listo</button></div>`;
  document.body.appendChild(el); document.body.classList.add('con-fin');
  $$('[data-cuenta]', el).forEach((b, k) => contarCifra(b, +b.dataset.cuenta, 900, 260 + k * 90));
  setTimeout(() => confetiFin($('.fin-cf', el), r.recs.length ? 150 : 100), 350);
  const cerrar = () => {
    if (!el.isConnected || el.classList.contains('sale')) return;
    el.classList.add('sale'); document.body.classList.remove('con-fin');
    setTimeout(() => { el.remove(); comprobarVersion(); }, reducido() ? 0 : 230);
  };
  $('#finX', el).onclick = cerrar; $('#finOk', el).onclick = cerrar;
  el.tabIndex = -1; el.focus({ preventScroll: true });
}

// Resumen del entreno con la propuesta del entrenador para la próxima vez, y envío a Claude (desde el día ya guardado).
function revision(fecha, rutinaId, items) {
  const filas = items.map(it => {
    const e = ej(it.ej), l = (S.logs[it.ej] || []).find(x => x.fecha === fecha), sg = sugerencia(it, null);
    return { e, it, l, sg };
  });
  hoja(`<div class="eyebrow">Revisión del entrenador</div><div class="t2" style="margin:2px 0 14px">Para la próxima</div>
    <div class="lista">${filas.map(({ e, it, l, sg }) => `<div class="it" style="align-items:flex-start">${foto(it.ej)}<div class="sp"><div class="t4">${esc(e.nombre)}</div>
      <div class="mut xs">${l ? l.sets.map(s => `${kg(s.kg)}×${esc(s.reps)}`).join(' · ') : ''}${l && l.nota ? ` · «${esc(l.nota)}»` : ''}</div>
      <div class="sm" style="margin-top:6px"><span style="color:${sg.sube ? 'var(--ok)' : sg.baja ? 'var(--mal)' : 'var(--sec)'}">${ic(sg.sube ? 'sube' : sg.baja ? 'baja' : 'igual', 14)}</span> ${sg.txt}</div></div></div>`).join('')}</div>
    <button class="btn pri" id="arevia" style="margin-top:16px">${ic('ia', 18)}Revisar con el entrenador IA</button>
`, null, sh => {
    $('#arevia', sh).onclick = () => abrirEntrenador(`Revisa el entreno que acabo de terminar (${fecha}) ejercicio por ejercicio y dime qué cambiarías para la próxima.`);
  });
}

// ================= Descanso =================
// El fin del descanso se guarda en S.activa.descansoFin: si la app se recarga, el descanso sigue donde iba.
// Estado: tEnd (fin, 0 = sin descanso), tTot (total, para el anillo) y tInt (cuenta en marcha; sin él y con tEnd = "¡Serie 2!").
// La tarjeta de Entreno se pinta desde ese estado (descansoHTML, nada sin descanso); la franja #encurso e Inicio leen el mismo descansoFin.
let tEnd = 0, tInt = null, tTot = 0, tUlt = -1;
const C_DESC = 2 * Math.PI * 47, mmss = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;
function descansoHTML() {
  const a = S.activa; if (!a || !tEnd) return '';
  const sig = siguienteSerie();
  const que = sig ? (sig.i !== ejAbierto ? esc(ej(a.items[sig.i].ej).nombre) : `serie ${sig.n}`) : '';
  const fin = !tInt, r = Math.max(0, Math.ceil((tEnd - Date.now()) / 1000));
  const reloj = `<div class="reloj"><svg viewBox="0 0 108 108" aria-hidden="true"><defs><linearGradient id="gDesc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ecff7a"/><stop offset="1" stop-color="#b3d81e"/></linearGradient></defs>
    <circle class="t-pista" cx="54" cy="54" r="47"/><circle class="t-arco" cx="54" cy="54" r="47" stroke-dasharray="${C_DESC.toFixed(1)}" stroke-dashoffset="0" transform="rotate(-90 54 54)"/></svg>
    <div class="reloj-c"><b class="t">${mmss(r)}</b><span class="t-ok">${SVG.check}</span><span class="reloj-u">descanso</span></div></div>`;
  return `<section class="desc timer ${fin ? 'fin' : ''}" role="timer" aria-label="Descanso">${reloj}<div class="desc-d"><div class="t-et" id="tl">${fin ? (sig ? `¡Serie ${sig.n}!` : '¡Siguiente serie!') : sig ? `Siguiente: ${que}` : 'Descanso'}</div><div class="t-luego" id="tLuego">${sig ? `<b>${esc(sig.txt)}</b>` : ''}</div>
    <div class="desc-bs"><button id="tMenos" aria-label="Quitar 15 segundos">−15 s</button><button id="tMas" aria-label="Sumar 15 segundos">+15 s</button><button id="tx" aria-label="Saltar el descanso">${icl(IC_SALTAR, 15)}Ya</button></div></div></section>${ofertaAvisos()}`;
}
function pintarDescanso() {
  const s = $('#descSlot'); if (!s) return;
  s.innerHTML = descansoHTML();
  const t = $('.timer', s);
  if (t) { $('#tMenos', t).onclick = () => moverDescanso(-15); $('#tMas', t).onclick = () => moverDescanso(15); $('#tx', t).onclick = pararTimer; }
  cablearOfertaAvisos(s);
  anilloDescanso();
}
// El anillo se vacía solo con una animación lineal (sigue bien aunque el JS vaya a tirones); al acabar se llena en lima
function anilloDescanso() {
  const c = $('.timer .t-arco'); if (!c) return;
  c.getAnimations && c.getAnimations().forEach(x => x.cancel());
  const resto = tInt ? Math.max(0, tEnd - Date.now()) : 0, f = tInt ? Math.min(1, resto / tTot) : 1, o = v => (C_DESC * (1 - v)).toFixed(2) + 'px';
  c.style.strokeDashoffset = tInt ? o(0) : o(1);
  if (tInt && !reducido() && c.animate) c.animate([{ strokeDashoffset: o(f) }, { strokeDashoffset: o(0) }], { duration: resto, easing: 'linear', fill: 'backwards' });
  else if (tInt) c.style.strokeDashoffset = o(f);
}
function iniciarTimer(seg, total) {
  tEnd = Date.now() + seg * 1000; tTot = Math.max(1, total || seg) * 1000; tUlt = -1; if (tInt) clearInterval(tInt);
  tInt = setInterval(tick, 250); guardarFinDescanso(tEnd);
  pintarDescanso();
  const t = $('.timer'); if (t) animar($('.desc-bs', t), [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: E_OUT });
  tick();
}
// −15 s / +15 s: mueven el final; −15 s no baja de "ya" y +15 s tras "¡Serie 2!" vuelve a contar
function moverDescanso(d) {
  if (!tEnd || (d < 0 && !tInt)) return;
  const ahora = Date.now();
  if (d < 0) tEnd = Math.max(ahora, tEnd + d * 1000);
  else { tEnd = Math.max(tEnd, ahora) + d * 1000; tTot = Math.max(tTot, tEnd - ahora); }
  guardarFinDescanso(tEnd); tUlt = -1;
  if (!tInt) tInt = setInterval(tick, 250);
  pintarDescanso(); tick();
}
function guardarFinDescanso(fin) { avisoDescanso(fin); if (S.activa) { if (fin) { S.activa.descansoFin = fin; S.activa.descansoTot = Math.round(tTot / 1000); } else { delete S.activa.descansoFin; delete S.activa.descansoTot; } guardarLuego(); } }
// Sin sonido a propósito (el usuario no quiere que suene en el gym): el fin del descanso solo se avisa en pantalla.
function tick() {
  if (!tEnd) return;
  const r = Math.max(0, Math.ceil((tEnd - Date.now()) / 1000)), el = $('.timer');
  if (el) {
    const t = $('.t', el); t.textContent = mmss(r);
    if (reducido() && tInt) { const c = $('.t-arco', el); if (c) c.style.strokeDashoffset = (C_DESC * (1 - Math.min(1, Math.max(0, tEnd - Date.now()) / tTot))).toFixed(2) + 'px'; }
    el.classList.toggle('ultimos', r > 0 && r <= 5);
    if (r > 0 && r <= 5 && r !== tUlt) { tUlt = r; animar(t, [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 420, easing: E_OUT }); }
  }
  const ec = $('#ecT'); if (ec) ec.textContent = r > 0 ? `Descanso ${mmss(r)}` : '¡Siguiente serie!';
  if (r <= 0 && tInt) {
    clearInterval(tInt); tInt = null; if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    pintarDescanso();
    // La fila de la serie que toca late una vez
    const s = siguienteSerie();
    if (s && S.activa && tab === 'hoy') $$(`[data-c="${s.i}:${s.j}"]`).forEach(c => { c.classList.remove('toca'); void c.offsetWidth; c.classList.add('toca'); setTimeout(() => c.classList.remove('toca'), 900); });
    const fin = tEnd; setTimeout(() => { if (tEnd === fin && !tInt) pararTimer(); }, 3500);
  }
}
function pararTimer() {
  if (tInt) clearInterval(tInt); tInt = null; tEnd = 0; avisoDescanso(0); if (S.activa && S.activa.descansoFin) guardarFinDescanso(0);
  pintarDescanso();
  if ($('#encurso')) franjaEnCurso();
}

// ================= Calendario =================
let calMes = new Date(); calMes.setDate(1);
const COLOR_COMIDA = { ok: 'var(--acc)', cerca: 'var(--ambar)', lejos: 'var(--mal)', curso: 'var(--ter)' };

function vCal(dir = 0) {
  const y = calMes.getFullYear(), m = calMes.getMonth(), f0 = hoy();
  const ini = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate(), pref = `${y}-${pad(m + 1)}`;
  const delMes = Object.keys(S.dias).filter(f => f.startsWith(pref));
  const fui = delMes.filter(f => S.dias[f].estado === 'fui').length;
  const conComida = Object.keys(S.comidas || {}).filter(f => f.startsWith(pref) && f < f0 && (S.comidas[f] || []).length);
  const cumplidos = conComida.filter(f => estadoDiaComida(f) === 'ok').length, ra = racha();
  // Arriba, el mes en dos widgets con la cifra grande: entrenos (fuego, como en Inicio) y días de comida en objetivo (lima)
  const cifra = (n, extra = '') => `<div class="wn${n ? '' : ' cero'}"><span${n ? ' data-cuenta' : ''}>${n}</span>${extra}</div>`;
  let h = cabecera('Entreno y comida', 'Calendario') + `<div class="wg cal-res">
    <div class="card">${etiquetaWidget('var(--fuego)', 'llama', 'Entrenos')}${cifra(fui)}<div class="ws">${fui ? `este mes` : 'Aún ninguno este mes'}</div>${ra ? `<div class="w-racha">${ic('trofeo', 14)}${ra} ${ra === 1 ? 'semana seguida' : 'semanas seguidas'}</div>` : ''}</div>
    <div class="card">${etiquetaWidget('var(--acc)', 'comida', 'Comida')}${conComida.length ? `${cifra(cumplidos, `<small>/${conComida.length}</small>`)}<div class="ws">días con kcal y proteína</div>` : '<div class="wn cero">—</div><div class="ws">Aún sin días cerrados</div>'}</div></div>
    <div class="card cal-card"><div class="mes"><button class="icono" id="prev" aria-label="Mes anterior">${ic('izq', 18)}</button><div class="t3">${MESES[m]} ${y}</div><button class="icono" id="next" aria-label="Mes siguiente">${ic('der', 18)}</button></div>
    <div class="cal">${'LMXJVSD'.split('').map(d => `<div class="dw">${d}</div>`).join('')}${'<div></div>'.repeat(ini)}`;
  const plan = planFuturo(`${pref}-${pad(nd)}`);
  // Sin texto en la celda: el estado se ve por el disco (entrenado, en fuego), el aro de puntos (toca) y el punto de comida; el nombre, al tocar
  for (let d = 1; d <= nd; d++) {
    const f = `${pref}-${pad(d)}`, x = S.dias[f], ec = f <= f0 ? estadoDiaComida(f) : '', toca = !x && plan[f];
    const lbl = `${d} de ${MESES[m]}${x && x.estado === 'fui' ? `: ${nombreDia(x.rutina)}` : x && x.estado === 'no' ? ': no fuiste' : toca ? `: toca ${nombreDia(toca).toLowerCase()}` : ''}${NOMBRE_ESTADO[ec] ? `, comida ${NOMBRE_ESTADO[ec]}` : ''}`;
    h += `<button class="d ${x ? esc(x.estado) : ''} ${f === f0 ? 'hoy' : ''} ${f > f0 ? 'fut' : ''} ${toca ? 'plan' : ''}" data-f="${f}" aria-label="${esc(lbl)}"><span class="dn">${d}</span><i class="pc"${ec ? ` style="background:${COLOR_COMIDA[ec]}"` : ''}></i></button>`;
  }
  h += `</div><div class="leyenda"><span><i class="fui-l"></i>Entrenado</span><span><i class="pl-l"></i>Toca</span></div>
    <div class="leyenda"><span>Kcal y proteína:</span>${Object.entries(NOMBRE_ESTADO).map(([k, n]) => `<span><i style="background:${COLOR_COMIDA[k]}"></i>${n}</span>`).join('')}</div></div>` + listaSemanas();
  $('#app').innerHTML = h;
  const cambiar = d => { calMes.setMonth(calMes.getMonth() + d); vCal(d); };
  $('#prev').onclick = () => cambiar(-1);
  $('#next').onclick = () => cambiar(1);
  $$('.d[data-f]').forEach(c => c.onclick = () => { c.classList.add('sel'); detalleDia(c.dataset.f); });
  // Deslizar a izquierda o derecha sobre el mes también lo cambia
  const g = $('.cal'); let x0 = null, yy0 = 0;
  g.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; yy0 = e.touches[0].clientY; }, { passive: true });
  g.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - yy0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) cambiar(dx < 0 ? 1 : -1); }, { passive: true });
  // Al cambiar de mes, la rejilla entra 24 px desde el lado del cambio con un fundido (220 ms)
  if (dir && !reducido() && g.animate) {
    g.animate([{ transform: `translateX(${dir * 24}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: E_OUT });
    llenar($('.cal-res'));
  }
}
function detalleDia(f) {
  if (f > hoy()) return detalleFuturo(f);
  const x = S.dias[f], hechos = Object.entries(S.logs).filter(([, l]) => l.some(e => e.fecha === f));
  const l = (S.comidas || {})[f] || [], o = objetivos(), s = sumar(l), ec = estadoDiaComida(f, o);
  const textoComida = !l.length ? 'No apuntaste comida este día.' : ec === 'ok' ? '<b style="color:var(--ok)">Objetivo cumplido.</b>' : ec === 'curso' ? 'Día en curso.'
    : [s.kcal < o.kcal * 0.9 ? `Faltaron <b>${miles(o.kcal - s.kcal)} kcal</b>` : s.kcal > o.kcal * 1.1 ? `Te pasaste <b>${miles(s.kcal - o.kcal)} kcal</b>` : 'Calorías bien', s.p < o.prot * 0.85 ? `faltaron <b>${Math.round(o.prot - s.p)} g de proteína</b>` : 'proteína bien'].join(' · ') + '.';
  // Día ya marcado: solo "Ver entreno" y un enlace pequeño para cambiar la marca. Sin marcar: Fui / No fui.
  const marcar = `<div class="row" style="gap:8px"><button class="btn sp" id="mf">Fui</button><button class="btn sp" id="mn" style="margin:0">No fui</button>${x ? `<button class="icono" id="mb" aria-label="Quitar marca" style="width:50px;height:50px;border-radius:var(--r-m)">${ic('x', 18)}</button>` : ''}</div>`;
  const fb = fbonita(f); hoja(`<div class="eyebrow">${fb[0].toUpperCase() + fb.slice(1)}</div><div class="t2" style="margin:2px 0 16px">Resumen del día</div>
    <div class="dia-et">${etiquetaWidget('var(--fuego)', 'pesa', 'Entreno', `<span class="mut sm">${x && x.estado === 'fui' ? esc(nombreDia(x.rutina)) : x && x.estado === 'no' ? 'No fuiste' : planFuturo(f)[f] ? `Toca ${esc(nombreDia(planFuturo(f)[f]).toLowerCase())}` : 'Sin marcar'}</span>`)}</div>
    ${hechos.length ? `<div class="card" style="padding:2px 14px">${hechos.map(([id, lg]) => `<div class="it" data-info="${esc(id)}" role="button" tabindex="0">${foto(id)}<div class="sp"><div class="t4">${esc(ej(id).nombre)}</div><div class="mut xs">${lg.find(e => e.fecha === f).sets.map(z => `${kg(z.kg)}×${esc(z.reps)}`).join(' · ')}</div></div></div>`).join('')}</div>
      <button class="btn pri" style="margin-top:10px" id="mver">${ic('pesa', 18)}Ver entreno</button>` : ''}
    ${x ? `<div id="mcambia"><button class="enlace" id="mcam" style="margin-top:${hechos.length ? 12 : 0}px">Cambiar marca</button></div>` : marcar}
    <div class="dia-et" style="margin-top:24px">${etiquetaWidget('var(--acc)', 'comida', 'Comida', ec ? `<span class="row xs" style="gap:6px;color:${COLOR_COMIDA[ec]};font-weight:600"><i class="pc-l" style="background:${COLOR_COMIDA[ec]};margin:0"></i>${{ ok: 'En objetivo', cerca: 'Cerca', lejos: 'Lejos', curso: 'En curso' }[ec]}</span>` : '')}</div>
    ${l.length ? `<div class="card">${resumenMacros(s, o, 104, f < hoy())}<div class="sm" style="margin-top:14px;color:var(--sec)">${textoComida}</div></div>
      <div class="card" style="padding:2px 14px;margin-top:10px">${MOMENTOS.map(([k, n]) => { const it = l.filter(c => momentoDe(c) === k); return it.length ? it.map(c => `<div class="it">${c.foto ? `<img src="${esc(c.foto)}" style="width:44px;height:44px;border-radius:12px;object-fit:cover;flex:none">` : `<span class="icono">${ic('comida', 16)}</span>`}<div class="sp"><div class="xs t-ter">${n}${c.h ? ' · ' + esc(c.h) : ''}</div><div class="sm" style="font-weight:600">${esc(c.n)}</div></div><span class="mut xs">${miles(c.kcal)} kcal · ${esc(c.p)} g</span></div>`).join('') : ''; }).join('')}</div>`
      : `<div class="mut sm">${textoComida}</div>`}`, null, sh => {
    const mv = $('#mver', sh); if (mv) mv.onclick = () => abrirSesion(f, 'cal');
    $$('[data-info]', sh).forEach(b => b.onclick = () => ficha(b.dataset.info, () => detalleDia(f)));
    const cablear = () => {
      $('#mf', sh).onclick = () => { S.dias[f] = Object.assign(S.dias[f] || {}, { estado: 'fui' }); guardar(); cerrarHoja(); vCal(); };
      $('#mn', sh).onclick = () => { S.dias[f] = Object.assign(S.dias[f] || {}, { estado: 'no' }); guardar(); cerrarHoja(); vCal(); };
      const b = $('#mb', sh); if (b) b.onclick = () => { delete S.dias[f]; guardar(); cerrarHoja(); vCal(); };
    };
    const cam = $('#mcam', sh);
    if (cam) cam.onclick = () => { const c = $('#mcambia', sh); c.innerHTML = marcar; c.firstChild.style.marginTop = hechos.length ? '10px' : '0'; c.firstChild.classList.add('cascada'); cablear(); };
    else cablear();
    llenar(sh);
  });
}

// Día futuro del calendario: qué entreno toca (o descanso) y sus ejercicios
function detalleFuturo(f) {
  const id = planFuturo(f)[f], d = id && diaRutina(id), fb = fbonita(f);
  hoja(`<div class="eyebrow">${fb[0].toUpperCase() + fb.slice(1)}</div><div class="t2" style="margin:2px 0 4px">${d ? esc(d.nombre) : 'Descanso'}</div>
    <div class="mut sm" style="margin-bottom:16px">${d ? `Te toca este día · ${d.ejercicios.length} ejercicios · ~${minutos(d)} min` : 'No te toca entrenar. Tus días de gym se cambian en Ajustes.'}</div>
    ${d ? `<div class="card" style="padding:2px 14px">${d.ejercicios.map(x => { const sg = sugerencia(x); return `<div class="it" data-info="${esc(x.ej)}" role="button" tabindex="0">${foto(x.ej)}<div class="sp"><div class="t4">${esc(ej(x.ej).nombre)}</div><div class="mut xs">${esc(x.s)} series × ${esc(x.r[0])}-${esc(x.r[1])} reps</div></div>${sg.kg != null && sg.kg !== '' ? `<div class="peso">${kg(sg.kg)}<small>kg</small></div>` : ''}</div>`; }).join('')}</div>
      <p class="mut xs" style="margin-top:10px">Si un día no vas, el resto se recoloca solo: siempre sigues por el siguiente entreno de la rotación.</p>` : ''}`, null, sh => $$('[data-info]', sh).forEach(b => b.onclick = () => ficha(b.dataset.info, () => detalleFuturo(f))));
}

// ================= Progreso =================
const e1rm = s => s.kg * (1 + s.reps / 30);
// Músculos abiertos en Progreso (y 'rec': todos los récords); se quedan así al repintar
const progAbiertos = new Set();
function vPesos() {
  const ids = Object.keys(S.logs).filter(id => S.logs[id].length);
  let h = cabecera('Tus pesos', 'Progreso');
  if (!ids.length) {
    $('#app').innerHTML = h + `<div class="card">${vacio('grafica', 'Aún no hay pesos', 'Termina tu primer entreno y aquí verás el peso de cada máquina, tu volumen y tus récords.', 'Ir al entreno de hoy', 'vacEntreno')}</div>
      <div class="wg" style="margin-top:12px">${widgetFuerza()}<div class="card">${etiquetaWidget('var(--sec)', 'trofeo', 'Récords')}<div class="wn cero">—</div><div class="ws">Saldrán al superar tus marcas</div></div></div>`;
    $('#vacEntreno').onclick = () => { tab = 'hoy'; render(); scrollTo(0, 0); }; return;
  }
  // Arriba el volumen (cifra grande y curva en fuego); luego fuerza y récords en rejilla; después el detalle
  const rec = records(), rec30 = rec.filter(r => r.fecha > fMenos(hoy(), 30)).length;
  h += tarjetaVolumen() + `<div class="wg">${widgetFuerza()}<div class="card">${etiquetaWidget('var(--ambar)', 'trofeo', 'Récords')}<div class="wn${rec30 ? '' : ' cero'}"><span${rec30 ? ' data-cuenta' : ''}>${rec30}</span></div><div class="ws">${rec30 ? 'en los últimos 30 días' : 'Ninguno en 30 días'}</div></div></div>` + tarjetaFuerza();
  if (rec.length) h += `<div class="card lista-w">${etiquetaWidget('var(--ambar)', 'trofeo', 'Tus récords', '<span class="t-ter xs">Máximo a 1 rep</span>')}<div class="lista">${rec.slice(0, progAbiertos.has('rec') ? rec.length : 3).map(r => `<div class="it rec" data-info="${esc(r.id)}">${foto(r.id)}<div class="sp"><div class="t4 rec-n">${esc(ej(r.id).nombre)}</div><div class="mut xs">${fcorta(r.fecha)} · ${ej(r.id).asistida ? 'kg de ayuda' : `a 1 rep ~${kg(Math.round(e1(r.s, r.id) * 2) / 2)}`}</div></div><div class="peso rec-v">${kg(r.s.kg)}<small>× ${esc(r.s.reps)}</small></div></div>`).join('')}</div>${rec.length > 3 ? `<button class="mini" id="recTodos" aria-expanded="${progAbiertos.has('rec')}" style="margin:8px 0">${progAbiertos.has('rec') ? 'Ver menos' : `Ver los ${rec.length}`}</button>` : ''}</div>`;
  const gr = {}; ids.forEach(id => (gr[ej(id).grupo] = gr[ej(id).grupo] || []).push(id));
  Object.keys(gr).forEach(g => {
    h += `<details class="card lista-w pleg" data-pleg="${esc(g)}"${progAbiertos.has(g) ? ' open' : ''}><summary>${etiquetaWidget('var(--txt)', 'pesa', esc(g), `<span class="t-ter xs">${gr[g].length} ${gr[g].length === 1 ? 'máquina' : 'máquinas'}</span>${ic('der', 16)}`)}</summary><div class="lista">` + gr[g].map(id => {
      const l = S.logs[id], as = ej(id).asistida, top = topKg(l[l.length - 1].sets, id), dif = top - topKg(l[0].sets, id); // en las asistidas, bajar es mejorar
      return `<div class="it" data-info="${esc(id)}">${foto(id)}<div class="sp"><div class="t4">${esc(ej(id).nombre)}</div><div class="mut xs">${l.length} ${l.length === 1 ? 'sesión' : 'sesiones'} · últ. ${fcorta(l[l.length - 1].fecha)}</div></div>
        <div><div class="peso">${kg(top)}<small>${as ? 'kg ayuda' : 'kg'}</small></div>${dif ? `<div class="${(dif > 0) !== !!as ? 'sube' : 'baja'}" style="text-align:right">${dif > 0 ? '+' : '−'}${kg(Math.abs(dif))} kg</div>` : ''}</div></div>`;
    }).join('') + '</div></details>';
  });
  $('#app').innerHTML = h;
  $$('[data-info]').forEach(b => b.onclick = () => ficha(b.dataset.info));
  $$('[data-pleg]').forEach(d => d.ontoggle = () => { if (d.open) progAbiertos.add(d.dataset.pleg); else progAbiertos.delete(d.dataset.pleg); });
  const vt = $('#recTodos'); if (vt) vt.onclick = () => { if (progAbiertos.has('rec')) progAbiertos.delete('rec'); else progAbiertos.add('rec'); const y = scrollY; vPesos(); scrollTo(0, y); };
  cablearGraficas($('#app'));
}

// Ficha de ejercicio: foto grande, tu máximo, la curva de tus sesiones y el historial
function ficha(id, atras) {
  const e = ej(id), l = (S.logs[id] || []).filter(x => x.sets && x.sets.length);
  const as = e.asistida, ud = as ? 'kg de ayuda' : 'kg';
  const pts = l.map(x => { const top = topKg(x.sets, id); return { f: x.fecha, v: top, reps: Math.max(...x.sets.filter(s => (+s.kg || 0) === top).map(s => +s.reps || 0)), n: x.sets.length }; });
  const best = l.flatMap(x => x.sets).reduce((a, s) => Math.max(a, e1rm(s)), 0), mx = pts.length ? (as ? Math.min : Math.max)(...pts.map(p => p.v)) : 0, d0 = pts.length ? Math.abs(mx - pts[0].v) * ((mx < pts[0].v) === !!as ? 1 : -1) : 0;
  const falta = 3 - pts.length;
  hoja(`<div class="ficha-top">${atras ? `<button class="ficha-atras" aria-label="Volver">${ic('izq', 16)}Volver</button>` : ''}<div id="fichaVid">${e.video ? `<button class="fotogrande ficha-foto con-video" aria-label="Ver el vídeo de cómo se hace">${e.img ? `<img src="fotos/${esc(e.img)}" alt="">` : ''}<span class="ficha-play">${ic('play', 26)}</span><span class="ficha-play-t">Ver cómo se hace</span></button>`
      : `<div class="fotogrande ficha-foto">${e.img ? `<img src="fotos/${esc(e.img)}" alt="">` : ''}</div>`}</div></div>
    <div class="ficha-cab"><div class="eyebrow">${esc(e.grupo)} · ${esc(e.tipo)}</div><div class="t2">${esc(e.nombre)}</div></div><div class="row" style="margin:0 0 16px;gap:8px;flex-wrap:wrap">${ajusteHTML(id)}</div>
    ${l.length ? `<div class="ficha-kpi"><div class="sp"><div class="n-xl">${kg(mx)}<small> kg</small>${d0 > 0 && pts.length > 1 ? `<span class="delta ok" title="Desde el ${fcorta(pts[0].f)}">${ic(as ? 'baja' : 'sube', 11)}${kg(d0)} kg</span>` : ''}</div><div class="mut sm">${as ? 'Tu menor ayuda' : 'Tu máximo'}${d0 > 0 && pts.length > 1 ? ` · desde el ${fcorta(pts[0].f)}` : ''}</div></div>
      ${as ? '' : `<div class="ficha-sec"><b>~${kg(Math.round(best * 2) / 2)}</b><span>a 1 rep</span></div>`}<div class="ficha-sec"><b>${l.length}</b><span>${l.length === 1 ? 'sesión' : 'sesiones'}</span></div></div>
      ${falta > 0 ? gfVacio('grafica', `Haz ${falta === 1 ? '1 sesión más' : `${falta} sesiones más`} para ver tu curva`, 'Con 3 sesiones ya se dibuja tu progreso.', 132)
        : gf({ pts, unidad: 'kg', alto: 184, margen: e.inc || 2.5, mejor: as ? 'min' : 'max', color: 'var(--fuego)', titulo: e.nombre, tip: p => [`${kg(p.v)} ${ud} × ${p.reps}`, `${fcorta(p.f)} · ${p.n} ${p.n === 1 ? 'serie' : 'series'}`] })}
      <div class="sec" style="margin:20px 0 4px"><span class="t3">Historial</span></div>
      <div class="lista">${l.slice().reverse().map(x => `<div class="it"><span class="mut sm" style="width:52px">${fcorta(x.fecha)}</span><span class="sp sm">${x.sets.map(s => `<b>${kg(s.kg)}</b>×${esc(s.reps)}`).join(' · ')}${x.nota ? `<br><span class="mut">«${esc(x.nota)}»</span>` : ''}</span></div>`).join('')}</div>`
      : `<p class="mut">Todavía no lo has hecho.${e.ori ? ` Peso orientativo para empezar: <b class="lima">${kg(e.ori)} kg</b>${porLado(e, e.ori)}.` : ''}</p>`}`, null, sh => {
    cablearGraficas(sh);
    const fv = $('#fichaVid .con-video', sh); if (fv) fv.onclick = () => { $('#fichaVid', sh).innerHTML = videoHTML(e); };
    const at = $('.ficha-atras', sh); if (at) at.onclick = () => atras();
    $$('[data-ajuste]', sh).forEach(b => b.onclick = () => editarAjuste(id, () => ficha(id, atras)));
  });
}

// ================= Rutina =================
// Plan de entreno (dentro de la pestaña Entreno): días en rotación, se editan con un toque.
function planHTML() {
  return `<div class="sec"><span class="t2">Tu plan</span><span class="mut">Van rotando en este orden</span></div><div class="card ent-lista">${S.rutina.map((d, i) => {
    const prox = i === S.siguiente % S.rutina.length;
    return `<button class="ej-fila" data-edit="${i}">${foto(d.ejercicios[0] && d.ejercicios[0].ej)}<div class="sp"><div class="ej-nom">${esc(d.nombre)}</div><div class="ej-res">${prox ? '<span class="lima">Próximo</span> · ' : ''}${d.ejercicios.length} ejercicios · ~${minutos(d)} min</div></div>${ic('der', 18, 'style="color:var(--ter)"')}</button>`;
  }).join('')}<button class="ej-fila" id="nuevodia"><span class="foto plan-mas">${ic('mas', 20)}</span><div class="sp ej-res">Añadir día</div></button></div>`;
}
function cablearPlan() {
  $$('[data-edit]').forEach(b => b.onclick = () => editarDia(+b.dataset.edit));
  const n = $('#nuevodia'); if (n) n.onclick = () => { const id = 'ABCDEFGHIJ'[S.rutina.length] || String(S.rutina.length + 1); S.rutina.push({ id, nombre: 'Nuevo día', ejercicios: [] }); guardar(); editarDia(S.rutina.length - 1); };
}
// ================= Ajustes =================
// Lista agrupada de iOS: cada fila enseña su valor y abre su hoja (el lima vive dentro de las hojas, no en la pantalla).
const AJ = {
  ia: { t: 'Inteligencia artificial', ic: 'ia', c: 'var(--violeta)' },
  mem: { t: 'Memoria del entrenador', ic: 'idea', c: 'var(--azul)' },
  obj: { t: 'Objetivo', ic: 'diana', c: 'var(--naranja)' },
  dias: { t: 'Días de gym', ic: 'calendario', c: 'var(--ok)' },
  salud: { t: 'Salud del iPhone', ic: 'corazon', c: 'var(--rojo-ios)' },
  copia: { t: 'Copia en Drive', ic: 'nube', c: '#0a84ff' },
  archivo: { t: 'Archivo de copia', ic: 'archivo', c: 'var(--s3)' },
  avisos: { t: 'Aviso de descanso', ic: 'campana', c: 'var(--mal)' },
};
function valorAjuste(k) {
  const n = (S.memoria || []).length, c = confCopia(), x = saludHoy();
  return {
    ia: claveIA() ? 'Activada' : 'Sin activar',
    mem: n ? `${n} ${n === 1 ? 'cosa' : 'cosas'}` : 'Vacía',
    obj: (MODOS[(S.perfil || {}).modo] || {}).nombre || 'Sin elegir',
    dias: diasGym().map(i => 'LMXJVSD'[i]).join(' '),
    salud: !c ? 'Sin activar' : x ? 'Conectada' : 'Sin datos',
    copia: c ? 'Activada' : 'Sin activar',
    archivo: '',
    avisos: estadoAvisos(),
  }[k];
}
// Versión instalada en formato legible: '20261219110130' → '19 dic · 11:01'
const versionLegible = b => { const m = String(b).match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)/); return m ? `${+m[3]} ${MESES[+m[2] - 1].slice(0, 3)} · ${m[4]}:${m[5]}` : String(b); };
function vAjustes() {
  const fila = k => `<button class="aj-fila" data-aj="${k}"><span class="aj-ic" style="--c:${AJ[k].c}">${ic(AJ[k].ic, 17)}</span><span class="aj-r"><span class="aj-t">${AJ[k].t}</span><span class="aj-v">${esc(valorAjuste(k))}</span>${ic('der', 16)}</span></button>`;
  const grupo = (t, filas) => `<div class="grupo-t">${t}</div><div class="grupo">${filas}</div>`;
  let h = cabecera('Mi Gym', 'Ajustes');
  h += grupo('Entrenador', fila('ia') + fila('mem'));
  h += grupo('Tu plan', fila('obj') + fila('dias') + (pushPosible() ? fila('avisos') : ''));
  h += grupo('Tus datos', fila('salud') + fila('copia') + fila('archivo'));
  h += grupo('Zona peligrosa', `<button class="aj-fila peligro" id="reset"><span class="aj-ic" style="--c:var(--mal)">${ic('reinicio', 17)}</span><span class="aj-r"><span class="aj-t">Restaurar plan inicial</span></span></button>`);
  h += `<div class="aj-version">Versión ${versionLegible(BUILD)}</div>`;
  $('#app').innerHTML = h;
  $$('[data-aj]').forEach(b => b.onclick = () => b.dataset.aj === 'mem' ? verMemoria() : hojaAjuste(b.dataset.aj));
  $('#reset').onclick = async () => {
    if (!await confirmar('¿Restaurar el plan inicial?', 'Vuelven los entrenos de serie. Tu historial de pesos se mantiene.', 'Restaurar')) return;
    S.rutina = clone(RUTINA_INICIAL); S.siguiente = 0; guardar(); toast('Plan restaurado');
  };
  refrescarHojaAjuste();
}
// Contenido de cada hoja de Ajustes. Las secciones de otros módulos (IA, Salud, Copia) se reutilizan tal cual, sin su título.
const sinTitulo = html => html.replace(/^\s*<div class="sec">[\s\S]*?<\/div>\s*/, '');
function contenidoAjuste(k) {
  const tit = `<div class="t2 hoja-t" id="hojaT">${AJ[k].t}</div>`;
  if (k === 'ia') return tit + sinTitulo(seccionIA());
  if (k === 'salud') return tit + sinTitulo(seccionSalud());
  if (k === 'copia') return tit + sinTitulo(seccionCopia());
  if (k === 'avisos') return tit + seccionAvisos();
  if (k === 'obj') {
    const o = objetivos(), modo = (S.perfil || {}).modo, desc = { definicion: 'Déficit para quitar grasa sin perder fuerza', recomposicion: 'Comer lo que gastas', volumen: 'Un poco de superávit para crecer' };
    return tit + `<p class="hoja-x">Ajusta las calorías y la proteína de cada día.</p><div class="opc">${Object.entries(MODOS).map(([m, x]) => `<button class="${modo === m ? 'on' : ''}" data-modo="${m}"><span class="sp"><span class="t4" style="display:block">${x.nombre}</span><span class="xs mut">${desc[m] || ''}</span></span>${ic('check', 20)}</button>`).join('')}</div>
      <p class="mut sm" style="margin-top:12px">${miles(o.kcal)} kcal y ${o.prot} g de proteína al día · ${textoGasto(o.gasto || gastoReal())}</p>`;
  }
  if (k === 'dias') return tit + `<p class="hoja-x">Salen en el calendario con lo que te toca. Objetivo: ${objetivoSemana()} por semana.</p>
    <div class="dias-gym">${'LMXJVSD'.split('').map((l, i) => `<button class="${diasGym().includes(i) ? 'on' : ''}" data-dg="${i}" aria-label="${DIAS[(i + 1) % 7]}" aria-pressed="${diasGym().includes(i)}">${l}</button>`).join('')}</div>`;
  if (k === 'archivo') return tit + `<p class="hoja-x">Además de Drive, puedes guardar o cargar una copia como archivo.</p>
    <div class="row" style="gap:8px"><button class="btn sp" id="exp">${ic('archivo', 18)}Exportar</button><button class="btn sp" id="imp" style="margin:0">Importar</button></div><input type="file" id="fimp" accept="application/json,.json" hidden>`;
  return tit;
}
function cablearAjuste(k, sh) {
  if (k === 'ia') cablearIA();
  if (k === 'salud') cablearSalud();
  if (k === 'copia') cablearCopia();
  if (k === 'avisos') cablearAvisos();
  if (k === 'obj') $$('[data-modo]', sh).forEach(b => b.onclick = () => {
    if ((S.perfil || {}).modo === b.dataset.modo) return;
    S.perfil = Object.assign(S.perfil || {}, { modo: b.dataset.modo, kcalManual: 0 }); guardar(); vAjustes(); toast('Objetivo: ' + MODOS[b.dataset.modo].nombre);
  });
  if (k === 'dias') $$('[data-dg]', sh).forEach(b => b.onclick = () => {
    const i = +b.dataset.dg, l = diasGym(), nl = l.includes(i) ? l.filter(x => x !== i) : l.concat(i);
    if (!nl.length) { toast('Deja al menos un día'); return; }
    S.perfil = Object.assign(S.perfil || {}, { diasGym: nl.sort((a, b) => a - b), objetivoSemanal: nl.length }); guardar(); vAjustes();
  });
  if (k === 'archivo') { $('#exp', sh).onclick = exportar; $('#imp', sh).onclick = () => $('#fimp', sh).click(); $('#fimp', sh).onchange = importar; }
}
function hojaAjuste(k) {
  hoja(`<div class="aj-cont">${contenidoAjuste(k)}</div>`, null, sh => { sh.dataset.ajuste = k; cablearAjuste(k, sh); });
}
// Si algo repinta Ajustes (guardar la clave, activar la copia, leer Salud…), la hoja abierta se pone al día en sitio
function refrescarHojaAjuste() {
  const bg = hojaAbierta(), sh = bg && $('.sheet[data-ajuste]', bg); if (!sh) return;
  const k = sh.dataset.ajuste, c = $('.aj-cont', sh), foco = document.activeElement && document.activeElement.id;
  c.innerHTML = contenidoAjuste(k); cablearAjuste(k, sh);
  if (foco && $('#' + foco, sh) && /^(INPUT|TEXTAREA)$/.test($('#' + foco, sh).tagName)) $('#' + foco, sh).focus({ preventScroll: true });
}

function editarDia(i) {
  const d = S.rutina[i];
  const campo = (k, t, attr, v) => `<label>${t}<input type="number" inputmode="numeric" class="num" ${attr}="${k}" value="${esc(v)}" aria-label="${t} de ${esc(ej(d.ejercicios[k].ej).nombre)}"></label>`;
  const pintar = () => { const antes = $('.sheet-bg:not(.sale) .sheet:has(.ed-ej)'), y = antes ? antes.scrollTop : 0; hoja(`<div class="eyebrow">Editar entreno</div><input class="campo" id="dn" value="${esc(d.nombre)}" aria-label="Nombre del entreno" style="margin:8px 0 14px;font-weight:700;font-size:17px">
    <div class="ejs">${d.ejercicios.map((x, k) => { const n = esc(ej(x.ej).nombre); return `<div class="ejr ed-ej"><button class="ed-ver" data-info="${esc(x.ej)}" aria-label="Ver ${n} y su vídeo">${foto(x.ej)}${ej(x.ej).video ? `<span class="ed-play">${ic('play', 10)}</span>` : ''}</button><div class="sp" data-info="${esc(x.ej)}"><div class="t4">${n}</div></div>
      <button class="icono" data-up="${k}" aria-label="Subir ${n}" ${k ? '' : 'disabled'}>${ic('sube', 18)}</button><button class="icono" data-rm="${k}" aria-label="Quitar ${n}" style="color:var(--mal)">${ic('basura', 18)}</button>
      <div class="ed-nums">${campo(k, 'Series', 'data-s', x.s)}${campo(k, 'Reps mín', 'data-r0', x.r[0])}${campo(k, 'Reps máx', 'data-r1', x.r[1])}${campo(k, 'Descanso s', 'data-d', x.d)}</div></div>`; }).join('')}</div>
    <button class="btn pri" id="addej" style="margin-top:12px">Añadir ejercicio</button>
    <div class="row" style="margin-top:10px"><button class="btn sp" id="sig">Que sea el próximo</button><button class="btn sp" id="deldia" style="margin:0;color:var(--mal)">Borrar día</button></div>`, () => render(), sh => {
    $('#dn', sh).oninput = e => { d.nombre = e.target.value; guardarLuego(); };
    const num = (sel, fn) => $$(sel, sh).forEach(n => n.oninput = () => { fn(d.ejercicios[n.getAttribute(sel.slice(1, -1))], +n.value); guardarLuego(); });
    num('[data-s]', (x, v) => x.s = Math.max(1, v || 1)); num('[data-r0]', (x, v) => x.r[0] = v || 1); num('[data-r1]', (x, v) => x.r[1] = v || 1); num('[data-d]', (x, v) => x.d = v || 60);
    $$('[data-info]', sh).forEach(b => b.onclick = () => ficha(b.dataset.info, () => editarDia(i)));
    $$('[data-rm]', sh).forEach(b => b.onclick = async () => { const k = +b.dataset.rm; if (!await confirmar('¿Quitar este ejercicio?', `${ej(d.ejercicios[k].ej).nombre} sale de «${d.nombre}». Tu historial de pesos se mantiene.`, 'Quitar')) return; d.ejercicios.splice(k, 1); guardar(); pintar(); });
    $$('[data-up]', sh).forEach(b => b.onclick = () => { const k = +b.dataset.up; if (k > 0) { [d.ejercicios[k - 1], d.ejercicios[k]] = [d.ejercicios[k], d.ejercicios[k - 1]]; d.ordenFijo = true; guardar(); pintar(); } });
    $('#addej', sh).onclick = () => elegirEjercicio(id => { d.ejercicios.push({ ej: id, s: 3, r: [6, 8], d: 90 }); guardar(); pintar(); });
    $('#sig', sh).onclick = () => { S.siguiente = i; guardar(); cerrarHoja(); toast('Será el próximo entreno'); };
    $('#deldia', sh).onclick = async () => { if (S.rutina.length > 1 && await confirmar('¿Borrar este día?', 'Se quita del plan. Tu historial de pesos se mantiene.')) { S.rutina.splice(i, 1); S.siguiente = 0; guardar(); cerrarHoja(); } };
  });
    $('.sheet-bg:not(.sale) .sheet').scrollTop = y;
  };
  pintar();
}

function elegirEjercicio(cb, grupoIni) {
  const gs = [...new Set(catalogo().map(e => e.grupo))];
  let g = gs.includes(grupoIni) ? grupoIni : gs[0];
  const volver = alCerrar; alCerrar = null;
  const pintar = () => hoja(`<div class="t2" style="margin-bottom:12px">Elige máquina</div>
    <div class="tabs">${gs.map(x => `<button class="${x === g ? 'on' : ''}" data-g="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div class="grid-ej">${catalogo().filter(e => e.grupo === g).map(e => `<button class="gi" data-pick="${esc(e.id)}">${foto(e.id)}<div class="t">${esc(e.nombre)}</div><div class="xs mut" style="margin:0 4px 4px">${esc(e.tipo)}</div></button>`).join('')}</div>
    <div class="sec" style="margin-top:22px"><span class="t2">¿No está tu máquina?</span></div>
    <div class="row"><input class="campo sp" id="pn" placeholder="Nombre de la máquina"><button class="mini l" id="padd" style="height:50px">Crear</button></div>`, volver, sh => {
    $$('[data-g]', sh).forEach(b => b.onclick = () => { g = b.dataset.g; pintar(); });
    $$('[data-pick]', sh).forEach(b => b.onclick = () => { alCerrar = null; cerrarHoja(); cb(b.dataset.pick); });
    $('#padd', sh).onclick = () => { const n = $('#pn', sh).value.trim(); if (!n) return; const id = 'p_' + Date.now(); S.propios.push({ id, nombre: n, grupo: g, tipo: 'Máquina', inc: 2.5 }); guardar(); alCerrar = null; cerrarHoja(); cb(id); };
  });
  pintar();
}

// ================= Hoja inferior =================
// Entra desde abajo (CSS, 320 ms) y sale al revés (220 ms). Se cierra con el asa, deslizando hacia abajo o tocando fuera.
// Si ya había una abierta, la nueva la sustituye sin volver a animar (cambio de contenido en sitio).
let alCerrar = null, focoAntes = null;
const hojaAbierta = () => $('.sheet-bg:not(.sale)');
const fondoInerte = v => $$('#app, #nav, #fab, #encurso, #btit').forEach(x => { x.inert = v; });
function hoja(html, onClose, wire) {
  const habia = !!hojaAbierta();
  if (!habia) focoAntes = document.activeElement;
  $$('.sheet-bg').forEach(x => x.remove());
  alCerrar = onClose || null;
  const bg = document.createElement('div'); bg.className = 'sheet-bg' + (habia ? ' cambia' : '');
  bg.innerHTML = `<div class="velo"></div><div class="sheet" role="dialog" aria-modal="true"><button class="asa" aria-label="Cerrar"><span class="bar"></span></button>${html}</div>`;
  const velo = $('.velo', bg), sh = $('.sheet', bg);
  velo.onclick = () => cerrarHoja();
  // La pantalla de detrás se aleja desde el centro de lo que se ve
  const app = $('#app'); if (app && !habia) app.style.transformOrigin = `50% ${Math.round(scrollY + innerHeight / 2)}px`;
  document.body.classList.add('con-hoja');
  document.body.appendChild(bg);
  // Con nombre y foco para el lector de pantalla y el teclado; lo de detrás no se puede tocar. El foco va antes de wire(),
  // que puede llevárselo a un campo (así el teclado del iPhone sigue saliendo).
  const tit = $('.t2', sh) || $('.eyebrow', sh);
  if (tit) { tit.id = tit.id || 'hojaT'; sh.setAttribute('aria-labelledby', tit.id); } else sh.setAttribute('aria-label', 'Opciones');
  fondoInerte(true); sh.tabIndex = -1; sh.focus({ preventScroll: true });
  // Cualquier botón con data-cerrar dentro del contenido también cierra (p. ej. un "Listo")
  $$('[data-cerrar]', bg).forEach(b => b.onclick = () => cerrarHoja());
  $('.asa', bg).onclick = () => cerrarHoja();
  // Deslizar para cerrar, como en iPhone: el velo se aclara al bajar, hacia arriba hay resistencia,
  // y se cierra si bajas más de 110 px o la sueltas rápido (> 0,5 px/ms).
  let y0 = null, dy = 0, yA = 0, tA = 0, vel = 0;
  sh.addEventListener('touchstart', e => {
    if (sh.scrollTop <= 0 || e.target.closest('.asa')) { y0 = yA = e.touches[0].clientY; tA = performance.now(); dy = 0; vel = 0; } else y0 = null;
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (y0 == null) return;
    const y = e.touches[0].clientY, t = performance.now();
    dy = y - y0; vel = (y - yA) / Math.max(1, t - tA); yA = y; tA = t;
    const sinScroll = sh.scrollHeight <= sh.clientHeight + 1;
    if (sh.scrollTop > 0 || (dy < 0 && !sinScroll)) return;
    const d = dy > 0 ? dy : dy / 3;
    sh.style.transition = 'none'; sh.style.transform = `translateY(${d}px)`;
    velo.style.transition = 'none'; velo.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / 400));
  }, { passive: true });
  sh.addEventListener('touchend', () => {
    if (y0 == null) return; y0 = null;
    if (dy > 110 || (dy > 12 && vel > 0.5)) { cerrarHoja(); return; }
    sh.style.transition = `transform ${reducido() ? 0 : 320}ms ${E_SPRING}`; sh.style.transform = '';
    velo.style.transition = 'opacity 200ms'; velo.style.opacity = '';
  });
  // Teclado del iPhone: la hoja se queda en la parte visible (encima del teclado) y el campo activo se centra
  const vv = window.visualViewport;
  if (vv) {
    const ajustar = () => { if (!bg.isConnected || bg.classList.contains('sale')) { vv.removeEventListener('resize', ajustar); vv.removeEventListener('scroll', ajustar); return; } bg.style.top = vv.offsetTop + 'px'; bg.style.height = vv.height + 'px'; bg.style.bottom = 'auto'; sh.style.maxHeight = Math.round(vv.height * 0.92) + 'px'; const a = document.activeElement; if (a && sh.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) a.scrollIntoView({ block: 'center' }); };
    vv.addEventListener('resize', ajustar); vv.addEventListener('scroll', ajustar);
  }
  sh.addEventListener('focusin', e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) setTimeout(() => e.target.isConnected && e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300); });
  if (wire) wire(sh);
}
// Cierre animado: la hoja baja desde donde esté (también a mitad de arrastre) y el velo se desvanece; luego se quita.
// Mientras sale lleva .sale e inert: para la app ya no hay hoja abierta (ocupado(), el FAB, abrir otra).
function cerrarHoja() {
  const bg = hojaAbierta();
  if (bg) {
    bg.classList.add('sale'); bg.inert = true;
    document.body.classList.remove('con-hoja');
    fondoInerte(false);
    // el foco vuelve a quien la abrió, salvo que fuera un campo (abriría el teclado)
    if (focoAntes && focoAntes.isConnected && !/^(INPUT|TEXTAREA|SELECT)$/.test(focoAntes.tagName)) focoAntes.focus({ preventScroll: true });
    focoAntes = null;
    $$('.cal .d.sel').forEach(d => d.classList.remove('sel'));
    const sh = $('.sheet', bg), velo = $('.velo', bg), quitar = () => bg.remove();
    if (reducido() || !sh.animate) quitar();
    else {
      const desde = getComputedStyle(sh).transform, op = getComputedStyle(velo).opacity;
      sh.animate([{ transform: desde === 'none' ? 'translateY(0)' : desde }, { transform: 'translateY(100%)' }], { duration: 220, easing: E_IN, fill: 'forwards' });
      velo.animate([{ opacity: op }, { opacity: 0 }], { duration: 180, easing: E_IN, fill: 'forwards' });
      setTimeout(quitar, 230);
    }
  }
  const f = alCerrar; alCerrar = null; if (f) f();
}
addEventListener('keydown', e => { if (e.key === 'Escape' && hojaAbierta() && !$('.dlg-bg')) cerrarHoja(); });

// ================= Copias =================
async function avisarRoto() {
  const c = confCopia();
  if (!await dialogo({ titulo: 'No he podido leer tus datos', texto: `No se han borrado. ${c ? '¿Traigo tu copia de Drive?' : 'Si tienes una copia en archivo, puedes importarla.'}`, si: c ? 'Restaurar copia' : 'Importar copia', no: 'Ahora no' })) return;
  if (c) restaurarCopia(); else { tab = 'ajustes'; render(); hojaAjuste('archivo'); }
}
async function exportar() {
  const nombre = `migym-${hoy()}.json`, file = new File([JSON.stringify(S)], nombre, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Copia Mi Gym' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = nombre; a.click();
}
// Cambia todos los datos por los de una copia (importada o de Drive)
function cargarDatos(d) { pararTimer(); const g = S.gasto; S = migrar(d); S.gasto = mayorGasto(g, S.gasto); guardar(); }
function importar(e) {
  const f = e.target.files[0]; if (!f) return;
  e.target.value = ''; // así se puede volver a elegir el mismo archivo
  f.text().then(t => { const d = JSON.parse(t); if (!d.rutina || !d.logs) throw 0; return d; })
    .then(async d => { if (await confirmar('¿Cargar esta copia?', 'Sustituye los datos de este móvil por los de la copia.', 'Cargar')) { cargarDatos(d); cerrarHoja(); render(); reanudarDescanso(); toast('Copia importada'); } },
      () => toast('Ese archivo no es una copia válida'));
}

// ================= Pantalla encendida =================
// Con un entreno en curso y la app a la vista la pantalla no se apaga (iPhone con iOS 18.4+; si no se puede, en silencio).
let bloqueo = null, pidiendoBloqueo = false;
async function pantallaEncendida() {
  try {
    if (!S.activa || document.visibilityState !== 'visible') { const b = bloqueo; bloqueo = null; if (b) await b.release(); return; }
    if ((bloqueo && !bloqueo.released) || pidiendoBloqueo || !navigator.wakeLock) return;
    pidiendoBloqueo = true;
    try { bloqueo = await navigator.wakeLock.request('screen'); } finally { pidiendoBloqueo = false; }
    if (!S.activa) pantallaEncendida(); // ha terminado mientras se pedía
  } catch (e) {}
}
document.addEventListener('visibilitychange', pantallaEncendida);
document.addEventListener('click', pantallaEncendida); // por si el iPhone lo negó al abrir: se reintenta al tocar

// ================= Actualización automática =================
// En el móvil la app se reanuda sin recargar: al abrirla o volver a ella mira si hay versión nueva y se recarga.
// Nunca a mitad de algo (hoja o chat abiertos, escribiendo): espera a que lo cierre.
let tReintento = null;
// Con entreno en curso también se actualiza (el entreno y el descanso se guardan y vuelven tal cual), pero nunca con algo abierto
const ocupado = () => !!(enviando || hojaAbierta() || $('.dlg-bg') || $('#chatp') || $('#fin-ent') || (tab === 'sesion' && vista && vista.editando) || (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)));
async function comprobarVersion() {
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.text()).trim();
    if (!v || v === BUILD) return;
    const luego = ms => { clearTimeout(tReintento); tReintento = setTimeout(comprobarVersion, ms); };
    if (ocupado()) return luego(30000); // en cuanto cierre lo que tenga abierto
    const k = 'migym.recarga.' + v, n = +(sessionStorage.getItem(k) || 0);
    if (n >= 2) return; // evita bucles si GitHub aún sirve la versión vieja
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update().catch(() => {});
      // Los estáticos salen de la caché de su versión: solo se recarga con el SW nuevo ya activo (con su caché completa)
      const w = reg.installing || reg.waiting;
      if (w) await new Promise(ok => { const t = setTimeout(ok, 15000); w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') { clearTimeout(t); ok(); } }); });
      if (!(await caches.match('version.js', { cacheName: 'migym-' + v }).catch(() => null)) || reg.installing || reg.waiting) return luego(30000);
      if (ocupado()) return luego(30000); // ha podido abrir algo mientras se descargaba
    }
    sessionStorage.setItem(k, n + 1);
    location.reload();
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; comprobarVersion(); if (!hojaAbierta() && !$('#chatp')) entrenoOlvidado(); });
setInterval(comprobarVersion, 5 * 60 * 1000);

guardar(); // aquí, con todo ya definido: si no cabe tiene que poder soltar miniaturas y avisar
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
pendienteSueno(); // una sola vez (extras.js)
hombroCompleto(); pajaroMaquina(); extensoraEsPajaro(); corregirPlatos2112(); sinFacepull2112(); // una sola vez (extras.js)
// Con un entreno reciente (empezado o con una serie hace menos de 4 h) la app se abre donde estaba: en Entreno
if (S.activa && Date.now() - Math.max(S.activa.inicio || 0, ...S.activa.items.flatMap(it => it.sets.map(s => s.t || 0))) < 4 * 3600e3) tab = 'hoy';
render();
// Descanso que iba en marcha antes de recargar: sigue donde estaba
function reanudarDescanso() { if (S.activa && S.activa.descansoFin) { if (S.activa.descansoFin > Date.now()) iniciarTimer((S.activa.descansoFin - Date.now()) / 1000, S.activa.descansoTot); else { delete S.activa.descansoFin; delete S.activa.descansoTot; guardar(); } } }
reanudarDescanso();
entrenoOlvidado();
if (roto != null) avisarRoto();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
comprobarVersion();
