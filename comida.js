'use strict';
// ================= Comida =================
// Foto (o descripción) -> IA -> kcal y macros -> se suma al día. Pantalla propia + hoja rápida desde Inicio.

function barrasMacros(s, o) {
  const f = (n, v, max, col, u) => `<div><div class="row xs"><span class="sp mut">${n}</span><b>${Math.round(v)}</b><span class="mut">/ ${max} ${u}</span></div>${barra(v, max, col)}</div>`;
  return `<div style="display:grid;gap:10px">${f('Calorías', s.kcal, o.kcal, 'var(--lima)', 'kcal')}${f('Proteína', s.p, o.prot, '#7cc6ff', 'g')}${f('Carbohidratos', s.c, o.carb, '#ffb547', 'g')}${f('Grasa', s.g, o.grasa, '#ff7ab6', 'g')}</div>`;
}

// Pide a la IA y pinta el resultado editable en `res`; al guardar llama a `despues`.
async function analizarComida(res, file, texto, despues) {
  res.innerHTML = `<div class="card" style="margin-top:14px;text-align:center"><div class="t3">Analizando…</div><div class="mut sm">Unos segundos</div></div>`;
  try {
    const f = file ? await prepararFoto(file) : null;
    const d = await preguntarIA(promptComida(texto), f && f.b64);
    const n = v => Math.round(+v || 0);
    res.innerHTML = `<div class="card" style="margin-top:14px">${f ? `<img src="${f.mini}" style="width:100%;max-height:200px;object-fit:cover;border-radius:14px;margin-bottom:10px">` : ''}
      <div class="t3">${esc(d.nombre || 'Comida')}</div>
      <div class="lista" style="margin-top:6px">${(d.platos || []).map(p => `<div class="it" style="padding:6px 0"><span class="sp sm">${esc(p.nombre)} <span class="mut">${esc(p.cantidad || '')}</span></span><span class="mut xs">${n(p.kcal)} kcal · ${n(p.prot)} g</span></div>`).join('')}</div>
      <div class="row" style="margin-top:10px;gap:8px"><label class="sp mut xs">kcal<input class="campo" data-r="kcal" type="number" value="${n(d.kcal)}"></label><label class="sp mut xs">Proteína (g)<input class="campo" data-r="p" type="number" value="${n(d.prot)}"></label></div>
      <div class="row" style="margin-top:8px;gap:8px"><label class="sp mut xs">Carbohidratos (g)<input class="campo" data-r="carb" type="number" value="${n(d.carb)}"></label><label class="sp mut xs">Grasa (g)<input class="campo" data-r="grasa" type="number" value="${n(d.grasa)}"></label></div>
      <div class="mut xs" style="margin-top:6px">Corrige los números si ves algo raro.</div>
      ${d.consejo ? `<div class="consejo">${SVG.rayo}<span>${esc(d.consejo)}</span></div>` : ''}
      <div class="row" style="margin-top:12px;gap:8px"><button class="btn pri sp" data-r="ok">Guardar</button><button class="btn sp" data-r="no" style="margin:0">Descartar</button></div></div>`;
    const v = k => +res.querySelector(`[data-r="${k}"]`).value || 0;
    res.querySelector('[data-r="ok"]').onclick = () => {
      S.comidas = S.comidas || {};
      (S.comidas[hoy()] = S.comidas[hoy()] || []).push({ n: d.nombre || 'Comida', kcal: v('kcal'), p: v('p'), carb: v('carb'), grasa: v('grasa'), foto: f && f.mini, consejo: d.consejo || '', h: new Date().toTimeString().slice(0, 5) });
      guardar(); toast(`+${v('kcal')} kcal · +${v('p')} g proteína`); despues && despues();
    };
    res.querySelector('[data-r="no"]').onclick = () => { res.innerHTML = ''; };
  } catch (e) {
    res.innerHTML = `<div class="card" style="margin-top:14px"><div class="t3" style="color:var(--rojo)">No se pudo analizar</div><div class="mut sm">${esc(e.message === 'SIN_CLAVE' ? 'Falta la clave de la IA (Rutina → Inteligencia artificial).' : e.message)}</div></div>`;
  }
}

