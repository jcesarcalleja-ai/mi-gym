'use strict';
// ================= Comida =================
// Por momentos del día (desayuno, comida, cena y picoteo). Foto o descripción -> IA -> kcal y macros.

const MOMENTOS = [['desayuno', 'Desayuno', 'sol'], ['comida', 'Comida', 'comida'], ['cena', 'Cena', 'luna'], ['picoteo', 'Picoteo', 'galleta']];
const nombreMomento = t => (MOMENTOS.find(m => m[0] === t) || MOMENTOS[3])[1];
// Momento por la hora: hasta 11:30 desayuno, hasta 16:30 comida, desde 19:30 cena; el resto, picoteo.
function momentoPorHora(hhmm) {
  const [h, m] = (hhmm || new Date().toTimeString().slice(0, 5)).split(':').map(Number), x = h * 60 + m;
  return x < 690 ? 'desayuno' : x < 990 ? 'comida' : x >= 1170 ? 'cena' : 'picoteo';
}
const momentoDe = c => c.t || momentoPorHora(c.h || '13:00');
// Día que se ve y se apunta en Comida (por si se le olvidó apuntar ayer). Vuelve a hoy al cambiar de día.
let diaComida = null;
const fechaComida = () => { const f = diaComida && diaComida <= hoy() && (fdate(hoy()) - fdate(diaComida)) / 864e5 <= 6 ? diaComida : hoy(); diaComida = f; return f; };
const HORA_MOMENTO = { desayuno: '09:00', comida: '14:30', cena: '21:30', picoteo: '18:00' };
const textoGuardarEn = (m, fecha) => `Guardar en ${nombreMomento(m).toLowerCase()}${fecha !== hoy() ? ' del ' + DIAS[fdate(fecha).getDay()] : ''}`;

function resumenMacros(s, o, tam = 124, pasado) {
  const quedan = Math.max(0, o.kcal - s.kcal);
  const centro = pasado ? `<b>${s.kcal}</b><span>de ${o.kcal} kcal</span>` : `<b>${quedan}</b><span>kcal quedan</span>`;
  return `<div class="row" style="gap:20px;align-items:center">${anillo(s.kcal, o.kcal, tam, 11, 'var(--acc)', centro)}
    <div class="sp">${macro('Proteína', s.p, o.prot, 'var(--prot)')}${macro('Carbohidratos', s.c, o.carb, 'var(--carb)')}${macro('Grasa', s.g, o.grasa, 'var(--grasa)')}</div></div>`;
}

