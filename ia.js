'use strict';
// ================= Entrenador IA =================
// Chat dentro de la app con Claude (o Gemini si la clave es de Google). Ve rutina, series, comentarios,
// composición corporal y comida, y propone cambios concretos que se aplican con un botón.
// Historial: S.chat = [{rol: 'yo'|'ia', txt, cambios?, aplicados?}]. Pesos propuestos: S.proxPeso = {ejId: kg}.

function contextoIA() {
  const o = objetivos(), p = perfil();
  const rutina = S.rutina.map(d => `Día ${d.id} "${d.nombre}": ` + d.ejercicios.map(x => `${x.ej} (${ej(x.ej).nombre}) ${x.s}x${x.r[0]}-${x.r[1]}, descanso ${x.d}s`).join('; ')).join('\n');
  const hist = Object.entries(S.logs).map(([id, l]) => `${id} (${ej(id).nombre}): ` + l.slice(-4).map(x => `${x.fecha}: ${x.sets.map(s => `${s.kg}x${s.reps}`).join(',')}${x.nota ? ` [comentario: ${x.nota}]` : ''}`).join(' | ')).join('\n') || 'sin entrenos aún';
  const cuerpo = (S.cuerpo || []).map(x => `${x.fecha}: ` + CAMPOS.filter(([k]) => x[k] != null).map(([k, n, u]) => `${n} ${x[k]} ${u}`).join(', ')).join('\n') || 'sin pruebas';
  const dias = Object.keys(S.comidas || {}).sort().slice(-7).map(f => { const s = sumar(S.comidas[f]); return `${f}: ${s.kcal} kcal, ${s.p} g proteína`; }).join('\n') || 'sin registros';
  const cat = catalogo().map(e => `${e.id}=${e.nombre} [${e.grupo}, ${e.tipo}]`).join('; ');
  const asist = Object.entries(S.dias).filter(([, x]) => x.estado === 'fui').map(([f]) => f).sort().slice(-12).join(', ') || 'ninguno';
  return `PERFIL: hombre, ${p.edad} años, ${p.altura} cm, ${kg(pesoActual())} kg. Entrena fuerza, objetivo 6-8 reps (top 8), SOLO máquinas, poleas y multipower, NADA de peso libre, NADA de pierna. Sesiones de 1 h - 1 h 15. Le gusta alternar grupos (pecho, tríceps, pecho, tríceps...). En discos y multipower los kg son solo discos, sin la barra.
OBJETIVO NUTRICIÓN: ${o.plan.nombre}, ${o.kcal} kcal y ${o.prot} g proteína al día.
RUTINA (rota A, B, C, D; próximo: día ${proximo().id}):
${rutina}
ÚLTIMAS SESIONES POR EJERCICIO:
${hist}
DÍAS ENTRENADOS RECIENTES: ${asist}
COMPOSICIÓN CORPORAL:
${cuerpo}
COMIDA ÚLTIMOS DÍAS:
${dias}
AJUSTES DE MÁQUINAS: ${JSON.stringify(S.ajustes || {})}
YA APLICADO Y PENDIENTE (no lo vuelvas a proponer): ${pendientesIA()}
CATÁLOGO DE MÁQUINAS DE SU GIMNASIO (usa SOLO estos ids): ${cat}`;
}

const INSTRUCCIONES_IA = `Eres su entrenador personal de fuerza y nutrición. Hablas en español de España, cercano y directo. Nombra los entrenos por su nombre (p. ej. «Pecho y tríceps»), nunca como «día A»; frases cortas (es para leer en el móvil entre series).
Basa tus consejos en sus datos reales: series y reps de cada sesión, tendencia, comentarios, composición y comida. Sé concreto (kg, reps, segundos).
Si propones cambios aplicables en la app, añádelos en "cambios". Tipos permitidos:
- {"tipo":"peso","ej":"id","kg":n}  (peso para su próxima sesión de ese ejercicio; kg de discos sin barra en discos/multipower)
- {"tipo":"series","dia":"A","ej":"id","s":n,"r0":n,"r1":n}
- {"tipo":"descanso","dia":"A","ej":"id","d":segundos}
- {"tipo":"cambiar","dia":"A","ej":"id_actual","por":"id_nuevo"}
- {"tipo":"anadir","dia":"A","ej":"id","s":n,"r0":n,"r1":n,"d":segundos,"pos":indice_desde_0}
- {"tipo":"quitar","dia":"A","ej":"id"}
Cada cambio lleva también "motivo" (frase corta). No propongas peso libre ni pierna. Usa solo ids del catálogo.
Propón SOLO lo necesario: como mucho 3 cambios, y únicamente si sus datos lo justifican claramente. Si algo ya está como debe (la rutina actual ya lo tiene o aparece en "YA APLICADO"), NO lo propongas. Si no hace falta cambiar nada, "cambios": [].
Responde SOLO con JSON válido: {"mensaje":"tu respuesta","cambios":[...]}`;

