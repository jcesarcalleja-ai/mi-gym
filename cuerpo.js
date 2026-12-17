'use strict';
// ================= Cuerpo y comida =================
// Pruebas de composición corporal (bioimpedancia: InBody/Tanita), objetivo de calorías/proteína y registro de comidas.
// Datos: S.cuerpo = [{fecha, peso, grasa, musculo, tmb, visceral}], S.comidas = {fecha: [{n, kcal, p}]}, S.perfil = {altura, edad, cadaSemanas}.

const PERFIL_BASE = { altura: 188, edad: 22, peso: 83, cadaSemanas: 4 };
const perfil = () => Object.assign({}, PERFIL_BASE, S.perfil || {});
const ultimaPrueba = () => (S.cuerpo || []).slice(-1)[0];
const pesoActual = () => { const u = (S.cuerpo || []).filter(x => x.peso).slice(-1)[0]; return u ? u.peso : perfil().peso; };

// Metabolismo basal: el de la prueba si lo hay; si no, Mifflin-St Jeor (hombre).
function tmb() {
  const u = (S.cuerpo || []).filter(x => x.tmb).slice(-1)[0];
  if (u) return { v: u.tmb, origen: 'tu prueba del ' + fcorta(u.fecha) };
  const p = perfil();
  return { v: Math.round(10 * pesoActual() + 6.25 * p.altura - 5 * p.edad + 5), origen: 'estimado por altura, peso y edad' };
}
// Objetivo: mantenimiento = TMB × 1,55 (4 días de pesas + vida normal). Con >=20 % de grasa, recomposición
// (comer lo que gastas: ganas músculo y pierdes grasa); 15-20 % volumen suave +200; <15 % volumen +300. Proteína 2 g/kg.
function objetivos() {
  const t = tmb(), g = ((S.cuerpo || []).filter(x => x.grasa).slice(-1)[0] || {}).grasa;
  const plan = g == null ? { extra: 200, nombre: 'Volumen suave', por: 'sin dato de grasa' } : g >= 20 ? { extra: 0, nombre: 'Recomposición', por: `${kg(g)} % de grasa` } : g >= 15 ? { extra: 200, nombre: 'Volumen suave', por: `${kg(g)} % de grasa` } : { extra: 300, nombre: 'Volumen limpio', por: `${kg(g)} % de grasa` };
  return { kcal: Math.round((t.v * 1.55 + plan.extra) / 50) * 50, prot: Math.round(pesoActual() * 2 / 5) * 5, tmb: t, plan };
}
function diasDesdePrueba() { const u = ultimaPrueba(); return u ? Math.floor((fdate(hoy()) - fdate(u.fecha)) / 864e5) : null; }
function tocaPrueba() { const d = diasDesdePrueba(); return d === null || d >= perfil().cadaSemanas * 7; }

const comidasHoy = () => (S.comidas || {})[hoy()] || [];
const sumar = l => l.reduce((a, x) => ({ kcal: a.kcal + (+x.kcal || 0), p: a.p + (+x.p || 0) }), { kcal: 0, p: 0 });

function barra(v, max, color) { return `<div class="prog" style="margin-top:6px"><i style="width:${Math.min(100, v / max * 100)}%;background:${color || 'var(--lima)'}"></i></div>`; }

