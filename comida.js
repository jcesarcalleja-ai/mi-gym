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

function resumenMacros(s, o, tam = 124) {
  const quedan = Math.max(0, o.kcal - s.kcal);
  return `<div class="row" style="gap:20px;align-items:center">${anillo(s.kcal, o.kcal, tam, 11, 'var(--acc)', `<b>${quedan}</b><span>kcal quedan</span>`)}
    <div class="sp">${macro('Proteína', s.p, o.prot, 'var(--prot)')}${macro('Carbohidratos', s.c, o.carb, 'var(--carb)')}${macro('Grasa', s.g, o.grasa, 'var(--grasa)')}</div></div>`;
}

// Pide a la IA y pinta el resultado editable en `res`; al guardar llama a `despues`.
async function analizarComida(res, file, texto, despues, momento) {
  res.innerHTML = `<div class="card" style="margin-top:16px;text-align:center;padding:24px"><div class="t3">Analizando…</div><div class="mut sm" style="margin-top:4px">Calculando calorías y macros</div></div>`;
  try {
    const f = file ? await prepararFoto(file) : null;
    const d = await preguntarIA(promptComida(texto), f && f.b64);
    const n = v => Math.round(+v || 0);
    res.innerHTML = `<div class="card" style="margin-top:16px">${f ? `<img src="${f.mini}" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:var(--r-m);margin-bottom:12px">` : ''}
      <div class="t3">${esc(d.nombre || 'Comida')}</div>
      <div class="lista" style="margin-top:4px">${(d.platos || []).map(p => `<div class="it" style="padding:8px 0"><span class="sp sm">${esc(p.nombre)} <span class="t-ter">${esc(p.cantidad || '')}</span></span><span class="mut xs">${n(p.kcal)} kcal</span></div>`).join('')}</div>
      <div class="grid-ej" style="margin-top:12px"><label class="xs mut">Calorías<input class="campo" data-r="kcal" type="number" inputmode="numeric" value="${n(d.kcal)}"></label><label class="xs mut">Proteína (g)<input class="campo" data-r="p" type="number" inputmode="numeric" value="${n(d.prot)}"></label>
      <label class="xs mut">Carbohidratos (g)<input class="campo" data-r="carb" type="number" inputmode="numeric" value="${n(d.carb)}"></label><label class="xs mut">Grasa (g)<input class="campo" data-r="grasa" type="number" inputmode="numeric" value="${n(d.grasa)}"></label></div>
      ${d.consejo ? `<div class="consejo">${ic('idea', 16)}<span>${esc(d.consejo)}</span></div>` : ''}
      <div class="row" style="margin-top:14px;gap:8px"><button class="btn sp" data-r="no">Descartar</button><button class="btn pri sp" data-r="ok" style="margin:0">Guardar en ${nombreMomento(momento).toLowerCase()}</button></div></div>`;
    const v = k => +res.querySelector(`[data-r="${k}"]`).value || 0;
    res.querySelector('[data-r="ok"]').onclick = () => {
      S.comidas = S.comidas || {};
      (S.comidas[hoy()] = S.comidas[hoy()] || []).push({ n: d.nombre || 'Comida', t: momento, kcal: v('kcal'), p: v('p'), carb: v('carb'), grasa: v('grasa'), foto: f && f.mini, consejo: d.consejo || '', h: new Date().toTimeString().slice(0, 5) });
      guardar(); toast(`${nombreMomento(momento)}: +${v('kcal')} kcal`); despues && despues();
    };
    res.querySelector('[data-r="no"]').onclick = () => { res.innerHTML = ''; };
  } catch (e) {
    res.innerHTML = `<div class="card" style="margin-top:16px"><div class="t3" style="color:var(--mal)">No se pudo analizar</div><div class="mut sm" style="margin-top:4px">${esc(e.message === 'SIN_CLAVE' ? 'Falta la clave de la IA: ponla en Ajustes → Inteligencia artificial.' : e.message)}</div></div>`;
  }
}

// Hoja para añadir comida a un momento (se puede cambiar el momento arriba)
function anadirComida(luego, momento) {
  let t = momento || momentoPorHora();
  const pintar = () => {
    if (!claveIA()) { hoja(`<div class="t2">Añadir comida</div><p class="mut" style="margin:8px 0 16px">Para analizar fotos hace falta tu clave de la API de Claude.</p><button class="btn pri" id="irk">Ponerla en Ajustes</button>`, luego, sh => { $('#irk', sh).onclick = () => { cerrarHoja(); tab = 'ajustes'; render(); }; }); return; }
    hoja(`<div class="t2" style="margin-bottom:14px">Añadir comida</div>
      <div class="tabs">${MOMENTOS.map(([k, n]) => `<button class="${k === t ? 'on' : ''}" data-m="${k}">${n}</button>`).join('')}</div>
      <div class="row" style="gap:8px"><label class="btn pri sp" style="cursor:pointer">${ic('camara')}Hacer foto<input type="file" accept="image/*" capture="environment" id="cf" hidden></label>
      <label class="btn sp" style="cursor:pointer;margin:0">${ic('galeria')}Galería<input type="file" accept="image/*" id="cg" hidden></label></div>
      <div class="row" style="margin-top:10px;gap:8px"><input class="campo sp" id="ct" placeholder="O descríbelo: dos huevos y una tostada"><button class="icono" id="ctok" style="width:48px;height:48px;background:var(--acc);color:var(--on-acc)" aria-label="Analizar">${ic('enviar')}</button></div>
      <div id="cres"></div>`, luego, sh => {
      $$('[data-m]', sh).forEach(b => b.onclick = () => { t = b.dataset.m; $$('[data-m]', sh).forEach(x => x.classList.toggle('on', x === b)); $('#cres', sh).querySelector('[data-r="ok"]') && ($('#cres', sh).querySelector('[data-r="ok"]').textContent = 'Guardar en ' + nombreMomento(t).toLowerCase()); });
      const res = $('#cres', sh), fin = () => cerrarHoja();
      ['#cf', '#cg'].forEach(id => { const i = $(id, sh); i.onchange = () => i.files[0] && analizarComida(res, i.files[0], '', fin, t); });
      const go = () => { const x = $('#ct', sh).value.trim(); if (x) analizarComida(res, null, x, fin, t); };
      $('#ctok', sh).onclick = go; $('#ct', sh).onkeydown = e => { if (e.key === 'Enter') go(); };
    });
  };
  pintar();
}

// Pestaña Comida
function vComida() {
  const o = objetivos(), l = comidasHoy(), s = sumar(l);
  let h = cabecera('Nutrición · ' + o.plan.nombre, 'Comida');
  h += `<div class="card">${resumenMacros(s, o)}<div class="consejo" style="margin-top:16px">${ic('idea', 16)}<span>${consejoComida(s, o)}</span></div></div>`;
  MOMENTOS.forEach(([k, n, icono]) => {
    const it = l.map((c, i) => ({ c, i })).filter(x => momentoDe(x.c) === k), sm = sumar(it.map(x => x.c));
    h += `<div class="momento" style="margin-top:12px"><div class="momento-h"><span class="icono">${ic(icono, 18)}</span><div class="sp"><div class="t3">${n}</div><div class="mut xs">${it.length ? `${sm.kcal} kcal · ${sm.p} g proteína` : k === 'picoteo' ? 'Lo que tomes entre horas' : 'Sin registrar'}</div></div>
      <button class="mini ${it.length ? '' : 'l'}" data-add="${k}">${ic('mas', 16)}${it.length ? 'Más' : 'Añadir'}</button></div>
      ${it.map(({ c, i }) => `<div class="plato">${c.foto ? `<img src="${c.foto}" alt="">` : `<span class="ph">${ic('comida', 20)}</span>`}<div class="sp"><div class="t3" style="font-size:15px">${esc(c.n)}</div>
        <div class="xs mut" style="margin-top:2px">${c.h ? c.h + ' · ' : ''}${c.kcal} kcal · <span style="color:var(--prot)">P ${c.p}</span> · <span style="color:var(--carb)">C ${c.carb || 0}</span> · <span style="color:var(--grasa)">G ${c.grasa || 0}</span></div>
        ${c.consejo ? `<div class="xs" style="margin-top:6px;color:var(--sec)">${esc(c.consejo)}</div>` : ''}</div><button class="icono" data-delc="${i}" aria-label="Borrar" style="width:32px;height:32px">${ic('x', 16)}</button></div>`).join('')}</div>`;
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
  $('#app').innerHTML = h;
  $$('[data-add]').forEach(b => b.onclick = () => anadirComida(vComida, b.dataset.add));
  $$('[data-delc]').forEach(b => b.onclick = () => { if (confirm('¿Borrar esta comida?')) { S.comidas[hoy()].splice(+b.dataset.delc, 1); guardar(); vComida(); } });
}