async function preguntarEntrenador(pregunta) {
  const hist = (S.chat || []).slice(-8).map(m => `${m.rol === 'yo' ? 'ÉL' : 'TÚ'}: ${m.txt}`).join('\n');
  const prompt = `${INSTRUCCIONES_IA}\n\nDATOS:\n${contextoIA()}\n\nCONVERSACIÓN PREVIA:\n${hist || '(ninguna)'}\n\nAHORA ÉL DICE: ${pregunta}`;
  const d = await preguntarIA(prompt, null, 2500);
  return { txt: String(d.mensaje || '').trim() || 'No tengo nada que añadir.', cambios: Array.isArray(d.cambios) ? d.cambios.filter(validoCambio).filter(c => !yaAplicado(c)).slice(0, 3) : [] };
}

const existeEj = id => catalogo().some(e => e.id === id);
function validoCambio(c) {
  if (!c || !c.tipo) return false;
  if (c.tipo === 'peso') return existeEj(c.ej) && +c.kg >= 0;
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return false;
  const tiene = d.ejercicios.some(x => x.ej === c.ej);
  if (c.tipo === 'anadir') return existeEj(c.ej);
  if (c.tipo === 'cambiar') return tiene && existeEj(c.por);
  return tiene && ['series', 'descanso', 'quitar'].includes(c.tipo);
}
function textoCambio(c) {
  const n = id => esc(ej(id).nombre);
  return ({
    peso: () => `${n(c.ej)}: próxima vez <b>${kg(+c.kg)} kg</b>`,
    series: () => `${esc(nombreDia(c.dia))} · ${n(c.ej)}: <b>${c.s} × ${c.r0}-${c.r1}</b>`,
    descanso: () => `${esc(nombreDia(c.dia))} · ${n(c.ej)}: descanso <b>${tdesc(+c.d)}</b>`,
    cambiar: () => `${esc(nombreDia(c.dia))}: ${n(c.ej)} → <b>${n(c.por)}</b>`,
    anadir: () => `${esc(nombreDia(c.dia))}: añadir <b>${n(c.ej)}</b> ${c.s || 3} × ${c.r0 || 6}-${c.r1 || 8}`,
    quitar: () => `${esc(nombreDia(c.dia))}: quitar <b>${n(c.ej)}</b>`,
  })[c.tipo]();
}
function aplicarCambio(c) {
  if (c.tipo === 'peso') { S.proxPeso = S.proxPeso || {}; S.proxPeso[c.ej] = +c.kg; return; }
  const d = S.rutina.find(x => x.id === c.dia), i = d.ejercicios.findIndex(x => x.ej === c.ej);
  if (c.tipo === 'series') Object.assign(d.ejercicios[i], { s: Math.max(1, +c.s || 3), r: [+c.r0 || 6, +c.r1 || 8] });
  if (c.tipo === 'descanso') d.ejercicios[i].d = Math.max(30, +c.d || 90);
  if (c.tipo === 'cambiar') d.ejercicios[i].ej = c.por;
  if (c.tipo === 'quitar') d.ejercicios.splice(i, 1);
  if (c.tipo === 'anadir') d.ejercicios.splice(Math.min(d.ejercicios.length, Math.max(0, c.pos ?? d.ejercicios.length)), 0, { ej: c.ej, s: +c.s || 3, r: [+c.r0 || 6, +c.r1 || 8], d: +c.d || 90 });
}