// Pide a la IA y pinta el resultado editable en `res`; al guardar llama a `despues`.
// elegido: función que da el momento elegido AL GUARDAR (puede cambiarlo después de analizar).
async function analizarComida(res, files, texto, despues, elegido, fecha) {
  files = files || []; fecha = fecha || hoy();
  res.innerHTML = `<div class="card" style="margin-top:16px;text-align:center;padding:24px"><div class="t3">Analizando${files.length > 1 ? ` ${files.length} fotos` : ''}…</div><div class="mut sm" style="margin-top:4px">${files.length > 1 ? 'Leyendo etiquetas y buscando las marcas' : 'Calculando calorías y macros'}</div></div>`;
  try {
    const fotos = await Promise.all(files.map(f => prepararFoto(f))), f = fotos[0] || null;
    const d = await preguntarIA(promptComida(texto, fecha), fotos.map(x => x.b64), 1200, !!files.length);
    const n = v => Math.round(+v || 0);
    res.innerHTML = `<div class="card" style="margin-top:16px">${f ? `<img src="${f.mini}" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:var(--r-m);margin-bottom:12px">` : ''}
      <div class="t3">${esc(d.nombre || 'Comida')}</div>
      <div class="lista" style="margin-top:4px">${(d.platos || []).map(p => `<div class="it" style="padding:8px 0"><span class="sp sm">${esc(p.nombre)} <span class="t-ter">${esc(p.cantidad || '')}</span></span><span class="mut xs">${n(p.kcal)} kcal</span></div>`).join('')}</div>
      <div class="grid-ej" style="margin-top:12px"><label class="xs mut">Calorías<input class="campo" data-r="kcal" type="number" inputmode="numeric" value="${n(d.kcal)}"></label><label class="xs mut">Proteína (g)<input class="campo" data-r="p" type="number" inputmode="numeric" value="${n(d.prot)}"></label>
      <label class="xs mut">Carbohidratos (g)<input class="campo" data-r="carb" type="number" inputmode="numeric" value="${n(d.carb)}"></label><label class="xs mut">Grasa (g)<input class="campo" data-r="grasa" type="number" inputmode="numeric" value="${n(d.grasa)}"></label></div>
      ${d.consejo ? `<div class="consejo">${ic('idea', 16)}<span>${esc(d.consejo)}</span></div>` : ''}
      <div style="margin-top:14px">${interruptorHabitual(false, 'data-r="hab"')}</div>
      <div class="row" style="margin-top:14px;gap:8px"><button class="btn sp" data-r="no">Descartar</button><button class="btn pri sp" data-r="ok" style="margin:0">${textoGuardarEn(elegido(), fecha)}</button></div></div>`;
    const v = k => +res.querySelector(`[data-r="${k}"]`).value || 0;
    res.querySelector('[data-r="ok"]').onclick = () => {
      const momento = elegido();
      S.comidas = S.comidas || {};
      (S.comidas[fecha] = S.comidas[fecha] || []).push({ n: d.nombre || 'Comida', t: momento, kcal: v('kcal'), p: v('p'), carb: v('carb'), grasa: v('grasa'), foto: f && f.mini, consejo: d.consejo || '', h: fecha === hoy() ? new Date().toTimeString().slice(0, 5) : HORA_MOMENTO[momento] || '14:00' });
      if (res.querySelector('[data-r="hab"]').checked) guardarHabitual(S.comidas[fecha][S.comidas[fecha].length - 1]);
      guardar(); toast(`${nombreMomento(momento)}${fecha !== hoy() ? ' del ' + DIAS[fdate(fecha).getDay()] : ''}: +${v('kcal')} kcal`); despues && despues();
    };
    res.querySelector('[data-r="no"]').onclick = () => { res.innerHTML = ''; };
  } catch (e) {
    res.innerHTML = `<div class="card" style="margin-top:16px"><div class="t3" style="color:var(--mal)">No se pudo analizar</div><div class="mut sm" style="margin-top:4px">${esc(e.message === 'SIN_CLAVE' ? 'Falta la clave de la IA: ponla en Ajustes → Inteligencia artificial.' : e.message)}</div></div>`;
  }
}

// Hoja para añadir comida: varias fotos (plato + envases/etiquetas) y/o texto; se analiza al pulsar "Analizar".
function anadirComida(luego, momento, fecha) {
  fecha = fecha || hoy();
  let t = momento || (fecha === hoy() ? momentoPorHora() : 'comida');
  if (!claveIA()) { hoja(`<div class="t2">Añadir comida</div><div style="margin-top:14px">${filaHabituales(t)}</div><p class="mut" style="margin:8px 0 16px">Para analizar fotos hace falta tu clave de la API de Claude.</p><button class="btn pri" id="irk">Ponerla en Ajustes</button>`, luego, sh => { cablearHabituales(sh, () => t, fecha); $('#irk', sh).onclick = () => { cerrarHoja(); tab = 'ajustes'; render(); }; }); return; }
  const files = [];
  hoja(`<div class="t2" style="margin-bottom:14px">Añadir comida${fecha !== hoy() ? `<div class="mut sm" style="font-weight:500;margin-top:2px">${esc(fbonita(fecha))}</div>` : ''}</div>
    <div class="tabs">${MOMENTOS.map(([k, n]) => `<button class="${k === t ? 'on' : ''}" data-m="${k}">${n}</button>`).join('')}</div>
    ${filaHabituales(t)}
    <div class="fotos-sel" id="fs"></div>
    <div class="mut xs" style="margin:10px 0 12px">Añade la foto del plato y, si quieres, la del envase o la etiqueta: así sale exacto.</div>
    <input class="campo" id="ct" placeholder="Detalles (opcional): cantidad, marca…">
    <button class="btn pri" id="ctok" style="margin-top:12px" disabled>${ic('ia', 18)}Analizar</button>
    <input type="file" accept="image/*" capture="environment" id="cf" hidden><input type="file" accept="image/*" multiple id="cg" hidden>
    <div id="cres"></div>`, luego, sh => {
    const res = $('#cres', sh), ok = $('#ctok', sh), txt = $('#ct', sh);
    const pintarFotos = () => {
      $('#fs', sh).innerHTML = files.map((f, i) => `<div class="fs-it"><img src="${f.url}" alt=""><button data-q="${i}" aria-label="Quitar foto">${ic('x', 14)}</button></div>`).join('')
        + `<button class="fs-add" id="fsCam">${ic('camara', 22)}<span>Cámara</span></button><button class="fs-add" id="fsGal">${ic('galeria', 22)}<span>${files.length ? 'Más fotos' : 'Galería'}</span></button>`;
      $$('[data-q]', sh).forEach(b => b.onclick = () => { URL.revokeObjectURL(files[+b.dataset.q].url); files.splice(+b.dataset.q, 1); pintarFotos(); });
      $('#fsCam', sh).onclick = () => $('#cf', sh).click(); $('#fsGal', sh).onclick = () => $('#cg', sh).click();
      ok.disabled = !files.length && !txt.value.trim();
    };
    const meter = lista => { [...lista].slice(0, 6 - files.length).forEach(f => files.push({ file: f, url: URL.createObjectURL(f) })); pintarFotos(); };
    $('#cf', sh).onchange = e => { meter(e.target.files); e.target.value = ''; };
    $('#cg', sh).onchange = e => { meter(e.target.files); e.target.value = ''; };
    txt.oninput = () => { ok.disabled = !files.length && !txt.value.trim(); };
    $$('[data-m]', sh).forEach(b => b.onclick = () => { t = b.dataset.m; $$('[data-m]', sh).forEach(x => x.classList.toggle('on', x === b)); const g = res.querySelector('[data-r="ok"]'); if (g) g.textContent = textoGuardarEn(t, fecha); const a = $('#habOk', sh); if (a) a.lastChild.textContent = textoGuardarEn(t, fecha).replace('Guardar', 'Apuntar'); });
    ok.onclick = () => analizarComida(res, files.map(f => f.file), txt.value.trim(), () => cerrarHoja(), () => t, fecha);
    pintarFotos(); cablearHabituales(sh, () => t, fecha);
  });
}

// Pestaña Comida
function vComida() {
  const fc = fechaComida(), esHoy = fc === hoy(), o = objetivos(), l = (S.comidas || {})[fc] || [], s = sumar(l);
  let h = cabecera('Nutrición · ' + o.plan.nombre, 'Comida');
  // Elegir día: hoy o uno de los 6 anteriores
  const dSel = Array.from({ length: 7 }, (_, i) => { const d = fdate(hoy()); d.setDate(d.getDate() - 6 + i); return fstr(d); });
  h += `<div class="semana dia-com" style="margin-bottom:12px">${dSel.map(f => `<button class="d${f === fc ? ' sel' : ''}${f === hoy() ? ' hoy' : ''}${((S.comidas || {})[f] || []).length ? ' con' : ''}" data-dc="${f}"><span>${f === hoy() ? 'Hoy' : 'LMXJVSD'[(fdate(f).getDay() + 6) % 7]}</span><b>${fdate(f).getDate()}</b></button>`).join('')}</div>`;
  if (!esHoy) h += `<div class="aviso-dia">${ic('calendario', 16)}<span class="sp">Estás apuntando el <b>${esc(fbonita(fc))}</b></span><button class="enlace" data-dc="${hoy()}">Volver a hoy</button></div>`;
  // Un solo consejo para el día: el de la última comida analizada (ya cuenta todo lo comido); si no hay, el cálculo de lo que falta
  const ultimo = l.slice().sort((a, b) => (a.h || '') < (b.h || '') ? -1 : 1).reverse().find(c => c.consejo);
  h += `<div class="card">${resumenMacros(s, o, 124, !esHoy)}</div>
    <div class="card" style="margin-top:12px"><div class="row" style="gap:8px;margin-bottom:6px"><span class="lima">${ic('idea', 18)}</span><span class="t3">${esHoy ? 'Para hoy' : 'Ese día'}</span>${ultimo ? `<span class="mut xs sp" style="text-align:right">tras ${esc(nombreMomento(momentoDe(ultimo)).toLowerCase())}</span>` : ''}</div>
    <div class="sm" style="color:var(--sec);line-height:1.5">${ultimo ? esc(ultimo.consejo) : esHoy ? consejoComida(s, o) : (l.length ? `${s.kcal} de ${o.kcal} kcal y ${s.p} de ${o.prot} g de proteína.` : 'No apuntaste nada este día. Añádelo abajo.')}</div></div>`;
  MOMENTOS.forEach(([k, n, icono]) => {
    const it = l.map((c, i) => ({ c, i })).filter(x => momentoDe(x.c) === k), sm = sumar(it.map(x => x.c));
    h += `<div class="momento" style="margin-top:12px"><div class="momento-h"><span class="icono">${ic(icono, 18)}</span><div class="sp"><div class="t3">${n}</div><div class="mut xs">${it.length ? `${sm.kcal} kcal · ${sm.p} g proteína` : k === 'picoteo' ? (esHoy ? 'Lo que tomes entre horas' : 'Lo que tomaste entre horas') : 'Sin registrar'}</div></div>
      <button class="mini ${it.length ? '' : 'l'}" data-add="${k}">${ic('mas', 16)}${it.length ? 'Más' : 'Añadir'}</button></div>
      ${it.map(({ c, i }) => `<div class="plato" data-edc="${i}" role="button" tabindex="0">${c.foto ? `<img src="${c.foto}" alt="">` : `<span class="ph">${ic('comida', 20)}</span>`}<div class="sp"><div class="t3" style="font-size:15px">${esc(c.n)}</div>
        <div class="xs mut" style="margin-top:2px">${c.h ? c.h + ' · ' : ''}${c.kcal} kcal · <span style="color:var(--prot)">P ${c.p}</span> · <span style="color:var(--carb)">C ${c.carb || 0}</span> · <span style="color:var(--grasa)">G ${c.grasa || 0}</span></div>
</div><button class="icono" data-delc="${i}" aria-label="Borrar" style="width:32px;height:32px">${ic('x', 16)}</button></div>`).join('')}</div>`;
  });
  // últimos 7 días
  const dias = Array.from({ length: 7 }, (_, i) => { const d = fdate(hoy()); d.setDate(d.getDate() - 6 + i); return fstr(d); });
  const tot = dias.map(f => sumar((S.comidas || {})[f] || [])), con = tot.filter(t => t.kcal);
  const max = Math.max(o.kcal * 1.25, ...tot.map(t => t.kcal));
  h += `<div class="sec"><span class="t2">Últimos 7 días</span>${con.length ? `<span class="mut">Media ${Math.round(con.reduce((a, t) => a + t.kcal, 0) / con.length)} kcal</span>` : ''}</div>
    <div class="card"><div style="position:relative;height:120px;display:grid;grid-template-columns:repeat(7,1fr);gap:8px;align-items:end">
      <div style="position:absolute;left:0;right:0;bottom:${o.kcal / max * 100}%;border-top:1px dashed var(--ter)"><span class="xs t-ter" style="position:absolute;right:0;top:-16px">${o.kcal}</span></div>
      ${tot.map((t, i) => `<div style="height:${Math.max(t.kcal ? 4 : 0, t.kcal / max * 100)}%;background:${dias[i] === hoy() ? 'var(--s3)' : t.kcal && Math.abs(t.kcal - o.kcal) <= o.kcal * 0.1 ? 'var(--acc)' : 'var(--sec)'};border-radius:6px;opacity:${t.kcal ? 1 : 0}"></div>`).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-top:8px">${dias.map(f => `<div class="xs" style="text-align:center;color:${f === hoy() ? 'var(--txt)' : 'var(--ter)'};font-weight:600">${'DLMXJVS'[fdate(f).getDay()]}</div>`).join('')}</div>
      <div class="row xs mut" style="margin-top:12px;gap:14px"><span><i class="punto" style="background:var(--acc)"></i>En objetivo (±10 %)</span><span><i class="punto" style="background:var(--sec)"></i>Fuera</span></div></div>`;
  h += seccionGasto();
  $('#app').innerHTML = h;
  $$('[data-edc]').forEach(b => b.onclick = e => { if (!e.target.closest('[data-delc]')) editarComida(fc, +b.dataset.edc, vComida); });
  $$('[data-dc]').forEach(b => b.onclick = () => { diaComida = b.dataset.dc; vComida(); scrollTo(0, 0); });
  $$('[data-add]').forEach(b => b.onclick = () => anadirComida(vComida, b.dataset.add, fc));
  $$('[data-delc]').forEach(b => b.onclick = () => { if (confirm('¿Borrar esta comida?')) { S.comidas[fc].splice(+b.dataset.delc, 1); guardar(); vComida(); } });
}