function controlesFoto(idp) {
  if (!claveIA()) return `<div class="card" style="box-shadow:inset 0 0 0 1.5px var(--lima)"><div class="t3">Falta activar la IA</div><p class="mut sm" style="margin:6px 0 0">Pega tu clave de la API de Claude en <b>Rutina → Inteligencia artificial</b>.</p></div>`;
  return `<div class="row" style="gap:8px"><label class="btn pri sp" style="cursor:pointer">📷 Foto<input type="file" accept="image/*" capture="environment" id="${idp}f" hidden></label><label class="btn sp" style="cursor:pointer;margin:0">🖼️ Galería<input type="file" accept="image/*" id="${idp}g" hidden></label></div>
    <div class="row" style="margin-top:8px"><input class="campo sp" id="${idp}t" placeholder="O descríbelo: macarrones con atún y un yogur"><button class="mini l" id="${idp}ok" style="height:50px">Analizar</button></div>`;
}
function cablearFoto(raiz, idp, res, despues) {
  [idp + 'f', idp + 'g'].forEach(id => { const i = $('#' + id, raiz); if (i) i.onchange = () => i.files[0] && analizarComida(res, i.files[0], '', despues); });
  const b = $('#' + idp + 'ok', raiz); if (b) b.onclick = () => { const t = $('#' + idp + 't', raiz).value.trim(); if (t) analizarComida(res, null, t, despues); };
}
function listaComidas(l, borrable) {
  return `<div class="lista">${l.map((x, i) => `<div class="it" style="align-items:flex-start">${x.foto ? `<img src="${x.foto}" style="width:56px;height:56px;border-radius:14px;object-fit:cover;flex:none">` : '<div class="foto" style="width:56px;height:56px;display:grid;place-items:center;font-size:22px">🍽️</div>'}
    <div class="sp"><div class="t3" style="font-size:14px">${esc(x.n)}</div><div class="mut xs">${x.h ? x.h + ' · ' : ''}${x.kcal} kcal · P ${x.p} · C ${x.carb || 0} · G ${x.grasa || 0}</div>${x.consejo ? `<div class="xs" style="margin-top:4px;color:#cfcfd6">💡 ${esc(x.consejo)}</div>` : ''}</div>
    ${borrable ? `<button class="icono" data-delc="${i}" style="width:32px;height:32px;color:var(--rojo);flex:none">✕</button>` : ''}</div>`).join('')}</div>`;
}

// Hoja rápida (desde Inicio)
function anadirComida(luego) {
  hoja(`<div class="t2" style="margin-bottom:12px">Añadir comida</div>${controlesFoto('hq')}<div id="hqres"></div>`, luego, sh => cablearFoto(sh, 'hq', $('#hqres', sh), () => { cerrarHoja(); }));
}

// Pestaña Comida
function vComida() {
  const o = objetivos(), l = comidasHoy(), s = sumar(l);
  let h = cabecera('Nutrición · ' + o.plan.nombre.toLowerCase(), 'Comida');
  h += `<div class="card"><div class="row" style="align-items:flex-end;margin-bottom:12px"><div class="sp"><div class="mut xs">TE QUEDAN HOY</div><div class="peso" style="text-align:left;font-size:40px">${Math.max(0, o.kcal - s.kcal)}<small>kcal</small></div></div><div class="mut sm" style="text-align:right">${Math.max(0, o.prot - s.p)} g de<br>proteína</div></div>${barrasMacros(s, o)}
    <div class="sm" style="margin-top:12px">${consejoComida(s, o)}</div></div>
    <div class="sec"><span class="t2">Añadir</span></div>${controlesFoto('cq')}<div id="cqres"></div>
    <div class="sec"><span class="t2">Hoy</span><span class="mut sm">${l.length} comidas</span></div>${l.length ? `<div class="card" style="padding:4px 14px">${listaComidas(l, true)}</div>` : '<div class="mut sm">Aún nada. Haz una foto a tu próxima comida.</div>'}`;
  // últimos 7 días
  const dias = Array.from({ length: 7 }, (_, i) => { const d = fdate(hoy()); d.setDate(d.getDate() - 6 + i); return fstr(d); });
  const tot = dias.map(f => sumar((S.comidas || {})[f] || []));
  const max = Math.max(o.kcal * 1.2, ...tot.map(t => t.kcal));
  const con = tot.filter(t => t.kcal);
  h += `<div class="sec"><span class="t2">Últimos 7 días</span>${con.length ? `<span class="mut sm">media ${Math.round(con.reduce((a, t) => a + t.kcal, 0) / con.length)} kcal · ${Math.round(con.reduce((a, t) => a + t.p, 0) / con.length)} g prot.</span>` : ''}</div>
    <div class="card"><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:120px;position:relative">
    <div style="position:absolute;left:0;right:0;bottom:${o.kcal / max * 100}%;border-top:1px dashed var(--mut2)"></div>
    ${tot.map((t, i) => `<div style="display:flex;flex-direction:column;justify-content:flex-end;height:100%"><div style="height:${t.kcal / max * 100}%;min-height:${t.kcal ? 4 : 0}px;background:${t.kcal && Math.abs(t.kcal - o.kcal) <= o.kcal * 0.1 ? 'var(--lima)' : 'var(--s3)'};border-radius:6px"></div></div>`).join('')}</div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:6px">${dias.map(f => `<div class="xs mut" style="text-align:center">${'DLMXJVS'[fdate(f).getDay()]}</div>`).join('')}</div>
    <div class="mut xs" style="margin-top:8px">Línea: tu objetivo de ${o.kcal} kcal. En verde, los días que lo clavaste (±10 %).</div></div>
    <button class="card row" id="iaComida" style="width:100%;text-align:left;margin-top:12px"><span style="font-size:24px">🤖</span><div class="sp"><div class="t3">¿Cómo voy de comida?</div><div class="mut sm">El entrenador IA revisa tu semana y te dice qué ajustar</div></div></button>`;
  $('#app').innerHTML = h;
  cablearFoto(document, 'cq', $('#cqres'), vComida);
  $$('[data-delc]').forEach(b => b.onclick = () => { if (confirm('¿Borrar esta comida?')) { S.comidas[hoy()].splice(+b.dataset.delc, 1); guardar(); vComida(); } });
  $('#iaComida').onclick = () => abrirEntrenador('¿Cómo voy de comida esta semana? Dime qué ajustar sin cambiarme la dieta.');
}
