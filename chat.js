'use strict';
// ================= Chat con el entrenador =================
// Conversación de verdad: mensajes con roles, respuesta en directo (streaming) y MEMORIA PERMANENTE.
// - S.memoria: hechos que el entrenador decide recordar (no se borran al borrar el chat).
// - S.cambiosHechos: historial de cambios aceptados (tampoco se borra).
// - S.chat: la conversación actual (se puede empezar una nueva).

const MAX_MEMORIA = 80;
const idChat = () => S.chatId || (S.chatId = 'c' + Date.now());
const fechaCorta = () => hoy();

function promptSistema() {
  const mem = (S.memoria || []).map(m => `- (${m.f}) ${m.t}`).join('\n') || '- (vacía)';
  const hechos = (S.cambiosHechos || []).slice(-40).map(c => `- (${c.f}) ${c.t}`).join('\n') || '- ninguno';
  return `Eres el entrenador personal de fuerza y nutrición del usuario, dentro de su app de gimnasio. Hablas como en un chat: español de España, cercano, directo y natural, sin rodeos ni relleno. Respuestas cortas (se leen en el móvil, a veces entre series); usa **negrita** y listas con "- " solo cuando ayuden.
Nombra los entrenos por su nombre (p. ej. «Pecho y tríceps»), nunca «día A».
Basa todo en sus datos reales (abajo). Sé concreto: kg, reps, segundos, gramos.
Si está entrenando ahora mismo, contesta en 1-3 frases como un entrenador a pie de máquina: mantener, bajar o subir peso (cuánto) para la serie siguiente, y propón el cambio "ahora_" correspondiente para que lo aplique con un toque.

TU MEMORIA PERMANENTE sobre él (lo que te ha contado en otras conversaciones; tenlo siempre en cuenta):
${mem}

CAMBIOS QUE YA LE PROPUSISTE Y ACEPTÓ (no los repitas):
${hechos}

FOTOS: puede mandarte fotos (una máquina del gimnasio, su ajuste o la pegatina, un plato o etiqueta, su físico, una captura…). Míralas con atención y úsalas: si es una máquina, dile cuál es del catálogo (id) o que no está; si es comida, estima kcal y proteína.

DATOS ACTUALES:
${contextoIA()}

FORMATO DE RESPUESTA
Escribe tu respuesta normal. Después, SOLO si hace falta, añade al final estos bloques (él no los ve tal cual):
<cambios>[ ... ]</cambios>  → cambios aplicables en la app: todos los que hagan falta (sin límite), pero solo los que sus datos justifiquen. Nunca repitas uno ya aceptado o que la rutina ya tenga. Tipos:
  {"tipo":"peso","ej":"id","kg":n,"motivo":"..."}  (peso para su próxima sesión; en discos/multipower solo discos, sin barra)
  {"tipo":"series","dia":"A","ej":"id","s":n,"r0":n,"r1":n,"motivo":"..."}
  {"tipo":"descanso","dia":"A","ej":"id","d":segundos,"motivo":"..."}
  {"tipo":"cambiar","dia":"A","ej":"id_actual","por":"id_nuevo","motivo":"..."}
  {"tipo":"anadir","dia":"A","ej":"id","s":n,"r0":n,"r1":n,"d":segundos,"pos":indice,"motivo":"..."}
  {"tipo":"quitar","dia":"A","ej":"id","motivo":"..."}
  {"tipo":"dias_gym","dias":[0,1,3,4],"motivo":"..."}  (días FIJOS de gym cada semana; 0=lunes … 6=domingo; p. ej. "los domingos descanso" → quita el 6)
  {"tipo":"descansar","fecha":"AAAA-MM-DD","motivo":"..."}  (descanso solo ESE día concreto: "este martes no voy", "mañana descanso"; ese entreno pasa a su siguiente día de gym)
  {"tipo":"entrenar","fecha":"AAAA-MM-DD","motivo":"..."}  (entrenar ese día concreto aunque no sea de sus días fijos)
  (Si no queda claro si es para siempre o solo esa semana, pregúntaselo antes de proponer. Mira HOY y los próximos días en los DATOS para calcular la fecha.)
  {"tipo":"objetivo","modo":"definicion|recomposicion|volumen","kcal":n_opcional,"motivo":"..."}  (objetivo de comida; kcal solo si quieres fijar una cifra concreta)
  SI ESTÁ ENTRENANDO AHORA (ver ENTRENO EN CURSO) y lo que pide es para la sesión de hoy, usa estos (cambian solo el entreno en curso, no el plan):
  {"tipo":"ahora_peso","ej":"id","kg":n,"motivo":"..."}   (peso para las series que le quedan de ese ejercicio)
  {"tipo":"ahora_series","ej":"id","s":n,"motivo":"..."}  (total de series de ese ejercicio hoy)
  {"tipo":"ahora_cambiar","ej":"id","por":"id_nuevo","motivo":"..."}  (máquina ocupada, molestia…; solo si aún no empezó ese ejercicio)
  {"tipo":"ahora_quitar","ej":"id","motivo":"..."}
  ("dia" es el id interno del entreno; usa solo ids del catálogo; nada de peso libre ni pierna; evita los de tipo Discos.)
<recordar>["...", "..."]</recordar>  → hechos NUEVOS y duraderos que debas recordar para siempre: molestias o lesiones, preferencias, objetivos, decisiones, horarios, gustos de comida, cosas que no tiene su gimnasio… Frases cortas en tercera persona. No guardes lo que ya está en tu memoria ni cosas pasajeras.`;
}

