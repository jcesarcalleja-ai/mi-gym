'use strict';
// ================= Entreno de un día (ver y editar) =================
// Misma pantalla que durante el entreno, en solo lectura; con "Editar" se pueden corregir kg, reps, series y notas.
// Se abre desde el calendario, Inicio o Entreno. Estado: vista = { fecha, volver, editando, items }.
let vista = null;

function itemsDeFecha(f) {
  const d = S.dias[f] || {}, orden = ((diaRutina(d.rutina) || {}).ejercicios || []).map(x => x.ej);
  return Object.entries(S.logs).map(([id, l]) => ({ ej: id, log: l.find(x => x.fecha === f) })).filter(x => x.log)
    .sort((a, b) => (a.log.orden || 50 + (orden.indexOf(a.ej) + 1 || 49)) - (b.log.orden || 50 + (orden.indexOf(b.ej) + 1 || 49)))
    .map(x => ({ ej: x.ej, nota: x.log.nota || '', sets: x.log.sets.map(s => ({ ...s })) }));
}
function abrirSesion(f, volver) {
  vista = { fecha: f, volver: volver || tab, editando: false, items: itemsDeFecha(f) };
  cerrarHoja(); tab = 'sesion'; render(); scrollTo(0, 0);
}

function vSesion() {
  if (!vista) { tab = 'inicio'; return render(); }
  const f = vista.fecha, d = S.dias[f] || {}, r = diaRutina(d.rutina), ed = vista.editando, its = vista.items;
  const series = its.reduce((a, it) => a + it.sets.length, 0), vol = its.reduce((a, it) => a + it.sets.reduce((x, s) => x + (+s.kg || 0) * (+s.reps || 0), 0), 0);
  const fd = fdate(f), fCorta = `${DIAS[fd.getDay()].slice(0, 3)} ${fd.getDate()} ${MESES[fd.getMonth()].slice(0, 3)}`;
  let h = `<div class="top ses-top"><div class="row"><button class="icono" id="sesVolver" aria-label="Volver">${ic('izq', 18)}</button><div class="sp eyebrow">${fCorta}</div>
      ${ed ? `<button class="ses-txt" id="sesCancel">Cancelar</button><button class="ses-txt lima" id="sesGuardar">Guardar</button>` : `<button class="mini" id="sesEditar">${ic('ajustes', 14)}Editar</button>`}</div>
    <div class="t2 ses-nom">${esc(r ? r.nombre : 'Entreno')}</div>
    <div class="row mut xs" style="gap:14px;margin-top:4px"><span>${series} ${series === 1 ? 'serie' : 'series'}</span><span>${miles(vol)} kg movidos</span>${d.min != null ? `<span>${durMin(d.min)} min</span>` : ''}</div></div>`;
  if (!its.length) h += vacio('pesa', 'Sin series guardadas', 'Este día está marcado como entrenado, pero no tiene ejercicios apuntados.', 'Volver', 'sesVacio');
  its.forEach((it, i) => {
    const e = ej(it.ej), ant = (S.logs[it.ej] || []).filter(x => x.fecha < f).slice(-1)[0];
    h += `<div class="ej hecho"><div class="cab" data-info="${esc(it.ej)}">${foto(it.ej, 'g')}<div class="sp"><div class="t3">${esc(e.nombre)}</div>
        <div class="mut sm" style="margin-top:2px">${it.sets.length} ${it.sets.length === 1 ? 'serie' : 'series'} · ${e.asistida && it.sets.length ? `mín ${kg(Math.min(...it.sets.map(s => +s.kg || 0)))} kg de ayuda` : `máx ${kg(Math.max(0, ...it.sets.map(s => +s.kg || 0)))} kg`}</div></div></div>
      ${ed ? `<div class="barra-acc"><button data-snota="${i}" class="${it.nota ? 'on' : ''}">${ic('nota', 16)}Nota</button><button data-squitar="${i}" style="color:var(--mal)">${ic('basura', 16)}Quitar</button></div>` : ''}
      ${it.nota ? `<div class="xs mut" style="margin-top:10px">«${esc(it.nota)}»</div>` : ''}
      <div class="tabla"><div class="h">Serie</div><div class="h">Anterior</div><div class="h">Kg</div><div class="h">Reps</div><div></div>
      ${it.sets.map((s, j) => `<div class="n">${j + 1}</div><div class="ant">${ant && ant.sets[j] ? `${kg(ant.sets[j].kg)}×${esc(ant.sets[j].reps)}` : '—'}</div>
        <div class="ok"><input type="text" inputmode="decimal" autocomplete="off" value="${esc(verNum(s.kg))}" data-si="${i}" data-sj="${j}" data-sk="kg" ${ed ? '' : 'readonly tabindex="-1"'}></div>
        <div class="ok"><input type="number" inputmode="numeric" value="${esc(s.reps)}" data-si="${i}" data-sj="${j}" data-sk="reps" ${ed ? '' : 'readonly tabindex="-1"'}></div>
        ${ed ? `<button class="chk" data-sdel="${i}:${j}" aria-label="Borrar serie" style="color:var(--mal)">${ic('x', 18)}</button>` : `<span class="chk on">${ic('check', 20)}</span>`}`).join('')}</div>
      ${ed ? `<div class="acciones"><button class="mini" data-sadd="${i}">${ic('mas', 14)}Serie</button></div>` : ''}</div>`;
  });
  if (!ed && its.length) h += `<button class="ses-rev" id="sesRev"><span class="ses-rev-ic">${ic('ia', 20)}</span><span class="sp"><span class="t4">Revisión del entrenador</span><span class="xs mut">Pídele qué cambiar para la próxima</span></span>${ic('der', 18)}</button>`;
  $('#app').innerHTML = h;
  if ($('#sesVacio')) $('#sesVacio').onclick = () => $('#sesVolver').click();
  $('#sesVolver').onclick = () => { const v = vista.volver; vista = null; tab = v === 'sesion' ? 'inicio' : v; render(); scrollTo(0, 0); };
  $$('[data-info]').forEach(b => b.onclick = () => ficha(b.dataset.info));
  if (!ed) {
    $('#sesEditar').onclick = () => { vista.editando = true; vista.items = itemsDeFecha(f); vSesion(); };
    const rv = $('#sesRev'); if (rv) rv.onclick = () => revision(f, d.rutina, its.map(x => ({ ej: x.ej, s: x.sets.length, r: [6, 8] })));
    return;
  }
  $$('input[data-sk]').forEach(inp => inp.oninput = () => { its[inp.dataset.si].sets[inp.dataset.sj][inp.dataset.sk] = leerNum(inp.value); });
  $$('[data-sdel]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.sdel.split(':').map(Number); its[i].sets.splice(j, 1); vSesion(); });
  $$('[data-sadd]').forEach(b => b.onclick = () => { const it = its[+b.dataset.sadd], l = it.sets[it.sets.length - 1]; it.sets.push({ kg: l ? l.kg : '', reps: l ? l.reps : 8 }); vSesion(); });
  $$('[data-squitar]').forEach(b => b.onclick = async () => { if (await confirmar('¿Quitar este ejercicio de este día?', '', 'Quitar')) { its.splice(+b.dataset.squitar, 1); vSesion(); } });
  $$('[data-snota]').forEach(b => b.onclick = () => {
    const it = its[+b.dataset.snota];
    hoja(`<div class="t2" style="margin-bottom:12px">Nota · ${esc(ej(it.ej).nombre)}</div><textarea class="campo" id="snt" rows="4">${esc(it.nota)}</textarea><button class="btn pri" id="sntok" style="margin-top:12px">Guardar nota</button>`, null, sh => {
      $('#sntok', sh).onclick = () => { it.nota = $('#snt', sh).value.trim(); cerrarHoja(); vSesion(); };
    });
  });
  $('#sesCancel').onclick = () => { vista.editando = false; vista.items = itemsDeFecha(f); vSesion(); };
  $('#sesGuardar').onclick = () => {
    const ids = new Set(its.map(x => x.ej));
    // quita del historial lo que se ha borrado de este día
    Object.keys(S.logs).forEach(id => { if (!ids.has(id)) S.logs[id] = S.logs[id].filter(x => x.fecha !== f); });
    let series = 0, volumen = 0;
    its.forEach(it => {
      const sets = it.sets.filter(s => s.kg !== '' && +s.reps > 0).map(s => ({ ...s, kg: +s.kg, reps: +s.reps }));
      const antes = (S.logs[it.ej] || []).find(x => x.fecha === f); // hora, orden y lo que no se edita se conserva
      const l = S.logs[it.ej] = (S.logs[it.ej] || []).filter(x => x.fecha !== f);
      if (sets.length) { const reg = { ...antes, fecha: f, sets, nota: it.nota }; if (!it.nota) delete reg.nota; l.push(reg); l.sort((a, b) => a.fecha < b.fecha ? -1 : 1); }
      series += sets.length; volumen += sets.reduce((x, s) => x + s.kg * s.reps, 0);
    });
    S.dias[f] = Object.assign(S.dias[f] || { estado: 'fui' }, { series, volumen: Math.round(volumen) });
    guardar(); vista.editando = false; vista.items = itemsDeFecha(f); toast('Entreno actualizado'); vSesion();
  };
}

// Franja fija "Entreno en curso" encima de la barra de abajo cuando estás en otra pestaña (con el descanso en directo)
function franjaEnCurso() {
  let el = $('#encurso');
  if (!S.activa || tab === 'hoy') { if (el) el.remove(); return; }
  const a = S.activa, tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
  const r = tEnd ? Math.max(0, Math.ceil((tEnd - Date.now()) / 1000)) : -1;
  if (!el) { el = document.createElement('button'); el.id = 'encurso'; document.body.appendChild(el); }
  el.innerHTML = `${anillo(he, tot, 44, 4, 'var(--acc)', `<b>${he}</b>`)}<div class="sp"><div class="t4">${esc(nombreDia(a.rutina))}</div><div class="xs mut"><span id="ecT">${r > 0 ? `Descanso ${mmss(r)}` : r === 0 ? '¡Siguiente serie!' : `${he} de ${tot} series`}</span></div></div><span class="ec-ir">Seguir${ic('der', 16)}</span>`;
  el.onclick = () => { tab = 'hoy'; render(); scrollTo(0, 0); };
}
