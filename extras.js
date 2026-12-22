'use strict';
// ================= Mejoras de la revisión =================
// Récords personales · calentamiento · objetivo semanal · peso corporal · "voy justo de tiempo" · fotos de progreso

// ---------- Récords personales (por 1RM estimado) ----------
// En las asistidas el número es la ayuda (menos es mejor): para comparar marcas cuenta lo que mueves tú, peso − ayuda.
// Sin id (p. ej. dentro de un .map) se toma como máquina normal.
const carga = (s, id) => typeof id === 'string' && ej(id).asistida ? (s.kg === '' || s.kg == null ? 0 : Math.max(1, pesoActual() - s.kg)) : +s.kg || 0;
const e1 = (s, id) => carga(s, id) * (1 + (+s.reps || 0) / 30);
// La serie más dura: el mayor peso o, en las asistidas, la menor ayuda
const topKg = (sets, id) => (ej(id).asistida ? Math.min : Math.max)(...sets.map(s => +s.kg || 0));
const kgMovidos = (sets, id) => sets.reduce((t, s) => t + carga(s, id) * (+s.reps || 0), 0);
function mejorMarca(id, antesDe) {
  return (S.logs[id] || []).filter(x => !antesDe || x.fecha < antesDe).flatMap(x => x.sets).reduce((a, s) => Math.max(a, e1(s, id)), 0);
}
// ¿La serie j del item supera todo lo anterior (historial + series ya hechas hoy)?
function esRecord(it, j, fecha) {
  const s = it.sets[j]; if (!s || !s.hecho || !carga(s, it.ej)) return false;
  const prev = Math.max(mejorMarca(it.ej, fecha), ...it.sets.filter((x, k) => x.hecho && k !== j && k < j).map(x => e1(x, it.ej)), 0);
  return prev > 0 && e1(s, it.ej) > prev + 0.01;
}
function records() {
  return Object.entries(S.logs).map(([id, l]) => {
    let best = null;
    l.forEach(x => x.sets.forEach(s => { if (!best || e1(s, id) > e1(best.s, id)) best = { s, fecha: x.fecha }; }));
    return best && { id, ...best };
  }).filter(Boolean).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ---------- Objetivo semanal ----------
// Días de gym de la semana (0 = lunes ... 6 = domingo). Si no los ha elegido, salen del objetivo semanal.
const PATRON_DIAS = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
function diasGym() {
  const p = S.perfil || {};
  if (Array.isArray(p.diasGym) && p.diasGym.length) return p.diasGym.slice().sort((a, b) => a - b);
  return PATRON_DIAS[Math.min(7, Math.max(1, p.objetivoSemanal || 4))];
}
const objetivoSemana = () => diasGym().length;
const diaSem = f => (fdate(f).getDay() + 6) % 7;
// Qué entreno toca cada día desde hoy hasta "hasta": sigue la rotación del plan y reparte los entrenos
// que faltan de cada semana en tus días de gym. Nunca pone entreno en un día que no es de gym salvo que lo pida (S.planDia).
function planFuturo(hasta) {
  const plan = {}, n = S.rutina.length, f0 = hoy(), dias = diasGym(); if (!n) return plan;
  let idx = S.siguiente % n;
  if (S.activa && S.activa.fecha === f0) { plan[f0] = S.activa.rutina; idx = (S.activa.idx + 1) % n; }
  let lun = lunes(f0), vueltas = 0;
  while (lun <= hasta && vueltas++ < 60) {
    const hechos = entrenosSemana(lun) + (plan[f0] && lunes(f0) === lun && !(S.dias[f0] && S.dias[f0].estado === 'fui') ? 1 : 0);
    let faltan = dias.length - hechos;
    const libres = Array.from({ length: 7 }, (_, i) => { const d = fdate(lun); d.setDate(d.getDate() + i); return fstr(d); })
      .filter(f => f >= f0 && !S.dias[f] && !plan[f] && (S.planDia || {})[f] !== 'descanso');
    const extra = libres.filter(f => (S.planDia || {})[f] === 'entreno'); // días sueltos que pidió entrenar
    const elegidos = extra.concat(libres.filter(f => dias.includes(diaSem(f)) && !extra.includes(f)));
    elegidos.slice(0, Math.max(extra.length, faltan)).sort().forEach(f => { plan[f] = S.rutina[idx].id; idx = (idx + 1) % n; });
    const d = fdate(lun); d.setDate(d.getDate() + 7); lun = fstr(d);
  }
  return plan;
}
const tocaHoy = dia => { const f0 = hoy(); return !(dia && dia.estado === 'no') && !!planFuturo(f0)[f0]; };
function etiquetaHoy(dia) { // texto de la tarjeta de entreno de Inicio / Entreno
  if (tocaHoy(dia)) return 'Hoy toca';
  const f0 = hoy(), prox = Object.keys(planFuturo(fstr(new Date(Date.now() + 14 * 864e5)))).filter(f => f > f0).sort()[0];
  const pre = dia && dia.estado === 'no' ? 'Hoy no vas' : 'Descanso', dif = prox ? Math.round((fdate(prox) - fdate(f0)) / 864e5) : 0;
  return prox ? `${pre} · ${dif === 1 ? 'mañana' : 'el ' + DIAS[fdate(prox).getDay()]}` : pre;
}
const entrenosSemana = lun => Object.keys(S.dias).filter(f => S.dias[f].estado === 'fui' && lunes(f) === lun).length;
// Racha = semanas seguidas cumpliendo el objetivo (la actual cuenta si ya está cumplida)
function rachaObjetivo() {
  const obj = objetivoSemana(); let n = 0; const d = fdate(lunes(hoy()));
  if (entrenosSemana(fstr(d)) < obj) d.setDate(d.getDate() - 7);
  while (entrenosSemana(fstr(d)) >= obj) { n++; d.setDate(d.getDate() - 7); }
  return n;
}

// ---------- Peso corporal entre pruebas ----------
function pesosTodos() {
  const l = (S.pesos || []).map(x => ({ f: x.f, kg: x.kg }));
  (S.cuerpo || []).forEach(x => { if (x.peso && !l.some(y => y.f === x.fecha)) l.push({ f: x.fecha, kg: x.peso }); });
  return l.sort((a, b) => a.f.localeCompare(b.f));
}
// Campo de peso con el último puesto y − / + de 0,1 (manteniendo, más rápido): la hoja y la tarjeta de Inicio.
function filaPeso(id) {
  const ult = pesosTodos().slice(-1)[0];
  const paso = (d, nombre) => ult ? `<button class="pw-paso" data-paso-kg="${d}" aria-label="${nombre} 0,1 kilos">${ic(d < 0 ? 'menos' : 'mas', 24)}</button>` : '';
  return `<div class="pw-fila">${paso(-0.1, 'Quitar')}<label class="pw-campo"><input class="campo" id="${id}" type="text" inputmode="decimal" autocomplete="off" value="${ult ? kg(ult.kg) : ''}" placeholder="82" aria-label="Peso en kilos"><span>kg</span></label>${paso(0.1, 'Sumar')}</div>`;
}
// Solo el botón "ok" apunta el peso; "luego" se llama ya guardado
function cablearPeso(raiz, id, ok, luego) {
  const i = $('#' + id, raiz), ult = pesosTodos().slice(-1)[0], valor = () => +String(i.value).replace(',', '.');
  const pintar = () => { const v = valor(); ok.textContent = v > 30 && v < 250 ? `Guardar ${kg(v)} kg` : 'Guardar'; };
  i.oninput = pintar; pintar();
  $$('[data-paso-kg]', raiz).forEach(b => {
    let t = null, seguidos = 0;
    const mover = () => { i.value = kg(Math.min(249.9, Math.max(30.1, Math.round(((valor() || ult.kg) + +b.dataset.pasoKg) * 10) / 10))); pintar(); };
    const repetir = () => { if (!b.isConnected) return; mover(); t = setTimeout(repetir, ++seguidos > 8 ? 45 : 120); };
    b.onpointerdown = () => { seguidos = 0; clearTimeout(t); t = setTimeout(repetir, 400); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(t);
    b.oncontextmenu = e => e.preventDefault();
    b.onclick = () => { if (!seguidos) mover(); seguidos = 0; };
  });
  ok.onclick = () => { const v = valor(); if (!(v > 30 && v < 250)) { toast('Pon un peso válido'); return; }
    S.pesos = (S.pesos || []).filter(x => x.f !== hoy()).concat({ f: hoy(), kg: v }).slice(-400); guardar(); luego(v); };
}
function apuntarPeso(luego) {
  const ult = pesosTodos().slice(-1)[0], hace = ult && diasEntre(ult.f, hoy());
  hoja(`<div class="t2" style="margin-bottom:4px">Peso de hoy</div><p class="mut sm" style="margin-bottom:14px">Mejor por la mañana, en ayunas y después del baño. Con 2 o 3 veces por semana basta.</p>
    ${filaPeso('pw')}
    ${ult ? `<p class="mut xs pw-ult">Último: ${kg(ult.kg)} kg, ${hace <= 0 ? 'hoy' : hace === 1 ? 'ayer' : `hace ${hace} días`}</p>` : ''}
    <button class="btn pri" id="pwok" style="margin-top:14px">Guardar</button>`, luego, sh => {
    if (!ult) setTimeout(() => $('#pw', sh).focus(), 250); // sin peso anterior hay que escribirlo
    cablearPeso(sh, 'pw', $('#pwok', sh), v => { cerrarHoja(); toast(`Peso apuntado: ${kg(v)} kg`); });
  });
}

// ---------- Voy justo de tiempo ----------
// Recorta un entreno a X minutos: primero quita series a los accesorios, luego quita accesorios del final; lo pesado se queda.
function minutosItems(items, conCalentar) {
  return Math.round(items.reduce((a, x) => a + (x.sets ? x.sets.filter(s => !s.hecho).length : x.s) * 45 + Math.max(0, (x.sets ? x.sets.filter(s => !s.hecho).length : x.s) - 1) * x.d, 0) / 60 + items.length * 2 + (conCalentar ? 10 : 0));
}
function recortar(items, objetivo, conCalentar) {
  const tocable = x => !(x.sets && x.sets.some(s => s.hecho)), nS = x => x.sets ? x.sets.length : x.s;
  const quitarSerie = x => { if (x.sets) x.sets.pop(); else x.s--; };
  for (let g = 0; g < 60 && minutosItems(items, conCalentar) > objetivo; g++) {
    const acc = items.filter(x => tocable(x) && x.d < 120);
    const conSeries = acc.filter(x => nS(x) > 2);
    if (conSeries.length) { quitarSerie(conSeries[conSeries.length - 1]); continue; }
    if (acc.length) { items.splice(items.lastIndexOf(acc[acc.length - 1]), 1); continue; }
    const base = items.filter(x => tocable(x) && nS(x) > 2);
    if (base.length) { quitarSerie(base[base.length - 1]); continue; }
    break;
  }
  return items;
}
function justoDeTiempo() {
  const enCurso = !!S.activa;
  const base = enCurso ? S.activa.items : proximo().ejercicios;
  const pintar = obj => {
    const prop = recortar(clone(base), obj, !enCurso);
    hoja(`<div class="t2" style="margin-bottom:4px">Voy justo de tiempo</div><p class="mut sm" style="margin-bottom:12px">${enCurso ? '¿Cuánto tiempo te queda?' : '¿Cuánto tiempo tienes hoy?'} Quito primero series de los accesorios; lo pesado se queda.</p>
      <div class="tabs">${[30, 40, 45, 50].map(m => `<button class="${m === obj ? 'on' : ''}" data-min="${m}">${m} min</button>`).join('')}</div>
      <div class="card" style="padding:4px 14px">${prop.map(x => `<div class="it"><span class="sp sm">${esc(ej(x.ej).nombre)}</span><span class="mut xs">${esc(x.sets ? x.sets.length : x.s)} series</span></div>`).join('')}</div>
      <div class="mut xs" style="margin-top:8px">Unos ${minutosItems(prop, !enCurso)} min${enCurso ? ' para lo que te queda' : ' con calentamiento'} · solo para hoy, tu plan no cambia.</div>
      <button class="btn pri" id="jtok" style="margin-top:14px">${enCurso ? 'Aplicar al entreno' : 'Empezar así'}</button>`, null, sh => {
      $$('[data-min]', sh).forEach(b => b.onclick = () => pintar(+b.dataset.min));
      $('#jtok', sh).onclick = () => {
        cerrarHoja();
        if (enCurso) { S.activa.items = prop; guardar(); render(); toast('Entreno recortado'); }
        else { empezar(S.siguiente % S.rutina.length); const keep = new Map(prop.map(x => [x.ej, x.s])); S.activa.items = S.activa.items.filter(it => keep.has(it.ej)); S.activa.items.forEach(it => { it.sets = it.sets.slice(0, keep.get(it.ej)); }); guardar(); tab = 'hoy'; render(); toast('Entreno de hoy recortado'); }
      };
    });
  };
  pintar(40);
}

// ---------- Fotos de progreso (en IndexedDB: no ocupan el almacenamiento de los datos) ----------
const idb = (() => {
  let p; const db = () => p || (p = new Promise((ok, ko) => { const r = indexedDB.open('migym', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
  const op = (modo, fn) => db().then(d => new Promise((ok, ko) => { const t = d.transaction('fotos', modo), s = t.objectStore('fotos'), r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }));
  return { put: (k, v) => op('readwrite', s => s.put(v, k)), get: k => op('readonly', s => s.get(k)), del: k => op('readwrite', s => s.delete(k)) };
})();
const TIPOS_FOTO = [['frente', 'Frente'], ['perfil', 'Perfil'], ['espalda', 'Espalda']];
async function fotoGrande(file) {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
  const e = Math.min(1, 1100 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
  cv.width = Math.round(img.width * e); cv.height = Math.round(img.height * e); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.82);
}
function fechasFotos() { return [...new Set((S.fotosProgreso || []).map(x => x.f))].sort().reverse(); }
function seccionFotos() {
  const fs = fechasFotos();
  return `<div class="card fp-w" id="fpLista">${etiquetaWidget('var(--txt)', 'camara', 'Fotos de progreso', `<button class="mini${fs.length ? '' : ' toca'}" id="fpAdd">${ic('camara', 14)}Añadir</button>`)}
    ${fs.length ? `<div class="fp-lista">${fs.slice(0, 6).map(f => { const n = (S.fotosProgreso || []).filter(y => y.f === f).length;
        return `<button class="fp-dia" data-fpver="${esc(f)}" aria-label="Ver las fotos del ${fcorta(f)}"><span class="fp-ic">${ic('camara', 16)}</span><span class="sp"><b>${fcorta(f)}</b><small>${n} ${n === 1 ? 'foto' : 'fotos'} · ocultas</small></span>${ic('der', 14)}</button>`; }).join('')}</div>
      ${fs.length > 1 ? `<button class="btn" id="fpComp" style="margin-top:12px">${ic('galeria', 18)}Comparar antes y después</button>` : ''}`
      : `<div class="fp-fila fp-vacia">${TIPOS_FOTO.map(([, n]) => `<span>${ic('camara', 18)}${n}</span>`).join('')}</div><div class="ws" style="margin-top:10px">Una vez al mes: Inicio te avisa cuando toque. Se quedan solo en tu móvil.</div>`}</div>`;
}
// La copia de Drive no lleva las imágenes: tras restaurar en otro móvil, la que no está se dice en su sitio
async function cargarMiniaturas(raiz) {
  for (const im of $$('img[data-fpid]', raiz || document)) {
    let v; try { v = await idb.get(im.dataset.fpid); } catch (e) { continue; }
    if (v) im.src = v; else if (im.isConnected) { // en el comparador, cada texto en su mitad: el tirador va en el centro
      const sitio = im.classList.contains('a') ? 'padding-right:50%' : im.classList.contains('d') ? 'padding-left:50%' : 'min-height:160px';
      im.outerHTML = `<div class="${im.className} fpc-falta" style="${sitio}"><span>${ic('camara', 22)}La foto no está<br>en este móvil</span></div>`;
    }
  }
}
function cablearFotos(luego) {
  const a = $('#fpAdd'); if (a) a.onclick = () => anadirFotos(luego);
  $$('[data-fpver]').forEach(b => b.onclick = () => verFotos(b.dataset.fpver));
  $$('[data-fpver]').forEach(async b => {
    const l = (S.fotosProgreso || []).filter(y => y.f === b.dataset.fpver), v = await Promise.all(l.map(x => idb.get(x.id).catch(() => 1))), n = v.filter(x => !x).length;
    if (n) $('small', b).textContent = n === l.length ? 'Sin imagen en este móvil' : `${l.length} fotos · ${n} sin imagen`;
  });
  const c = $('#fpComp'); if (c) c.onclick = () => compararFotos();
  cargarMiniaturas();
}
// Cada cuántos días toca foto de progreso (aviso en Pendiente de Inicio)
const DIAS_FOTO = 30;
const CONSEJO_FOTO = 'Misma luz, mismo sitio y misma postura cada vez (mejor por la mañana, en ayunas): así se nota de verdad el cambio.';
// abrir: abre a la vez la cámara para la de frente (viene de un toque, así que Safari lo deja)
function anadirFotos(luego, abrir) {
  const nuevas = {};
  hoja(`<div class="t2" style="margin-bottom:4px">Fotos de progreso</div><p class="mut sm" style="margin-bottom:14px">${CONSEJO_FOTO}</p>
    <div class="fp-fila grande">${TIPOS_FOTO.map(([t, n]) => `<label class="fp-hueco" data-t="${t}">${ic('camara', 22)}<span>${n}</span><input type="file" accept="image/*" hidden></label>`).join('')}</div>
    <button class="btn pri" id="fpOk" style="margin-top:14px" disabled>Guardar fotos</button>`, luego, sh => {
    $$('.fp-hueco', sh).forEach(l => { const inp = $('input', l); inp.onchange = async () => { if (!inp.files[0]) return; const d = await fotoGrande(inp.files[0]); nuevas[l.dataset.t] = d; l.style.backgroundImage = `url(${d})`; l.classList.add('lleno'); $('#fpOk', sh).disabled = false; }; });
    $('#fpOk', sh).onclick = async () => {
      S.fotosProgreso = (S.fotosProgreso || []).filter(x => !(x.f === hoy() && nuevas[x.t]));
      for (const [t, d] of Object.entries(nuevas)) { const id = 'fp' + Date.now() + t; await idb.put(id, d); S.fotosProgreso.push({ id, f: hoy(), t }); }
      guardar(); cerrarHoja(); toast('Fotos guardadas');
    };
    if (abrir) $('.fp-hueco input', sh).click();
  });
}
function verFotos(f) {
  hoja(`<div class="t2" style="margin-bottom:12px">${fcorta(f)}</div>
    ${TIPOS_FOTO.map(([t, n]) => { const x = (S.fotosProgreso || []).find(y => y.f === f && y.t === t); if (!x) return '';
      return `<div class="xs mut" style="margin:10px 0 6px">${n}</div><div class="fp-comp"><img data-fpid="${esc(x.id)}" alt="${n}, ${fcorta(f)}"></div>`; }).join('')}
    <button class="btn sec2" id="fpBorra" style="margin-top:14px;color:var(--mal)">Borrar las fotos de este día</button>`, () => render(), sh => {
    cargarMiniaturas(sh);
    $('#fpBorra', sh).onclick = async () => { if (!await confirmar('¿Borrar estas fotos?')) return; for (const x of (S.fotosProgreso || []).filter(y => y.f === f)) await idb.del(x.id).catch(() => {}); S.fotosProgreso = S.fotosProgreso.filter(y => y.f !== f); guardar(); cerrarHoja(); };
  });
}

// ---------- Comparador antes / después ----------
// Las dos fotos de la misma postura, una encima de otra: a la izquierda de la raya se ve "antes" y a la derecha "después".
// La raya se arrastra con el dedo (pointer events, un repintado por fotograma) o con las flechas del teclado (role="slider").
// El peso de cada lado es el pesaje de ese día o, si no hubo, el más cercano a 3 días como mucho.
function pesoDelDia(f) {
  const t = +fdate(f), cerca = pesosTodos().map(x => ({ ...x, d: Math.abs(+fdate(x.f) - t) / 864e5 })).filter(x => x.d <= 3).sort((a, b) => a.d - b.d)[0];
  return cerca ? cerca.kg : null;
}
const rotuloFoto = f => { const p = pesoDelDia(f); return `${fcorta(f)}${p != null ? ` · ${kg(p)} kg` : ''}`; };
function compararFotos() {
  const fs = fechasFotos().slice().reverse(); if (fs.length < 2) return;
  const fp = S.fotosProgreso || [], foto = (f, t) => fp.find(y => y.f === f && y.t === t);
  let antes = fs[0], despues = fs[fs.length - 1], pos = 50;
  // Postura: la primera que tienen las dos fechas (si no, la primera que tenga alguna)
  const posturaDe = () => (TIPOS_FOTO.find(([t]) => foto(antes, t) && foto(despues, t)) || TIPOS_FOTO.find(([t]) => foto(antes, t) || foto(despues, t)) || TIPOS_FOTO[0])[0];
  let t = posturaDe();
  const opciones = sel => fs.map(f => `<option value="${esc(f)}"${f === sel ? ' selected' : ''}>${DIAS[fdate(f).getDay()].slice(0, 3)} ${fcorta(f)}</option>`).join('');
  const lado = (f, cls) => { const x = foto(f, t); return x ? `<img class="fpc-img ${cls}" data-fpid="${esc(x.id)}" alt="${cls === 'a' ? 'Antes' : 'Después'}: ${fbonita(f)}" draggable="false">`
    : `<div class="fpc-img ${cls} fpc-falta"><span>${ic('camara', 22)}Sin foto de ${TIPOS_FOTO.find(z => z[0] === t)[1].toLowerCase()}<br>el ${fcorta(f)}</span></div>`; };
  const resumen = () => { const d = Math.round((fdate(despues) - fdate(antes)) / 864e5), pa = pesoDelDia(antes), pd = pesoDelDia(despues), dk = pa != null && pd != null ? Math.round((pd - pa) * 10) / 10 : null;
    return `${Math.abs(d)} ${Math.abs(d) === 1 ? 'día' : 'días'} entre las dos${dk != null ? ` · ${dk === 0 ? 'mismo peso' : `${dk > 0 ? '+' : '−'}${kg(Math.abs(dk))} kg`}` : ''}`; };
  hoja(`<div class="eyebrow">Fotos de progreso</div><div class="t2 hoja-t" style="margin-top:2px">Antes y después</div>
    <div class="tabs seg fpc-pos" role="group" aria-label="Postura"></div>
    <div class="fpc" id="fpc"></div>
    <div class="fpc-res mut xs" id="fpcRes" aria-live="polite"></div>
    <div class="fpc-fechas"><label><span>Antes</span><select class="campo" id="fpcA" aria-label="Fecha de antes">${opciones(antes)}</select><i>${ic('der', 14)}</i></label>
      <label><span>Después</span><select class="campo" id="fpcD" aria-label="Fecha de después">${opciones(despues)}</select><i>${ic('der', 14)}</i></label></div>`, () => render(), sh => {
    sh.classList.add('fpc-hoja');
    // Que el gesto de la raya no mueva la hoja (deslizar para cerrar) ni la página
    ['touchstart', 'touchmove'].forEach(ev => $('#fpc', sh).addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    const pinta = () => {
      $('.fpc-pos', sh).innerHTML = TIPOS_FOTO.map(([k, n]) => `<button class="${k === t ? 'on' : ''}" data-fpt="${k}" aria-pressed="${k === t}"${foto(antes, k) || foto(despues, k) ? '' : ' disabled'}>${n}</button>`).join('');
      $('#fpc', sh).innerHTML = `${lado(antes, 'a')}<div class="fpc-arriba">${lado(despues, 'd')}</div>
        <span class="fpc-et a">${rotuloFoto(antes)}</span><span class="fpc-et d">${rotuloFoto(despues)}</span>
        <div class="fpc-raya"><span class="fpc-asa" role="slider" tabindex="0" aria-label="Deslizador antes y después" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pos)}" aria-valuetext="${Math.round(pos)} % de antes">${ic('izq', 16)}${ic('der', 16)}</span></div>`;
      $('#fpcRes', sh).textContent = resumen();
      $('#fpc', sh).style.setProperty('--x', pos + '%');
      $$('[data-fpt]', sh).forEach(b => b.onclick = () => { t = b.dataset.fpt; pinta(); });
      cargarMiniaturas(sh); cablearRaya();
    };
    // Arrastre: se guarda la última posición y se pinta una vez por fotograma
    const cablearRaya = () => {
      const caja = $('#fpc', sh), asa = $('.fpc-asa', sh); let pend = false, arrastra = false;
      const poner = v => { pos = Math.max(0, Math.min(100, v)); asa.setAttribute('aria-valuenow', Math.round(pos)); asa.setAttribute('aria-valuetext', `${Math.round(pos)} % de antes`);
        if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; caja.style.setProperty('--x', pos + '%'); }); };
      const desdeX = x => { const r = caja.getBoundingClientRect(); poner((x - r.left) / r.width * 100); };
      caja.onpointerdown = e => { arrastra = true; caja.setPointerCapture(e.pointerId); caja.classList.add('mueve'); desdeX(e.clientX); };
      caja.onpointermove = e => { if (arrastra) desdeX(e.clientX); };
      caja.onpointerup = caja.onpointercancel = () => { arrastra = false; caja.classList.remove('mueve'); };
      asa.onkeydown = e => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -25, PageUp: 25 }[e.key];
        if (d != null) poner(pos + d); else if (e.key === 'Home') poner(0); else if (e.key === 'End') poner(100); else return; e.preventDefault(); };
    };
    $('#fpcA', sh).onchange = e => { antes = e.target.value; if (!foto(antes, t) && !foto(despues, t)) t = posturaDe(); pinta(); };
    $('#fpcD', sh).onchange = e => { despues = e.target.value; if (!foto(antes, t) && !foto(despues, t)) t = posturaDe(); pinta(); };
    pinta();
  });
}

// ---------- Copia de seguridad única en Google Drive ----------
// Un script de Apps Script en la cuenta del usuario guarda SIEMPRE el mismo archivo. La URL y la clave
// solo viven en este móvil (llegan una vez con el enlace #copia=...), nunca en el código público.
// Como se pisa siempre, antes de subir se mira que no se pierda nada: la primera vez tras conectar se lee la copia; luego se
// compara con lo último subido. Si este móvil tiene de menos, no se sube nada hasta que él decida (decidirCopia).
const lsCopia = k => { try { return localStorage.getItem('migym.copia.' + k); } catch (e) { return null; } };
const ponerCopia = (k, v) => { try { if (v == null) localStorage.removeItem('migym.copia.' + k); else localStorage.setItem('migym.copia.' + k, v); } catch (e) {} };
const jsonCopia = k => { try { return JSON.parse(lsCopia(k)); } catch (e) { return null; } };
function conectarCopia(conf) { localStorage.setItem('migym.copia', conf); ['ultima', 'ref', 'frena', 'pendiente'].forEach(k => ponerCopia(k, null)); }
function activarCopiaDesdeEnlace() {
  const m = location.hash.match(/[#&]copia=([^&]+)/);
  if (m) { try { conectarCopia(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); setTimeout(() => { toast('Copia en Drive activada'); hacerCopia(true).then(() => { if (tab === 'ajustes') render(); }); }, 800); }
}
activarCopiaDesdeEnlace(); window.addEventListener('hashchange', activarCopiaDesdeEnlace);
const confCopia = () => { try { return JSON.parse(localStorage.getItem('migym.copia') || 'null'); } catch (e) { return null; } };
const ultimaCopia = () => +lsCopia('ultima') || 0;
// Lo que no se puede perder, contado: días entrenados, comidas y pesajes
function cuentaDatos(d) {
  const dias = new Set(Object.values(d.logs || {}).flat().map(x => x.fecha).concat(Object.keys(d.dias || {}).filter(f => d.dias[f].estado === 'fui')));
  return { e: dias.size, c: Object.values(d.comidas || {}).reduce((a, l) => a + (l || []).length, 0), p: (d.pesos || []).length };
}
const textoCuenta = n => `${n.e} ${n.e === 1 ? 'entreno' : 'entrenos'} · ${n.c} ${n.c === 1 ? 'comida' : 'comidas'} · ${n.p} ${n.p === 1 ? 'pesaje' : 'pesajes'}`;
// ¿Subir «ahora» perdería datos de «antes»? Sin nada subido desde que se conectó, cualquier cosa de menos cuenta; después solo
// una caída gorda (más de 3 y del 10 %, o quedarse a cero): borrar un par de cosas a propósito sí se sube.
const perderia = (antes, ahora, estricto) => ['e', 'c', 'p'].some(k => { const f = antes[k] - ahora[k]; return estricto ? f > 0 : f > Math.max(3, antes[k] * 0.1) || (antes[k] > 1 && !ahora[k]); });
// La copia que hay en Drive: null si aún no hay ninguna; lanza si no se puede leer
async function leerCopia(c) {
  const r = await fetch(`${c.u}?clave=${encodeURIComponent(c.k)}`, { cache: 'no-store', signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('el servidor no responde');
  const d = JSON.parse(await r.text()); // con la clave mal contesta «no», que aquí falla
  return d && d.rutina ? d : null;
}
// Solo vale si el servidor lo confirma («ok …»). Si la respuesta no se puede leer (CORS, red que se corta a medias),
// se lee la copia y se mira si es la enviada.
async function enviarCopia(c, datos) {
  try {
    const r = await fetch(c.u, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ clave: c.k, datos }), signal: AbortSignal.timeout(90000) });
    return r.ok && /^ok\b/.test(await r.text());
  } catch (e) {
    try { const d = await leerCopia(c); return !!d && JSON.stringify(d) === datos; } catch (x) { return false; }
  }
}
async function subirCopia(avisar, d) {
  const c = confCopia(); if (!c) return false;
  const no = m => { if (avisar) toast(m); return false; };
  ponerCopia('pendiente', 1);
  if (jsonCopia('frena')) { if (avisar) decidirCopia(); return false; }
  if (!navigator.onLine) return no('Sin conexión: la copia se hará luego');
  let antes = jsonCopia('ref');
  if (!antes) { try { const x = await leerCopia(c); antes = x && cuentaDatos(x); } catch (e) { return no('No se pudo leer la copia de Drive: no subo nada'); } }
  const datos = JSON.stringify(d), ahora = cuentaDatos(d);
  if (antes && perderia(antes, ahora, !ultimaCopia())) {
    ponerCopia('frena', JSON.stringify(antes));
    if (avisar) decidirCopia(); else toast('Falta decidir la copia: en Drive hay más que aquí');
    return false;
  }
  if (!await enviarCopia(c, datos)) return no('No se pudo guardar la copia: lo reintento luego');
  ponerCopia('ultima', Date.now()); ponerCopia('ref', JSON.stringify(ahora)); ponerCopia('pendiente', null);
  if (avisar) toast('Copia guardada en tu Drive');
  return true;
}
// Una subida detrás de otra: la última lleva siempre lo último
let colaCopia = Promise.resolve(), copiando = 0, intentoCopia = 0;
function hacerCopia(avisar) {
  copiando++;
  const p = colaCopia.then(() => { intentoCopia = Date.now(); return subirCopia(avisar, S); }).finally(() => copiando--);
  colaCopia = p.catch(() => {});
  return p;
}
// Lo pendiente se reintenta al volver la conexión o la app, nunca con temporizadores
function reintentarCopia(yaMismo) {
  if (copiando || !lsCopia('pendiente') || lsCopia('frena') || !navigator.onLine || (!yaMismo && Date.now() - intentoCopia < 60000)) return;
  hacerCopia(false);
}
addEventListener('online', () => reintentarCopia(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reintentarCopia(); });
// Al abrir la app: lo pendiente y, como mínimo, una vez al día
setTimeout(() => { if (confCopia() && (lsCopia('pendiente') || Date.now() - ultimaCopia() > 20 * 3600e3)) hacerCopia(false); }, 4000);
async function restaurarCopia() {
  const c = confCopia(); if (!c) return;
  try {
    const d = await leerCopia(c);
    if (!d) { toast('No hay copia en Drive todavía'); return; }
    if (!await confirmar('¿Restaurar la copia de Drive?', 'Sustituye los datos de este móvil por los de tu copia. Las fotos de progreso no van en ella.', 'Restaurar')) return;
    cargarDatos(d); ponerCopia('frena', null); ponerCopia('ref', JSON.stringify(cuentaDatos(S)));
    if ($('#cpTraer')) cerrarHoja();
    render(); reanudarDescanso(); toast('Copia restaurada'); hacerCopia(false).then(() => render());
  } catch (e) { toast('No se pudo leer la copia: ' + errorEs(e.message)); }
}
// La copia parada: él elige. Cerrar la hoja no sube ni cambia nada.
function decidirCopia() {
  const enDrive = jsonCopia('frena'); if (!enDrive) return;
  const fila = (t, n) => `<div class="it"><span class="sp sm">${t}</span><span class="mut xs">${textoCuenta(n)}</span></div>`;
  hoja(`<div class="t2" style="margin-bottom:4px">En Drive hay más que aquí</div><p class="mut sm" style="margin-bottom:12px">No he subido nada, para no pisar tu copia. ¿Qué hago?</p>
    <div class="card" style="padding:4px 14px">${fila('En Drive', enDrive)}${fila('En este móvil', cuentaDatos(S))}</div>
    <button class="btn pri" id="cpTraer" style="margin-top:14px">Traer la copia a este móvil</button>
    <button class="btn sec2" id="cpPisar" style="color:var(--mal)">Subir lo de este móvil</button>`, () => render(), sh => {
    $('#cpTraer', sh).onclick = restaurarCopia;
    $('#cpPisar', sh).onclick = async () => {
      if (!await confirmar('¿Pisar la copia de Drive?', 'La copia se queda solo con lo que hay en este móvil.', 'Subir')) return;
      ponerCopia('frena', null); ponerCopia('ref', JSON.stringify(cuentaDatos(S))); cerrarHoja(); hacerCopia(true).then(() => render());
    };
  });
}
function seccionCopia() {
  const c = confCopia(), u = ultimaCopia(), parada = lsCopia('frena');
  const cuando = !u ? 'Aún ninguna' : (() => { const d = new Date(u), h = d.toTimeString().slice(0, 5); return fstr(d) === hoy() ? `Hoy a las ${h}` : `${fcorta(fstr(d))} a las ${h}`; })();
  const estado = parada ? 'Parada: en Drive hay más que en este móvil.' : lsCopia('pendiente') ? 'Falta subir lo último: lo reintento solo.' : 'Se guarda sola al terminar cada entreno, siempre en el mismo archivo.';
  return `<div class="sec"><span class="t2">Copia en Google Drive</span></div><div class="card">${c
    ? `<div class="row"><span style="color:var(${parada ? '--ambar' : '--ok'})">${ic(parada ? 'aviso' : 'checkC', 20)}</span><div class="sp"><div class="t3">${parada ? 'Sin subir' : 'Activada'}</div><div class="mut xs">Última copia: ${cuando}. ${estado}</div></div></div>
      <div class="mut xs" style="margin-top:8px">Las fotos de progreso no van en la copia: solo están en este móvil.</div>
      <div class="row" style="margin-top:12px;gap:8px"><button class="btn sp" id="cpAhora">${parada ? 'Decidir' : 'Hacer copia ahora'}</button><button class="btn sp" id="cpRest" style="margin:0">Restaurar</button></div>`
    : `<div class="t3">Sin activar</div><div class="mut xs" style="margin:4px 0 12px">Pega aquí el código de activación que te pasó Claude (mantén pulsado el código en el chat → Copiar).</div>
      <button class="btn pri" id="cpPegar">${ic('mas', 18)}Pegar código</button>
      <div class="row" style="margin-top:10px;gap:8px"><input class="campo sp" id="cpCod" placeholder="o pégalo aquí a mano" autocomplete="off"><button class="mini l" id="cpOk" style="height:48px">Activar</button></div>`}</div>`;
}
// Acepta el código suelto o el enlace entero
function activarCodigo(txt) {
  const m = String(txt || '').trim().match(/(?:copia=)?([A-Za-z0-9_-]{40,})/);
  if (!m) { toast('Ese código no parece correcto'); return false; }
  try {
    const conf = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((m[1].length + 3) % 4)));
    if (conf.g) localStorage.setItem('migym.voz', conf.g); // el código también puede traer la clave de voz (Gemini)
    if (!conf.u || !conf.k) { if (conf.g) { toast('Voz activada'); render(); return true; } throw 0; }
    conectarCopia(JSON.stringify(conf)); toast('Copia en Drive activada'); hacerCopia(true).then(() => render()); return true;
  } catch (e) { toast('Ese código no parece correcto'); return false; }
}
function cablearCopia() {
  const pg = $('#cpPegar'); if (pg) pg.onclick = async () => { try { const x = await navigator.clipboard.readText(); activarCodigo(x); } catch (e) { toast('Pégalo en el recuadro de abajo'); $('#cpCod').focus(); } };
  const ok = $('#cpOk'); if (ok) ok.onclick = () => activarCodigo($('#cpCod').value);
  const a = $('#cpAhora'); if (a) a.onclick = async () => { await hacerCopia(true); render(); };
  const r = $('#cpRest'); if (r) r.onclick = restaurarCopia;
}

// ---------- Pendiente (Inicio) ----------
// Dos cosas mezcladas en la misma lista: lo que apunta él (a mano o pidiéndoselo al entrenador IA) en
// S.pendientes = [{id, txt, creado, hecho?, accion?, de?}], que se tacha con el círculo, y los avisos que calcula la app,
// que se ocultan solo por hoy con la ✕. Lo suyo va primero (lo último apuntado arriba).
const MAX_PEND_TXT = 80;
// accion 'sueno': tocarlo abre la guía del atajo en la parte del sueño; se da por hecho solo en cuanto llega el primer dato
const pendientesPropios = () => (S.pendientes || []).filter(p => !p.hecho && !(p.accion === 'sueno' && ultimoSueno()));
function nuevoPendiente(txt, de, accion) {
  const t = String(txt == null ? '' : txt).replace(/\s+/g, ' ').trim().slice(0, MAX_PEND_TXT); if (!t) return null;
  const p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), txt: t, creado: hoy() };
  if (de) p.de = de; if (accion) p.accion = accion;
  S.pendientes = (S.pendientes || []).concat(p); return p;
}
const subPendiente = p => p.accion === 'sueno' ? 'Toca y te enseño cómo, paso a paso'
  : `${p.de === 'ia' ? 'Lo apuntó tu entrenador' : 'Lo apuntaste'} ${p.creado === hoy() ? 'hoy' : p.creado === fMenos(hoy(), 1) ? 'ayer' : `el ${fcorta(p.creado)}`}`;
function pendientesHoy() {
  const f = hoy(), ocult = (S.avisosOcultos || {})[f] || [];
  const l = pendientesPropios().slice().reverse().map(p => ({ id: 'u:' + p.id, propio: p.id, txt: p.txt, sub: subPendiente(p), accion: p.accion === 'sueno' ? abrirGuiaSueno : hojaPendientes }));
  const add = (id, icono, txt, sub, accion) => { if (!ocult.includes(id)) l.push({ id, icono, txt, sub, accion }); };
  if (tocaPrueba()) add('prueba', 'grafica', 'Prueba de composición', ultimaPrueba() ? `Toca repetirla (hace ${diasDesdePrueba()} días)` : 'Pídela en el gym: báscula de bioimpedancia', () => nuevaPrueba(render));
  const ff = fechasFotos()[0], dFotos = ff ? Math.floor((fdate(f) - fdate(ff)) / 864e5) : null;
  if (dFotos === null || dFotos >= DIAS_FOTO) add('fotos', 'camara', 'Toca foto de progreso', dFotos === null ? 'Misma luz y mismo sitio' : `Hace ${dFotos} días · misma luz y sitio`, () => anadirFotos(render, true));
  const ps = pesosTodos(), pu = ps[ps.length - 1], dPeso = pu ? Math.floor((fdate(f) - fdate(pu.f)) / 864e5) : null;
  const dCint = diasCintura(); if (dCint === null || dCint >= 7) add('cintura', 'regla', 'Medir la cintura', dCint === null ? 'Una vez por semana: la pista de la tripa' : `Última medida hace ${dCint} días`, () => apuntarCintura(render));
  if (dPeso === null || dPeso >= 3) add('peso', 'cuerpo', 'Pesarte', dPeso === null ? 'Apúntalo 2-3 veces por semana' : `Último pesaje hace ${dPeso} días`, () => apuntarPeso(render));
  const h = new Date().getHours(), com = comidasHoy(), tiene = k => com.some(c => momentoDe(c) === k);
  if (h >= 12 && !tiene('desayuno')) add('desayuno', 'sol', 'Apuntar el desayuno', 'Aún no lo has registrado hoy', () => anadirComida(render, 'desayuno'));
  if (h >= 17 && !tiene('comida')) add('comida', 'comida', 'Apuntar la comida', 'Aún no la has registrado hoy', () => anadirComida(render, 'comida'));
  if (h >= 23 && !tiene('cena')) add('cena', 'luna', 'Apuntar la cena', 'Aún no la has registrado hoy', () => anadirComida(render, 'cena'));
  const parada = confCopia() && lsCopia('frena');
  if (parada || (confCopia() && Date.now() - ultimaCopia() > 3 * 864e5)) add('copia', 'aviso', 'Copia de seguridad', parada ? 'En Drive hay más que aquí: decide qué hacer' : 'Hace más de 3 días de la última copia en Drive', async () => { await hacerCopia(true); render(); });
  return l;
}
// Una fila: lo suyo lleva el círculo para tacharlo (y el texto abre su guía, si tiene); los avisos, su icono
function filaPendiente(p, enHoja) {
  const txt = `<b>${esc(p.txt)}</b><span>${esc(p.sub)}</span>`;
  if (!p.propio) return `<button class="pend-it" data-pend="${esc(p.id)}"><span class="pend-ic">${ic(p.icono, 17)}</span><span class="sp">${txt}</span></button>`;
  const toca = !enHoja || p.accion !== hojaPendientes;
  return `<div class="pend-it pend-u" data-pendu="${esc(p.propio)}"><button class="pend-c" data-pendok="${esc(p.propio)}" aria-label="Marcar como hecho: ${esc(p.txt)}"><i>${ic('check', 13)}</i></button>
    ${toca ? `<button class="sp pend-t" data-pend="${esc(p.id)}">${txt}</button>` : `<span class="sp pend-t">${txt}</span>`}</div>`;
}
// Widget de Inicio: los 2 primeros a la vista; la cabecera abre la hoja con todos. Sin nada, "Todo al día" y Añadir.
function tarjetaPendientes(arriba) {
  const l = pendientesHoy(), v = l.filter(p => p.id !== arriba).slice(0, 2);
  return `<section class="card ini-w peq ini-pend${l.length ? '' : ' vacia'}"><div class="ini-et"><button class="ini-ver" id="pendTodo" aria-label="Ver todo lo pendiente">Pendiente${l.length ? `<span class="pend-n">${l.length}</span>` : ''}${ic('der', 14)}</button></div>
    ${l.length ? v.map(p => filaPendiente(p)).join('') + (l.length > 2 ? `<button class="pend-mas" id="pendMas">Ver ${l.length - v.length} más</button>` : l.length === 1 ? `<span class="pend-ok">${ic('checkC', 14)}Lo demás, al día</span>` : '')
      : `<span class="pend-ok">${ic('checkC', 14)}Todo al día</span><button class="pend-mas" id="pendAdd">${ic('mas', 14)}Apuntar algo</button>`}</section>`;
}
// escribir: abre directamente el campo para apuntar uno a mano
function hojaPendientes(escribir) {
  const l = pendientesHoy(), auto = l.filter(p => !p.propio).length;
  hoja(`<div class="t2 hoja-t">Pendiente</div>
    ${l.length ? `<div class="pend-l">${l.map(p => `<div class="pend-h">${filaPendiente(p, true)}${p.propio ? '' : `<button class="icono" data-pendx="${esc(p.id)}" aria-label="Hoy no: ${esc(p.txt)}" title="Ocultar hoy">${ic('x', 14)}</button>`}</div>`).join('')}</div>`
      : `<div class="pend-vacio"><span>${ic('checkC', 22)}</span><div class="t3">Todo al día</div><div class="mut sm">Apunta lo que no quieras olvidar o pídeselo a tu entrenador.</div></div>`}
    <div class="pend-nuevo" id="pendNuevo"${escribir ? '' : ' hidden'}><input class="campo sp" id="pendTxt" maxlength="${MAX_PEND_TXT}" autocomplete="off" enterkeyhint="done" placeholder="¿Qué tienes que hacer?" aria-label="Nuevo pendiente"><button class="mini l" id="pendOk">Añadir</button></div>
    <button class="btn" id="pendAbrir"${escribir ? ' hidden' : ''}>${ic('mas', 18)}Añadir</button>
    ${l.length ? `<p class="mut xs" style="margin-top:12px">${l.some(p => p.propio) ? 'Toca el círculo cuando lo hagas. ' : ''}${auto ? 'Con la ✕ quitas un aviso solo por hoy.' : ''}</p>` : ''}`, null, sh => {
    cablearPendientes(sh);
    const caja = $('#pendNuevo', sh), inp = $('#pendTxt', sh), abrir = $('#pendAbrir', sh);
    const anadir = () => { const p = nuevoPendiente(inp.value); if (!p) { inp.focus(); return; } guardar(); render(); hojaPendientes(); toast('Apuntado en Pendiente'); };
    abrir.onclick = () => { abrir.hidden = true; caja.hidden = false; inp.focus(); };
    $('#pendOk', sh).onclick = anadir;
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); anadir(); } };
    if (escribir) inp.focus();
  });
}
// Tachar uno suyo: el círculo se llena, el texto se tacha y la fila se recoge; "Deshacer" en el aviso de abajo
function marcarPendiente(id, fila, enHoja) {
  const p = (S.pendientes || []).find(x => x.id === id); if (!p || p.hecho) return;
  p.hecho = hoy();
  const corte = fMenos(hoy(), 30); S.pendientes = S.pendientes.filter(x => !x.hecho || x.hecho >= corte); // los hechos, 30 días como mucho
  guardar();
  const repinta = () => { if (tab === 'inicio') render(); if (enHoja && hojaAbierta()) hojaPendientes(); };
  if (fila) { fila.classList.add('hecha'); const b = $('[data-pendok]', fila); if (b) { b.disabled = true; b.setAttribute('aria-label', 'Hecho: ' + p.txt); } }
  setTimeout(() => {
    if (!fila || !fila.isConnected || reducido() || !fila.animate) { repinta(); return; }
    const caja = fila.closest('.pend-h') || fila;
    caja.animate([{ height: caja.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, borderTopWidth: 0 }], { duration: 280, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).onfinish = repinta;
  }, 650);
  avisoDeshacerPend(`Hecho: ${p.txt}`, () => { delete p.hecho; if (!S.pendientes.includes(p)) S.pendientes.push(p); guardar(); repinta(); });
}
// Aviso con botón Deshacer (5 s), abajo, encima de la barra: no choca con los avisos normales de arriba
function avisoDeshacerPend(texto, fn) {
  $$('.toast.desh').forEach(x => x.remove());
  const t = document.createElement('div'); t.className = 'toast ok desh'; t.setAttribute('role', 'status');
  t.innerHTML = `<span class="toast-ic">${ic('check', 15)}</span><span class="toast-t"></span><button class="mini">Deshacer</button>`; $('.toast-t', t).textContent = texto;
  let fuera = false; const quita = () => { if (fuera) return; fuera = true; if (reducido()) t.remove(); else { t.classList.add('sale'); setTimeout(() => t.remove(), 200); } };
  $('button', t).onclick = () => { quita(); fn(); };
  document.body.appendChild(t); setTimeout(quita, 5000);
}
function cablearPendientes(raiz) {
  const l = pendientesHoy(), r = raiz || $('#app');
  // Desde la hoja: la acción abre su propia hoja en el sitio; si no abre ninguna (copia), la de Pendiente se cierra
  $$('[data-pend]', r).forEach(b => b.onclick = () => { const p = l.find(x => x.id === b.dataset.pend); if (!p) return; const antes = hojaAbierta(); p.accion(); if (raiz && hojaAbierta() === antes) cerrarHoja(); });
  $$('[data-pendok]', r).forEach(b => b.onclick = () => marcarPendiente(b.dataset.pendok, b.closest('.pend-u'), !!raiz));
  $$('[data-pendx]', r).forEach(b => b.onclick = () => { const f = hoy(); S.avisosOcultos = { [f]: [...((S.avisosOcultos || {})[f] || []), b.dataset.pendx] }; guardar(); render(); if (raiz) hojaPendientes(); });
  if (!raiz) { [$('#pendTodo'), $('#pendMas')].forEach(b => { if (b) b.onclick = () => hojaPendientes(); }); const a = $('#pendAdd'); if (a) a.onclick = () => hojaPendientes(true); }
}
// Para el entrenador IA: lo suyo con id (para marcarlo o quitarlo) y los avisos que pone la app
function contextoPendientes() {
  const pr = pendientesPropios(), auto = pendientesHoy().filter(p => !p.propio);
  return `PENDIENTE (su lista de Inicio; para marcar o quitar uno usa su id): ${pr.length ? pr.slice(-30).map(p => `[${p.id}] ${p.txt}`).join('; ') + (pr.length > 30 ? ` (y ${pr.length - 30} más antiguos: leer_datos pendientes)` : '') : 'nada apuntado'}.${auto.length ? ` Avisos que pone la app sola (no los toques): ${auto.map(p => p.txt).join(', ')}.` : ''}`;
}
// Una sola vez (21-12-2026): le pidió al entrenador apuntar "añadir el sueño al atajo" y no se apuntó. Si tiene Salud
// conectada y aún no llega el sueño, queda en Pendiente; si lo borra o lo hace, no vuelve (S.correcciones).
function pendienteSueno() {
  const id = 'pendSueno2112'; S.correcciones = S.correcciones || [];
  if (S.correcciones.includes(id)) return;
  S.correcciones.push(id);
  if ((confCopia() || saludDias().length) && !ultimoSueno() && !(S.pendientes || []).some(p => p.accion === 'sueno')) nuevoPendiente('Añadir el sueño al atajo de Salud', 'ia', 'sueno');
  guardar();
}

// Una sola vez (21-12-2026): el día de hombro se quedó corto (en su gimnasio no hay EGYM Prensa de hombros, laterales en
// máquina ni máquinas de abdominales). Se rehace con lo que sí hay: press en multipower, laterales en polea por brazos,
// la extensora de hombros, aperturas inversas, encogimientos y abdomen en polea (antirrotación, suave para la lumbar).
function hombroCompleto() {
  const id = 'hombro2112'; S.correcciones = S.correcciones || [];
  if (S.correcciones.includes(id)) return;
  S.correcciones.push(id);
  S.noHay = [...new Set((S.noHay || []).concat(['hombro_egym', 'lateral_maq', 'abs_maq', 'abs_egym']))]; // lo que dijo que no hay
  const d = (S.rutina || []).find(x => /hombro/i.test(x.nombre)); if (!d) return guardar();
  const EXT = 'p_extensora_hombros';
  if (!S.propios.some(e => e.id === EXT)) S.propios.push({ id: EXT, nombre: 'Life Fitness Extensora de hombros', grupo: 'Hombro', tipo: 'Máquina', inc: 2.5 });
  const viejo = id => d.ejercicios.find(x => x.ej === id) || {};
  const nuevo = [
    { ej: 'hombro_mp', s: 4, r: [6, 8], d: 120 },
    { ej: 'lateral_polea', s: 6, r: [6, 8], d: 90, lados: true },
    { ej: EXT, s: 3, r: [6, 8], d: 90 },
    { ej: 'pajaro_polea', s: 3, r: [6, 8], d: 90 },
    { ej: 'encogim_mp', s: 3, r: [6, 8], d: 90 },
    { ej: 'rotacion_polea', s: 3, r: [10, 12], d: 60 },
  ].map(x => ({ ...x, ...(viejo(x.ej).r ? { r: viejo(x.ej).r } : {}) }));
  d.ejercicios = nuevo;
  pajaroMaquina(true);
  (S.cambiosHechos = S.cambiosHechos || []).push({ f: hoy(), t: `${d.nombre}: rehecho con las máquinas que sí hay (press en multipower, laterales en polea por brazos, extensora de hombros, aperturas inversas en polea, encogimientos y rotación con polea): 22 series` });
  guardar();
}

// Una sola vez (21-12-2026): prefiere las aperturas inversas en máquina a las de polea (día de hombro)
function pajaroMaquina(dentro) {
  const id = 'pajaroMaq2112'; S.correcciones = S.correcciones || [];
  if (S.correcciones.includes(id)) return;
  S.correcciones.push(id);
  const d = (S.rutina || []).find(x => /hombro/i.test(x.nombre)), x = d && d.ejercicios.find(e => e.ej === 'pajaro_polea');
  if (x && !d.ejercicios.some(e => e.ej === 'pajaro_maq')) {
    x.ej = 'pajaro_maq';
    (S.cambiosHechos = S.cambiosHechos || []).push({ f: hoy(), t: `${d.nombre}: Aperturas inversas en polea → Aperturas inversas en máquina (las prefiere)` });
  }
  if (!dentro) guardar();
}

// Una sola vez (21-12-2026): la «extensora de hombros» era la máquina de aperturas inversas. Su historial pasa a
// pajaro_maq, sale del catálogo propio y su hueco en hombro lo ocupa el face pull (posterior y trapecio medio).
function extensoraEsPajaro() {
  const id = 'extensora2112'; S.correcciones = S.correcciones || [];
  if (S.correcciones.includes(id)) return;
  S.correcciones.push(id);
  const EXT = 'p_extensora_hombros', P = 'pajaro_maq';
  if (S.logs[EXT]) { S.logs[P] = (S.logs[P] || []).concat(S.logs[EXT]).sort((a, b) => a.fecha < b.fecha ? -1 : 1); delete S.logs[EXT]; }
  if ((S.ajustes || {})[EXT] && !S.ajustes[P]) S.ajustes[P] = S.ajustes[EXT];
  S.rutina.forEach(d => {
    const i = d.ejercicios.findIndex(x => x.ej === EXT); if (i < 0) return;
    if (d.ejercicios.some(x => x.ej === P)) { if (d.ejercicios.some(x => x.ej === 'facepull')) d.ejercicios.splice(i, 1); else d.ejercicios[i].ej = 'facepull'; }
    else d.ejercicios[i].ej = P;
  });
  if (S.activa) S.activa.items.forEach(it => { if (it.ej === EXT && !S.activa.items.some(x => x.ej === P)) it.ej = P; });
  S.propios = S.propios.filter(e => e.id !== EXT);
  (S.memoria = S.memoria || []).push({ f: hoy(), t: 'La «Life Fitness Extensora de hombros» de su gimnasio es la misma máquina que las aperturas inversas en máquina (pajaro_maq)' });
  (S.cambiosHechos = S.cambiosHechos || []).push({ f: hoy(), t: 'Extensora de hombros = Aperturas inversas en máquina: historial unido; en hombro entra el face pull en polea' });
  guardar();
}

// Una sola vez (21-12-2026): corrección de los dos platos de la comida de hoy que pidió (el entrenador aún no podía).
// 1º: 560 kcal / 36 g → 650 / 40. 2º (un tercio del primero): 497 kcal / 33 g → 220 / 14. Carbos y grasa, en proporción.
function corregirPlatos2112() {
  const id = 'platos2112'; S.correcciones = S.correcciones || [];
  if (S.correcciones.includes(id)) return;
  const l = (S.comidas || {})['2026-12-21']; if (!l) return; // aún no ha llegado la comida a este móvil: se reintenta
  const fix = (k0, p0, k1, p1) => { const c = l.find(x => +x.kcal === k0 && +x.p === p0); if (!c) return false; const f = k1 / k0;
    c.kcal = k1; c.p = p1; if (c.carb != null) c.carb = Math.round(+c.carb * f); if (c.grasa != null) c.grasa = Math.round(+c.grasa * f); return true; };
  const a = fix(560, 36, 650, 40), b = fix(497, 33, 220, 14);
  S.correcciones.push(id);
  if (a || b) (S.cambiosHechos = S.cambiosHechos || []).push({ f: hoy(), t: 'Comida del 21/12 corregida: 1er plato 650 kcal y 40 g; 2º plato 220 kcal y 14 g' });
  guardar();
}

// Una sola vez (21-12-2026): en hombro, el face pull repetía músculo con las aperturas inversas (y con los remos del día
// de espalda): fuera, para no saturar el deltoides posterior. Queda: press, laterales por brazos, inversas, encogimientos y abdomen.
function sinFacepull2112() {
  const id = 'sinFacepull2112'; S.correcciones = S.correcciones || [];
  if (S.correcciones.includes(id)) return;
  S.correcciones.push(id);
  const d = (S.rutina || []).find(x => /hombro/i.test(x.nombre));
  if (d && d.ejercicios.some(x => x.ej === 'pajaro_maq') && d.ejercicios.some(x => x.ej === 'facepull')) {
    d.ejercicios = d.ejercicios.filter(x => x.ej !== 'facepull');
    (S.cambiosHechos = S.cambiosHechos || []).push({ f: hoy(), t: `${d.nombre}: quitado el face pull (repetía deltoides posterior con las aperturas inversas)` });
  }
  guardar();
}