function abrirEntrenador(preguntaInicial) {
  if (!claveIA()) { hoja(`<div class="t2">Entrenador IA</div><p class="mut" style="margin:8px 0 14px">Primero pega tu clave de la API de Claude en <b>Ajustes → Inteligencia artificial</b>.</p><button class="btn pri" id="irk">Ir a ponerla</button>`, null, sh => { $('#irk', sh).onclick = () => { cerrarHoja(); tab = 'ajustes'; render(); setTimeout(() => { const k = $('#iaClave'); if (k) { k.scrollIntoView({ behavior: 'smooth', block: 'center' }); k.focus(); } }, 200); }; }); return; }
  S.chat = S.chat || [];
  let pensando = false;
  const pintar = () => {
    hoja(`<div class="row"><div class="sp"><div class="eyebrow">Ve tus series, comentarios, cuerpo y comida</div><div class="t2 row" style="margin-top:4px;gap:8px"><span class="lima">${ic('ia', 22)}</span>Entrenador IA</div></div>${S.chat.length ? '<button class="mini" id="chborra">Borrar</button>' : ''}</div>
      <div id="chat" class="chat">${S.chat.slice(-20).map((m, mi) => {
        const idx = S.chat.length - Math.min(20, S.chat.length) + mi;
        return m.rol === 'yo' ? `<div class="msg-yo">${esc(m.txt)}</div>`
          : `<div class="msg-ia">${esc(m.txt)}${(m.cambios || []).length ? `<div style="margin-top:10px;display:flex;flex-direction:column;gap:6px">${m.cambios.map((c, ci) => `<div class="cambio"><div class="sp sm">${textoCambio(c)}${c.motivo ? `<div class="mut xs">${esc(c.motivo)}</div>` : ''}</div>${(m.aplicados || []).includes(ci) ? `<span class="lima xs row" style="gap:4px;font-weight:600">${ic('check', 14)}Hecho</span>` : `<button class="mini l" data-ap="${idx}:${ci}">Aplicar</button>`}</div>`).join('')}${m.cambios.length > 1 && (m.aplicados || []).length < m.cambios.length ? `<button class="mini l" data-todos="${idx}" style="align-self:flex-start;margin-top:2px">Aplicar todos</button>` : ''}</div>` : ''}</div>`;
      }).join('')}${pensando ? '<div class="msg-ia mut">Pensando…</div>' : ''}${!S.chat.length && !pensando ? '<div class="mut sm">Pregúntale lo que quieras. Puede cambiarte pesos, series, descansos o máquinas con un toque.</div>' : ''}</div>
      <div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">${['Revisa mi último entreno', '¿Qué cambiarías de la rutina?', '¿Cómo voy de comida?', 'Hoy voy cansado', 'Me molesta el hombro'].map(q => `<button class="chip" data-q="${q}">${q}</button>`).join('')}</div>
      <div class="row"><input class="campo sp" id="chq" placeholder="Escribe aquí…" ${pensando ? 'disabled' : ''}><button class="icono" id="chok" style="width:48px;height:48px;background:var(--acc);color:var(--on-acc)" aria-label="Enviar" ${pensando ? 'disabled' : ''}>${ic('enviar')}</button></div>`, null, sh => {
      const ch = $('#chat', sh); ch.lastElementChild && ch.lastElementChild.scrollIntoView({ block: 'end' });
      const enviar = async q => {
        if (!q || pensando) return;
        S.chat.push({ rol: 'yo', txt: q }); pensando = true; guardar(); pintar();
        try { const r = await preguntarEntrenador(q); S.chat.push({ rol: 'ia', txt: r.txt, cambios: r.cambios, aplicados: [] }); }
        catch (e) { S.chat.push({ rol: 'ia', txt: 'No he podido responder: ' + (e.message === 'SIN_CLAVE' ? 'falta la clave.' : e.message) }); }
        pensando = false; S.chat = S.chat.slice(-40); guardar(); if ($('.sheet #chat')) pintar();
      };
      $('#chok', sh).onclick = () => enviar($('#chq', sh).value.trim());
      $('#chq', sh).onkeydown = e => { if (e.key === 'Enter') enviar(e.target.value.trim()); };
      $$('[data-q]', sh).forEach(b => b.onclick = () => enviar(b.dataset.q));
      const aplicar = (mi, ci) => { const m = S.chat[mi], c = m.cambios[ci]; if (!validoCambio(c)) { toast('Ese cambio ya no encaja con tu rutina'); return; } aplicarCambio(c); (m.aplicados = m.aplicados || []).push(ci); };
      $$('[data-ap]', sh).forEach(b => b.onclick = () => { const [mi, ci] = b.dataset.ap.split(':').map(Number); aplicar(mi, ci); guardar(); toast('Cambio aplicado'); pintar(); });
      $$('[data-todos]', sh).forEach(b => b.onclick = () => { const mi = +b.dataset.todos; S.chat[mi].cambios.forEach((c, ci) => { if (!(S.chat[mi].aplicados || []).includes(ci)) aplicar(mi, ci); }); guardar(); toast('Cambios aplicados'); pintar(); });
      const bo = $('#chborra', sh); if (bo) bo.onclick = () => { if (confirm('¿Borrar la conversación?')) { S.chat = []; guardar(); pintar(); } };
      if (preguntaInicial) { const q = preguntaInicial; preguntaInicial = null; enviar(q); }
    });
  };
  pintar();
}