// Tarjeta para la pantalla de Hoy
function tarjetaComidaHoy() {
  const o = objetivos(), s = sumar(comidasHoy());
  const aviso = tocaPrueba() ? `<button class="card row" id="avisoPrueba" style="width:100%;text-align:left;margin-bottom:10px;box-shadow:inset 0 0 0 1.5px var(--lima)"><span style="font-size:24px">📊</span><div class="sp"><div class="t3">${ultimaPrueba() ? 'Toca repetir la prueba de composición' : 'Hazte la prueba de composición corporal'}</div><div class="mut sm">${ultimaPrueba() ? `La última fue hace ${diasDesdePrueba()} días.` : 'Pídela en el gym (báscula de bioimpedancia) y apunta los datos.'}</div></div>${SVG.der.replace('<svg', '<svg width="18"')}</button>` : '';
  return `<div class="sec"><span class="t2">Comida de hoy</span><button class="mini l" id="addComida">📷 Foto</button></div>${aviso}
    <div class="card"><div class="row"><div class="sp"><div class="mut xs">CALORÍAS</div><div class="peso" style="text-align:left">${s.kcal}<small>/ ${o.kcal} kcal</small></div></div>
    <div class="sp"><div class="mut xs">PROTEÍNA</div><div class="peso" style="text-align:left">${s.p}<small>/ ${o.prot} g</small></div></div></div>
    <div class="row" style="gap:12px"><div class="sp">${barra(s.kcal, o.kcal)}</div><div class="sp">${barra(s.p, o.prot, '#7cc6ff')}</div></div>
    <div class="sm" style="margin-top:10px">${consejoComida(s, o)}</div></div>`;
}
function consejoComida(s, o) {
  const h = new Date().getHours(), faltaP = o.prot - s.p, faltaK = o.kcal - s.kcal;
  if (!s.kcal) return '<span class="mut">Hazle una foto a lo que comas y la app saca las calorías y la proteína.</span>';
  if (faltaP <= 0 && faltaK <= 0) return '✅ Objetivo cumplido hoy. Así se crece.';
  if (faltaP > 40 && h >= 17) return `⚠️ Te faltan <b>${faltaP} g de proteína</b>: métele un batido o una lata de atún y algo de pollo en la cena.`;
  if (faltaP > 0) return `Te faltan <b>${faltaP} g de proteína</b> y <b>${Math.max(0, faltaK)} kcal</b>. ${faltaP >= 24 ? 'Un batido de proteína (24 g) es lo más fácil.' : 'Un skyr o 2 huevos y listo.'}`;
  return `Proteína cumplida. Te faltan <b>${faltaK} kcal</b> para estar en volumen: arroz, pasta, avena o frutos secos.`;
}
function cablearComidaHoy() {
  const b = $('#addComida'); if (b) b.onclick = () => anadirComida(vHoy);
  const a = $('#avisoPrueba'); if (a) a.onclick = () => nuevaPrueba(vHoy);
}

// Clave de IA: solo en este móvil (localStorage), nunca en el código. Llega con el enlace #k=... una vez.
(function () {
  const m = location.hash.match(/[#&]k=([^&]+)/);
  if (m) { try { localStorage.setItem('migym.ia', decodeURIComponent(m[1])); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); }
})();
const claveIA = () => { try { return localStorage.getItem('migym.ia') || ''; } catch (e) { return ''; } };
const GEMINI = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-3.5-flash-lite'];

function promptComida(texto) {
  const o = objetivos(), s = sumar(comidasHoy());
  return `Eres nutricionista deportivo. Analiza la comida ${texto ? `descrita así: "${texto}"` : 'de la foto'}${texto ? ' (y la foto si la hay)' : ''}. Estima cantidades realistas (raciones de España) y sus valores.
Usuario: hombre, 22 años, 1,88 m, ${kg(pesoActual())} kg; objetivo ${o.plan.nombre.toLowerCase()}: ${o.kcal} kcal y ${o.prot} g de proteína al día. Hoy, antes de esta comida, lleva ${s.kcal} kcal y ${s.p} g de proteína. Son las ${new Date().getHours()}:00.
No le cambies la dieta: en "consejo" dile en UNA frase corta y práctica qué añadir o ajustar (por ejemplo, más proteína), teniendo en cuenta lo que le falta hoy.
Responde SOLO con JSON válido, sin texto alrededor: {"nombre":"resumen corto del plato","platos":[{"nombre":"...","cantidad":"150 g","kcal":0,"prot":0,"carb":0,"grasa":0}],"kcal":0,"prot":0,"carb":0,"grasa":0,"consejo":"..."}`;
}
function extraerJSON(t) { const m = String(t).match(/\{[\s\S]*\}/); if (!m) throw new Error('La IA no devolvió datos'); return JSON.parse(m[0]); }
async function preguntarIA(prompt, imagen) {
  const k = claveIA(); if (!k) throw new Error('SIN_CLAVE');
  if (k.startsWith('sk-ant-')) { // Claude (API de Anthropic), llamada directa desde el navegador
    const content = []; if (imagen) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imagen } }); content.push({ type: 'text', text: prompt });
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 1024, messages: [{ role: 'user', content }] }) });
    const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || 'Error de Claude');
    return extraerJSON(j.content.map(x => x.text || '').join(''));
  }
  const parts = [{ text: prompt }]; if (imagen) parts.unshift({ inline_data: { mime_type: 'image/jpeg', data: imagen } });
  let ultimoError = 'La IA no responde';
  for (const m of GEMINI) { // si un modelo está saturado o sin cupo, prueba el siguiente
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } }) });
      const j = await r.json();
      if (!r.ok) { ultimoError = (j.error && j.error.message) || 'Error ' + r.status; if (r.status === 400 && /API key/i.test(ultimoError)) throw new Error(ultimoError); continue; }
      return extraerJSON(j.candidates[0].content.parts.map(x => x.text || '').join(''));
    } catch (e) { ultimoError = e.message; if (/API key/i.test(e.message)) break; }
  }
  throw new Error(ultimoError);
}
// Reduce la foto para mandarla rápido (y una miniatura para guardar en el móvil).
async function prepararFoto(file) {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
  const lado = (max) => { const e = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * e); cv.height = Math.round(img.height * e); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', 0.8); };
  return { b64: lado(1024).split(',')[1], mini: lado(160) };
}