// Historial de la conversación en formato de mensajes (las propuestas viajan como texto para que las recuerde)
// Fotos del mensaje que se está enviando (a buena resolución; en el historial solo se guardan miniaturas)
let fotosEnvio = [], adjuntos = [], errorChat = '';
const esFallo = m => m && m.rol === 'ia' && /^No he podido responder/.test(m.txt || '');
function limpiarFallidos(l) {
  const r = [];
  l.forEach(m => { if (esFallo(m)) { if (r.length && r[r.length - 1].rol === 'yo') r.pop(); } else r.push(m); });
  return r;
}
// Reduce una foto ya preparada (base64) a un lado máximo menor, para un reintento más ligero
function reducirFoto(b64, max) {
  return new Promise(ok => { const i = new Image(); i.onload = () => { const e = Math.min(1, max / Math.max(i.width, i.height)), cv = document.createElement('canvas'); cv.width = Math.round(i.width * e); cv.height = Math.round(i.height * e); cv.getContext('2d').drawImage(i, 0, 0, cv.width, cv.height); ok(cv.toDataURL('image/jpeg', 0.7).split(',')[1]); }; i.onerror = () => ok(b64); i.src = 'data:image/jpeg;base64,' + b64; });
}
function mensajesAPI() {
  const l = (S.chat || []).slice(-24);
  return l.map((m, i) => ({
    role: m.rol === 'yo' ? 'user' : 'assistant',
    content: m.rol === 'yo' ? (i === l.length - 1 && fotosEnvio.length
      ? [...fotosEnvio.map(b => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b } })), { type: 'text', text: m.txt }]
      : m.txt + ((m.fotos || []).length ? `\n[Con este mensaje envió ${m.fotos.length === 1 ? 'una foto' : m.fotos.length + ' fotos'}, que ya viste y comentaste]` : '')) : m.txt + ((m.cambios || []).length ? `\n\n[Propuse: ${m.cambios.map((c, i) => textoCambio(c).replace(/<[^>]+>/g, '') + ((m.aplicados || []).includes(i) ? ' (aceptado)' : ' (sin aceptar)')).join('; ')}]` : ''),
  })).filter((m, i, a) => !(i === 0 && m.role === 'assistant'));
}