// Ajustes de IA (en la pestaña Rutina)
function seccionIA() {
  const k = claveIA(), tipo = k ? (k.startsWith('sk-ant-') ? 'Claude' : 'Gemini') : '';
  return `<div class="sec"><span class="t2">Inteligencia artificial</span></div>
    <div class="card"><div class="t3 row" style="gap:8px">${k ? `<span style="color:var(--ok)">${ic('checkC', 18)}</span>Activada con ${tipo}` : 'Sin activar'}</div>
    <p class="mut sm" style="margin:6px 0 10px">La usan el <b>entrenador IA</b> y las <b>fotos de comida</b>. Pega tu clave de la API de Claude (empieza por sk-ant-). Se guarda solo en este móvil.</p>
    <div class="row"><input class="campo sp" id="iaClave" type="password" autocomplete="off" placeholder="${k ? '•••••• (pega otra para cambiarla)' : 'sk-ant-...'}"><button class="mini l" id="iaOk" style="height:50px">Guardar</button></div>
    ${k ? '<div class="row" style="margin-top:8px"><button class="mini" id="iaTest">Probar</button><button class="mini" id="iaBorra" style="color:var(--rojo)">Quitar clave</button></div>' : ''}</div>`;
}
function cablearIA() {
  const ok = $('#iaOk'); if (!ok) return;
  ok.onclick = () => { const v = $('#iaClave').value.trim(); if (!v) return; try { localStorage.setItem('migym.ia', v); } catch (e) {} toast('Clave guardada'); render(); };
  const bo = $('#iaBorra'); if (bo) bo.onclick = () => { if (confirm('¿Quitar la clave de este móvil?')) { try { localStorage.removeItem('migym.ia'); } catch (e) {} render(); } };
  const te = $('#iaTest'); if (te) te.onclick = async () => { te.textContent = 'Probando…'; try { await preguntarIA('Responde solo con JSON: {"ok":true}', null, 50); toast('Funciona correctamente'); } catch (e) { toast('Error: ' + e.message.slice(0, 60)); } te.textContent = 'Probar'; };
}

// Lo que ya está hecho/pendiente, para que la IA no lo repita
function pendientesIA() {
  const l = [];
  Object.entries(S.proxPeso || {}).forEach(([id, k]) => l.push(`${ej(id).nombre}: próxima vez ${k} kg (pendiente)`));
  (S.chat || []).forEach(m => (m.cambios || []).forEach((c, i) => { if ((m.aplicados || []).includes(i)) l.push(textoCambio(c).replace(/<[^>]+>/g, '') + ' (aplicado)'); }));
  return l.slice(-25).join('; ') || 'nada';
}
// ¿El cambio ya coincide con lo que tiene? (entonces no se muestra)
function yaAplicado(c) {
  if (c.tipo === 'peso') return (S.proxPeso || {})[c.ej] === +c.kg;
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return false;
  const x = d.ejercicios.find(e => e.ej === c.ej);
  if (c.tipo === 'series') return !!x && x.s === +c.s && x.r[0] === +c.r0 && x.r[1] === +c.r1;
  if (c.tipo === 'descanso') return !!x && x.d === +c.d;
  if (c.tipo === 'cambiar') return !x && d.ejercicios.some(e => e.ej === c.por);
  if (c.tipo === 'anadir') return d.ejercicios.some(e => e.ej === c.ej);
  return false;
}