function anadirComida(luego) {
  const pintar = () => {
    const l = comidasHoy(), s = sumar(l), k = claveIA();
    hoja(`<div class="t2" style="margin-bottom:4px">Añadir comida</div><div class="mut sm" style="margin-bottom:14px">Hoy llevas ${s.kcal} kcal y ${s.p} g de proteína.</div>
      ${k ? `<label class="btn pri" style="cursor:pointer">📷 Hacer foto a la comida<input type="file" accept="image/*" capture="environment" id="cf" hidden></label>
      <label class="btn" style="cursor:pointer;margin-top:10px">🖼️ Elegir de la galería<input type="file" accept="image/*" id="cg" hidden></label>
      <div class="sec" style="margin-top:18px"><span class="t2" style="font-size:18px">O descríbelo</span></div>
      <div class="row"><input class="campo sp" id="ct" placeholder="Ej.: plato de macarrones con atún y un yogur"><button class="mini l" id="ctok" style="height:50px">Analizar</button></div>`
      : `<div class="card" style="box-shadow:inset 0 0 0 1.5px var(--lima)"><div class="t3">Falta activar la IA</div><p class="mut sm" style="margin:6px 0 10px">Pega aquí tu clave de la API de Claude (empieza por sk-ant-). Se guarda solo en este móvil.</p><div class="row"><input class="campo sp" id="kk" placeholder="sk-ant-..."><button class="mini l" id="kok" style="height:50px">Guardar</button></div></div>`}
      <div id="cres"></div>
      ${l.length ? `<div class="sec" style="margin-top:18px"><span class="t2" style="font-size:18px">Hoy</span></div><div class="lista">${l.map((x, i) => `<div class="it">${x.foto ? `<img src="${x.foto}" style="width:48px;height:48px;border-radius:12px;object-fit:cover">` : ''}<div class="sp"><div class="sm">${esc(x.n)}</div><div class="mut xs">${x.kcal} kcal · ${x.p} g prot.</div></div><button class="icono" data-del="${i}" style="width:32px;height:32px;color:var(--rojo)">✕</button></div>`).join('')}</div>` : ''}`, luego, sh => {
      const kok = $('#kok', sh); if (kok) kok.onclick = () => { const v = $('#kk', sh).value.trim(); if (v) { try { localStorage.setItem('migym.ia', v); } catch (e) {} pintar(); } };
      $$('[data-del]', sh).forEach(b => b.onclick = () => { S.comidas[hoy()].splice(+b.dataset.del, 1); guardar(); pintar(); });
      const analizar = async (file, texto) => {
        const res = $('#cres', sh);
        res.innerHTML = `<div class="card" style="margin-top:14px;text-align:center"><div class="t3">Analizando…</div><div class="mut sm">Unos segundos</div></div>`;
        try {
          const f = file ? await prepararFoto(file) : null;
          const d = await preguntarIA(promptComida(texto), f && f.b64);
          const n = v => Math.round(+v || 0);
          res.innerHTML = `<div class="card" style="margin-top:14px">${f ? `<img src="${f.mini}" style="width:100%;max-height:180px;object-fit:cover;border-radius:14px;margin-bottom:10px">` : ''}
            <div class="t3">${esc(d.nombre || 'Comida')}</div>
            <div class="lista" style="margin-top:6px">${(d.platos || []).map(p => `<div class="it" style="padding:6px 0"><span class="sp sm">${esc(p.nombre)} <span class="mut">${esc(p.cantidad || '')}</span></span><span class="mut xs">${n(p.kcal)} kcal · ${n(p.prot)} g</span></div>`).join('')}</div>
            <div class="row" style="margin-top:10px;gap:8px"><label class="sp mut xs">kcal<input class="campo" id="rk" type="number" value="${n(d.kcal)}"></label><label class="sp mut xs">Proteína (g)<input class="campo" id="rp" type="number" value="${n(d.prot)}"></label></div>
            <div class="mut xs" style="margin-top:6px">Carbohidratos ${n(d.carb)} g · grasa ${n(d.grasa)} g. Corrige los números si ves algo raro.</div>
            ${d.consejo ? `<div class="consejo">${SVG.rayo}<span>${esc(d.consejo)}</span></div>` : ''}
            <button class="btn pri" id="rok" style="margin-top:12px">Guardar</button></div>`;
          $('#rok', sh).onclick = () => {
            S.comidas = S.comidas || {};
            (S.comidas[hoy()] = S.comidas[hoy()] || []).push({ n: d.nombre || 'Comida', kcal: +$('#rk', sh).value || 0, p: +$('#rp', sh).value || 0, carb: n(d.carb), grasa: n(d.grasa), foto: f && f.mini, consejo: d.consejo || '' });
            guardar(); toast(`+${$('#rk', sh).value} kcal · +${$('#rp', sh).value} g`); pintar();
          };
        } catch (e) {
          res.innerHTML = `<div class="card" style="margin-top:14px"><div class="t3" style="color:var(--rojo)">No se pudo analizar</div><div class="mut sm">${esc(e.message === 'SIN_CLAVE' ? 'Falta la clave de la IA.' : e.message)}</div><div class="mut xs" style="margin-top:6px">Revisa la cobertura y vuelve a intentarlo.</div></div>`;
        }
      };
      ['#cf', '#cg'].forEach(id => { const i = $(id, sh); if (i) i.onchange = () => i.files[0] && analizar(i.files[0], ''); });
      const ct = $('#ctok', sh); if (ct) ct.onclick = () => { const t = $('#ct', sh).value.trim(); if (t) analizar(null, t); };
    });
  };
  pintar();
}