// Quita los bloques técnicos del texto visible (también a medias, mientras se escribe)
const textoVisible = t => String(t).replace(/<(cambios|recordar)>[\s\S]*?(<\/\1>|$)/g, '').replace(/<(c|ca|cam|camb|cambi|cambio|r|re|rec|reco|recor|record|recorda|recordar)?$/, '').trim();
function bloques(t) {
  const sacar = n => { const m = String(t).match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`)); if (!m) return []; try { const v = JSON.parse(m[1]); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  return { cambios: sacar('cambios'), recordar: sacar('recordar') };
}

// Llamada en directo: Claude con streaming; Gemini sin streaming como reserva
async function chatIA(alTrozo) {
  const k = claveIA(); if (!k) throw new Error('SIN_CLAVE');
  const sistema = promptSistema(), msgs = mensajesAPI();
  if (k.startsWith('sk-ant-')) {
    const pedir = stream => conTiempo('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 2000, stream, system: sistema, messages: msgs }) }, 150000);
    let r;
    try { r = await pedir(true); }
    catch (e) { // la red ha cortado (pasa en el móvil con fotos): segundo intento sin streaming y, si lleva fotos, más ligeras
      try { r = await pedir(false); }
      catch (e2) {
        if (!fotosEnvio.length) throw e2;
        fotosEnvio = await Promise.all(fotosEnvio.map(b => reducirFoto(b, 640)));
        const m2 = mensajesAPI(); msgs.splice(0, msgs.length, ...m2);
        r = await pedir(false);
      }
      if (!r.ok) { let m = 'Error ' + r.status; try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e2) {} throw new Error(m); }
      const j = await r.json(), t = (j.content || []).map(c => c.text || '').join(''); alTrozo(t); return t;
    }
    if (!r.ok) { let m = 'Error ' + r.status; try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e) {} throw new Error(m); }
    const lector = r.body.getReader(), dec = new TextDecoder(); let buf = '', total = '';
    for (;;) {
      const { value, done } = await lector.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const lineas = buf.split('\n'); buf = lineas.pop();
      for (const l of lineas) {
        if (!l.startsWith('data:')) continue;
        try { const ev = JSON.parse(l.slice(5)); if (ev.type === 'content_block_delta' && ev.delta && ev.delta.text) { total += ev.delta.text; alTrozo(total); } if (ev.type === 'error') throw new Error(ev.error && ev.error.message || 'Error'); } catch (e) { if (e.message && !/JSON/.test(e.message)) throw e; }
      }
    }
    return total;
  }
  const contents = msgs.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: Array.isArray(m.content) ? m.content.map(c => c.type === 'image' ? { inline_data: { mime_type: 'image/jpeg', data: c.source.data } } : { text: c.text }) : [{ text: m.content }] }));
  let err = 'La IA no responde';
  for (const m of GEMINI) {
    try {
      const r = await conTiempo(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents, generationConfig: { temperature: 0.4 } }) });
      const j = await r.json(); if (!r.ok) { err = (j.error && j.error.message) || err; continue; }
      const t = j.candidates[0].content.parts.map(x => x.text || '').join(''); alTrozo(t); return t;
    } catch (e) { err = e.message; }
  }
  throw new Error(err);
}

// Texto con formato ligero: **negrita**, listas y párrafos
function md(t) {
  const e = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  return e.split(/\n{2,}/).map(p => {
    const ls = p.split('\n');
    if (ls.every(l => /^\s*([-•]|\d+\.)\s+/.test(l))) return `<ul>${ls.map(l => `<li>${l.replace(/^\s*([-•]|\d+\.)\s+/, '')}</li>`).join('')}</ul>`;
    return `<p>${ls.join('<br>')}</p>`;
  }).join('');
}

function recordar(lista) {
  S.memoria = S.memoria || [];
  const ya = new Set(S.memoria.map(m => m.t.toLowerCase()));
  lista.filter(x => typeof x === 'string' && x.trim() && !ya.has(x.trim().toLowerCase())).forEach(x => S.memoria.push({ t: x.trim(), f: fechaCorta(), chat: idChat() }));
  S.memoria = S.memoria.slice(-MAX_MEMORIA);
}

// ---------- Pantalla de chat (completa) ----------
let enviando = false;
const estadoVisible = () => JSON.stringify([S.rutina, S.activa, S.siguiente, S.perfil, S.planDia, S.proxPeso, S.dias, S.comidas && S.comidas[hoy()], (S.memoria || []).length, tab]);
function abrirEntrenador(preguntaInicial) {
  if (!claveIA()) { hoja(`<div class="t2">Entrenador</div><p class="mut" style="margin:8px 0 14px">Primero pega tu clave de la API de Claude en <b>Ajustes → Inteligencia artificial</b>.</p><button class="btn pri" id="irk">Ir a Ajustes</button>`, null, sh => { $('#irk', sh).onclick = () => { cerrarHoja(); tab = 'ajustes'; render(); }; }); return; }
  S.chat = limpiarFallidos(S.chat || []);
  let p = $('#chatp');
  if (!p) {
    // Al cerrar se vuelve tal cual: misma pantalla y scroll; solo se repinta si el chat ha cambiado algo (plan, entreno…)
    const yAntes = scrollY, foto0 = estadoVisible();
    p = document.createElement('div'); p.id = 'chatp';
    p.innerHTML = `<div class="ch-top"><button class="icono" id="chCerrar" aria-label="Cerrar">${ic('izq', 18)}</button><div class="sp"><div class="t3 row" style="gap:6px"><span class="lima">${ic('ia', 18)}</span>Entrenador</div><div class="xs mut" id="chSub"></div></div><button class="icono" id="chNuevo" aria-label="Nuevo chat" title="Nuevo chat (mantiene la memoria)">${ic('mas', 18)}</button><button class="icono" id="chBorrar" aria-label="Borrar conversación" title="Borrar conversación y lo aprendido en ella">${ic('basura', 18)}</button></div>
      <div class="ch-msgs" id="chMsgs"></div>
      <div class="ch-adj" id="chAdj"></div>
      <div class="ch-pie"><button class="ch-foto" id="chFoto" aria-label="Añadir foto">${ic('camara', 20)}</button><input type="file" id="chFile" accept="image/*" multiple hidden><textarea id="chQ" rows="1" placeholder="Escribe un mensaje…"></textarea><button id="chEnviar" aria-label="Enviar">${ic('enviar', 20)}</button></div>`;
    document.body.appendChild(p);
    // Teclado del iPhone: el chat ocupa solo el espacio visible, así el teclado tapa por abajo y la cabecera no se va
    const vv = window.visualViewport;
    const ajustar = () => {
      if (!vv) return;
      p.style.height = vv.height + 'px'; p.style.transform = `translateY(${vv.offsetTop}px)`;
      // en el iPhone innerHeight puede encogerse con el teclado; el alto de la pantalla no
      p.classList.toggle('teclado', vv.height < Math.max(window.innerHeight, screen.height) * 0.75);
      const b = $('#chMsgs'); if (b) b.scrollTop = b.scrollHeight;
    };
    const fijarScroll = () => { if (window.scrollY) window.scrollTo(0, 0); };
    if (vv) { vv.addEventListener('resize', ajustar); vv.addEventListener('scroll', ajustar); }
    window.addEventListener('scroll', fijarScroll);
    document.documentElement.classList.add('chat-abierto');
    ajustar();
    $('#chCerrar').onclick = () => {
      if (vv) { vv.removeEventListener('resize', ajustar); vv.removeEventListener('scroll', ajustar); }
      window.removeEventListener('scroll', fijarScroll); document.documentElement.classList.remove('chat-abierto');
      p.remove();
      if (estadoVisible() !== foto0) render();
      scrollTo(0, yAntes);
    };
    $('#chNuevo').onclick = () => { if (!S.chat.length) return; if (confirm('¿Empezar un chat nuevo? Lo que el entrenador recuerda de ti se mantiene.')) { S.chat = []; S.chatId = null; guardar(); pintarChat(); } };
    $('#chBorrar').onclick = () => {
      if (!S.chat.length) return;
      const id = idChat(), n = (S.memoria || []).filter(m => m.chat === id).length;
      if (!confirm(`¿Borrar esta conversación?${n ? ` También olvidará ${n === 1 ? 'lo que aprendió' : `las ${n} cosas que aprendió`} en ella.` : ''}`)) return;
      S.memoria = (S.memoria || []).filter(m => m.chat !== id); S.chat = []; S.chatId = null; guardar(); pintarChat();
      toast(n ? 'Conversación y memoria borradas' : 'Conversación borrada');
    };
    const q = $('#chQ');
    q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(120, q.scrollHeight) + 'px'; };
    q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviarChat(q.value); } };
    $('#chEnviar').onclick = () => enviarChat(q.value);
    $('#chFoto').onclick = () => $('#chFile').click();
    $('#chFile').onchange = async e => {
      const fs = [...e.target.files].slice(0, 4 - adjuntos.length); e.target.value = '';
      for (const f of fs) { try { adjuntos.push(await prepararFoto(f, 900)); } catch (er) { toast('No he podido abrir esa foto'); } }
      pintarAdjuntos();
    };
    adjuntos = []; pintarAdjuntos();
  }
  pintarChat();
  if (preguntaInicial) enviarChat(preguntaInicial);
}

function pintarAdjuntos() {
  const b = $('#chAdj'); if (!b) return;
  b.innerHTML = adjuntos.map((a, i) => `<div class="adj"><img src="${a.mini}" alt=""><button data-qa="${i}" aria-label="Quitar foto">${ic('x', 12)}</button></div>`).join('');
  b.style.display = adjuntos.length ? 'flex' : 'none';
  $$('[data-qa]', b).forEach(x => x.onclick = () => { adjuntos.splice(+x.dataset.qa, 1); pintarAdjuntos(); });
}
function pintarChat(enCurso) {
  const box = $('#chMsgs'); if (!box) return;
  $('#chSub').textContent = `Recuerda ${(S.memoria || []).length} cosas de ti`;
  const vacio = !S.chat.length && enCurso == null;
  box.innerHTML = vacio ? `<div class="ch-vacio"><div class="lima" style="margin-bottom:10px">${ic('ia', 34)}</div><div class="t3">¿En qué te ayudo?</div><div class="mut sm" style="margin:6px 0 18px">Conozco tu plan, tus series, tu cuerpo y lo que comes. Y me acuerdo de lo que me cuentas.</div>
      <div class="ch-sug">${(S.activa ? ['Me ha costado esta serie', '¿Subo peso en la siguiente?', 'La máquina está ocupada', 'Me molesta algo', 'Voy justo de tiempo'] : ['Revisa mi último entreno', '¿Qué cambiarías de mi plan?', '¿Cómo voy de comida hoy?', 'Hoy voy justo de tiempo', 'Me molesta el hombro']).map(s => `<button data-sug="${s}">${s}</button>`).join('')}</div></div>`
    : S.chat.map((m, mi) => m.rol === 'yo' ? `${(m.fotos || []).length ? `<div class="msg-fotos">${m.fotos.map(f => `<img src="${f}" alt="">`).join('')}</div>` : ''}${m.txt && !m.soloFoto ? `<div class="msg-yo">${esc(m.txt)}</div>` : ''}` : `<div class="msg-ia">${md(m.txt)}${tarjetasCambios(m, mi)}</div>`).join('')
      + (errorChat && enCurso == null ? `<div class="msg-err">${esc(errorChat)}</div>` : '')
      + (enCurso != null ? `<div class="msg-ia">${enCurso ? md(enCurso) : '<span class="escribiendo"><i></i><i></i><i></i></span>'}</div>` : '');
  $$('[data-sug]', box).forEach(b => b.onclick = () => enviarChat(b.dataset.sug));
  $$('[data-ap]', box).forEach(b => b.onclick = () => { const [mi, ci] = b.dataset.ap.split(':').map(Number); aplicarDeChat(mi, ci); guardar(); toast('Cambio aplicado'); pintarChat(); });
  $$('[data-todos]', box).forEach(b => b.onclick = () => { const mi = +b.dataset.todos; S.chat[mi].cambios.forEach((c, ci) => { if (!(S.chat[mi].aplicados || []).includes(ci)) aplicarDeChat(mi, ci); }); guardar(); toast('Cambios aplicados'); pintarChat(); });
  box.scrollTop = box.scrollHeight;
}
// Mientras llega la respuesta solo cambia la última burbuja; baja solo si ya estabas abajo (si subiste a leer, no te mueve)
function pintarTrozo(txt) {
  const box = $('#chMsgs'), b = box && box.lastElementChild;
  if (!b || !b.classList.contains('msg-ia')) return pintarChat(txt);
  const abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  b.innerHTML = txt ? md(txt) : '<span class="escribiendo"><i></i><i></i><i></i></span>';
  if (abajo) box.scrollTop = box.scrollHeight;
}
function tarjetasCambios(m, mi) {
  const cs = m.cambios || []; if (!cs.length) return '';
  const ap = m.aplicados || [];
  return `<div class="ch-cambios">${cs.map((c, ci) => `<div class="cambio"><div class="sp sm">${textoCambio(c)}${c.motivo ? `<div class="mut xs" style="margin-top:2px">${esc(c.motivo)}</div>` : ''}</div>${ap.includes(ci) ? `<span class="lima xs row" style="gap:4px;font-weight:600">${ic('check', 14)}Hecho</span>` : `<button class="mini l" data-ap="${mi}:${ci}">Aplicar</button>`}</div>`).join('')}
    ${cs.length > 1 && ap.length < cs.length ? `<button class="mini l" data-todos="${mi}" style="align-self:flex-start">Aplicar todos</button>` : ''}</div>`;
}
function aplicarDeChat(mi, ci) {
  const m = S.chat[mi], c = m.cambios[ci];
  if (!validoCambio(c)) { toast('Ese cambio ya no encaja con tu plan'); return; }
  aplicarCambio(c); (m.aplicados = m.aplicados || []).push(ci);
  (S.cambiosHechos = S.cambiosHechos || []).push({ f: fechaCorta(), t: textoCambio(c).replace(/<[^>]+>/g, '') + (c.tipo.startsWith('ahora_') ? ' (solo ese día)' : '') });
}

async function enviarChat(texto) {
  let q = (texto || '').trim(); if ((!q && !adjuntos.length) || enviando) return;
  errorChat = '';
  const solo = !q; if (solo) q = adjuntos.length === 1 ? 'Mira esta foto.' : 'Mira estas fotos.';
  fotosEnvio = adjuntos.map(a => a.b64);
  enviando = true; S.chat.push(Object.assign({ rol: 'yo', txt: q }, adjuntos.length ? { fotos: adjuntos.map(a => a.mini) } : {}, solo ? { soloFoto: true } : {}));
  adjuntos = []; pintarAdjuntos(); guardar();
  const inp = $('#chQ'); if (inp) { inp.value = ''; inp.style.height = 'auto'; }
  pintarChat('');
  try {
    const total = await chatIA(t => pintarTrozo(textoVisible(t)));
    const b = bloques(total);
    recordar(b.recordar);
    S.chat.push({ rol: 'ia', txt: textoVisible(total) || 'Hecho.', cambios: b.cambios.filter(validoCambio).filter(c => !yaAplicado(c)), aplicados: [] });
    if (b.recordar.length) toast(b.recordar.length === 1 ? 'Lo apunto en mi memoria' : `Apunto ${b.recordar.length} cosas en mi memoria`);
  } catch (e) {
    const yo = S.chat.pop(); // el mensaje fallido no se queda en la conversación (si no, la IA cree que las fotos no llegaron)
    if (yo && yo.rol === 'yo') {
      adjuntos = fotosEnvio.map((b64, i) => ({ b64, mini: (yo.fotos || [])[i] || 'data:image/jpeg;base64,' + b64 }));
      const inp2 = $('#chQ'); if (inp2 && !yo.soloFoto) { inp2.value = yo.txt; if (inp2.oninput) inp2.oninput(); }
      pintarAdjuntos();
    }
    errorChat = e.message === 'SIN_CLAVE' ? 'Falta la clave de la IA.' : /sin conexi|failed to fetch|load failed|network/i.test(e.message) ? `Sin conexión. Tu mensaje${adjuntos.length ? ' y las fotos siguen' : ' sigue'} abajo: toca enviar para reintentar.` : `No se ha podido enviar (${e.message}). Tu mensaje${adjuntos.length ? ' y las fotos siguen' : ' sigue'} abajo: dale a enviar otra vez.`;
  }
  fotosEnvio = [];
  S.chat = S.chat.slice(-60); enviando = false; guardar(); pintarChat();
}

// ---------- Memoria en Ajustes ----------
function seccionMemoria() {
  const n = (S.memoria || []).length;
  return `<div class="sec"><span class="t2">Memoria del entrenador</span></div><button class="card row" id="verMem" style="width:100%"><span class="icono" style="color:var(--acc)">${ic('ia', 18)}</span><div class="sp"><div class="t3">${n ? `Recuerda ${n} ${n === 1 ? 'cosa' : 'cosas'} de ti` : 'Aún no recuerda nada'}</div><div class="mut xs">Se guarda aunque borres el chat</div></div>${ic('der', 18)}</button>`;
}
function verMemoria() {
  const pintar = () => hoja(`<div class="t2" style="margin-bottom:4px">Lo que recuerda de ti</div><p class="mut sm" style="margin-bottom:12px">Lo usa en todas las conversaciones. Borra lo que ya no sea verdad.</p>
    ${(S.memoria || []).length ? `<div class="card lista" style="padding:2px 14px">${S.memoria.map((m, i) => `<div class="it"><div class="sp sm">${esc(m.t)}<div class="xs t-ter">${fcorta(m.f)}</div></div><button class="icono" data-bm="${i}" aria-label="Olvidar" style="width:32px;height:32px">${ic('x', 14)}</button></div>`).join('')}</div>
      <button class="btn sec2" id="bmTodo" style="margin-top:12px">Borrar toda la memoria</button>` : vacio('ia', 'Todavía no recuerda nada', 'Cuéntale en el chat cómo entrenas, molestias o gustos y lo irá apuntando.', 'Hablar con el entrenador', 'bmChat')}
    ${(S.cambiosHechos || []).length ? `<div class="sec"><span class="t2">Cambios aceptados</span></div><div class="card lista" style="padding:2px 14px">${S.cambiosHechos.slice().reverse().slice(0, 30).map(c => `<div class="it sm"><span class="sp">${esc(c.t)}</span><span class="xs t-ter">${fcorta(c.f)}</span></div>`).join('')}</div>` : ''}`, () => render(), sh => {
    $$('[data-bm]', sh).forEach(b => b.onclick = () => { S.memoria.splice(+b.dataset.bm, 1); guardar(); pintar(); });
    const c = $('#bmChat', sh); if (c) c.onclick = () => { cerrarHoja(); abrirEntrenador(); };
    const t = $('#bmTodo', sh); if (t) t.onclick = () => { if (confirm('¿Que olvide todo lo que sabe de ti?')) { S.memoria = []; guardar(); pintar(); } };
  });
  pintar();
}