// ---------- Pestaña Cuerpo ----------
const CAMPOS = [['peso', 'Peso', 'kg'], ['grasa', 'Grasa', '%'], ['musculo', 'Músculo esquelético', 'kg'], ['tmb', 'Metabolismo basal', 'kcal'], ['visceral', 'Grasa visceral', 'nivel'], ['edadMet', 'Edad metabólica', 'años'], ['agua', 'Agua', '%']];
function miniGrafica(clave) {
  const pts = (S.cuerpo || []).filter(x => x[clave] != null && x[clave] !== '').map(x => +x[clave]);
  if (pts.length < 2) return '';
  const mn = Math.min(...pts), mx = Math.max(...pts), W = 120, H = 36, rg = (mx - mn) || 1;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:36px;display:block;margin-top:6px"><polyline fill="none" stroke="#c8ff3d" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p, i) => `${4 + i * (W - 8) / (pts.length - 1)},${H - 4 - (p - mn) / rg * (H - 8)}`).join(' ')}"/></svg>`;
}
function vCuerpo() {
  const o = objetivos(), l = S.cuerpo || [], u = l[l.length - 1], prev = l[l.length - 2], p = perfil();
  let h = cabecera('Composición y comida', 'Cuerpo');
  h += `<div class="card" style="box-shadow:inset 0 0 0 1.5px ${tocaPrueba() ? 'var(--lima)' : 'transparent'}"><div class="row"><div class="sp"><div class="t3">${u ? `Última prueba: ${fcorta(u.fecha)}` : 'Aún no tienes ninguna prueba'}</div>
    <div class="mut sm">${u ? (tocaPrueba() ? `Hace ${diasDesdePrueba()} días: <b class="lima">toca repetirla</b>` : `La próxima toca en ${p.cadaSemanas * 7 - diasDesdePrueba()} días`) : 'Pídela en el gym: báscula de bioimpedancia (InBody, Tanita…)'}</div></div>
    <button class="mini l" id="nuevaPrueba">+ Prueba</button></div></div>`;
  if (u) {
    h += `<div class="grid-ej" style="margin-top:10px">${CAMPOS.filter(([k]) => u[k] != null && u[k] !== '').map(([k, n, ud]) => {
      const d = prev && prev[k] != null && prev[k] !== '' ? Math.round((u[k] - prev[k]) * 10) / 10 : null;
      const bueno = d === null || d === 0 ? '' : (k === 'grasa' || k === 'visceral' || k === 'edadMet') ? (d < 0 ? 'sube' : 'baja') : (d > 0 ? 'sube' : 'baja');
      return `<div class="stat"><span>${n}</span><b style="font-size:28px;margin-top:4px">${kg(u[k])}<small class="mut" style="font-size:12px;font-family:Inter"> ${ud}</small></b>${d ? `<div class="${bueno}">${d > 0 ? '+' : ''}${kg(d)} ${ud}</div>` : ''}${miniGrafica(k)}</div>`;
    }).join('')}</div>`;
  }
  h += `<div class="sec"><span class="t2">Tu objetivo diario</span></div>
    <div class="stats" style="grid-template-columns:1fr 1fr"><div class="stat"><b class="lima">${o.kcal}</b><span>kcal al día</span></div><div class="stat"><b style="color:#7cc6ff">${o.prot} g</b><span>proteína al día</span></div></div>
    <p class="mut sm" style="margin-top:10px"><b class="lima">${o.plan.nombre}</b> (${o.plan.por}): metabolismo basal ${o.tmb.v} kcal (${o.tmb.origen}) × 1,55 por tu actividad${o.plan.extra ? ` + ${o.plan.extra} kcal para construir músculo` : ' = lo que gastas: así ganas músculo y pierdes grasa a la vez'}. Proteína: 2 g por kg. Mira la tendencia en cada prueba: en recomposición la grasa debe bajar y el músculo subir aunque el peso apenas cambie.</p>`;
  h += tarjetaComidaHoy().replace('<div class="sec"><span class="t2">Comida de hoy</span>', '<div class="sec"><span class="t2">Hoy</span>').replace(/<button class="card row" id="avisoPrueba"[\s\S]*?<\/button>/, '');
  if (l.length) h += `<div class="sec"><span class="t2">Historial de pruebas</span></div><div class="card lista" style="padding:4px 14px">${l.slice().reverse().map((x, i) => `<div class="it"><span class="mut sm" style="width:56px">${fcorta(x.fecha)}</span><span class="sp sm">${CAMPOS.filter(([k]) => x[k] != null && x[k] !== '').map(([k, n, ud]) => `${n.split(' ')[0]} <b>${kg(x[k])}</b>${ud === '%' ? '%' : ''}`).join(' · ')}</span><button class="icono" data-delp="${l.length - 1 - i}" style="width:32px;height:32px;color:var(--rojo)">✕</button></div>`).join('')}</div>`;
  h += `<div class="sec"><span class="t2">Tus datos</span></div><div class="row" style="gap:8px">
    <label class="sp mut xs">Altura (cm)<input class="campo" id="pa" type="number" value="${p.altura}"></label>
    <label class="sp mut xs">Edad<input class="campo" id="pe" type="number" value="${p.edad}"></label>
    <label class="sp mut xs">Prueba cada (sem.)<input class="campo" id="pc" type="number" value="${p.cadaSemanas}"></label></div>`;
  $('#app').innerHTML = h;
  $('#nuevaPrueba').onclick = () => nuevaPrueba(vCuerpo);
  const ac = $('#addComida'); if (ac) ac.onclick = () => anadirComida(vCuerpo);
  $$('[data-delp]').forEach(b => b.onclick = () => { if (confirm('¿Borrar esta prueba?')) { S.cuerpo.splice(+b.dataset.delp, 1); guardar(); vCuerpo(); } });
  [['pa', 'altura'], ['pe', 'edad'], ['pc', 'cadaSemanas']].forEach(([i, k]) => $('#' + i).onchange = e => { S.perfil = Object.assign(S.perfil || {}, { [k]: +e.target.value || PERFIL_BASE[k] }); guardar(); vCuerpo(); });
}
function nuevaPrueba(luego) {
  hoja(`<div class="eyebrow">Prueba de composición corporal</div><div class="t2" style="margin:6px 0 4px">Apunta lo que te dé la báscula</div><p class="mut sm" style="margin-bottom:12px">Rellena lo que tengas; lo demás déjalo vacío. Hazla siempre en condiciones parecidas (por la mañana, en ayunas, sin haber entrenado).</p>
    <label class="mut xs">Fecha<input class="campo" id="pf" type="date" value="${hoy()}"></label>
    <div class="grid-ej" style="margin-top:8px">${CAMPOS.map(([k, n, ud]) => `<label class="mut xs">${n} (${ud})<input class="campo" data-k="${k}" type="number" inputmode="decimal" step="0.1"></label>`).join('')}</div>
    <button class="btn pri" id="pok" style="margin-top:14px">Guardar prueba</button>`, luego, sh => {
    $('#pok', sh).onclick = () => {
      const x = { fecha: $('#pf', sh).value || hoy() };
      $$('[data-k]', sh).forEach(i => { if (i.value !== '') x[i.dataset.k] = +i.value.replace(',', '.'); });
      if (Object.keys(x).length < 2) { toast('Rellena al menos un dato'); return; }
      S.cuerpo = (S.cuerpo || []).concat(x).sort((a, b) => a.fecha < b.fecha ? -1 : 1); guardar(); cerrarHoja(); toast('Prueba guardada 📊');
    };
  });
}
