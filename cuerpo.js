'use strict';
// ================= Cuerpo y comida =================
// Pruebas de composición corporal (bioimpedancia: InBody/Tanita), objetivo de calorías/proteína y registro de comidas.
// Datos: S.cuerpo = [{fecha, peso, grasa, musculo, tmb, visceral}], S.comidas = {fecha: [{n, kcal, p}]}, S.perfil = {altura, edad, cadaSemanas}.

const PERFIL_BASE = { altura: 188, edad: 22, peso: 83, cadaSemanas: 4 };
const perfil = () => Object.assign({}, PERFIL_BASE, S.perfil || {});
const ultimaPrueba = () => (S.cuerpo || []).slice(-1)[0];
const pesoActual = () => { const u = pesosTodos().slice(-1)[0]; return u ? u.kg : perfil().peso; };

// Metabolismo basal: el de la prueba si lo hay; si no, Mifflin-St Jeor (hombre).
function tmb() {
  const u = (S.cuerpo || []).filter(x => x.tmb).slice(-1)[0];
  if (u) return { v: u.tmb, origen: 'tu prueba del ' + fcorta(u.fecha) };
  const p = perfil();
  return { v: Math.round(10 * pesoActual() + 6.25 * p.altura - 5 * p.edad + 5), origen: 'estimado por altura, peso y edad' };
}
// Objetivo: mantenimiento = TMB × 1,55 (4 días de pesas + vida normal). Con >=20 % de grasa, recomposición
// (comer lo que gastas: ganas músculo y pierdes grasa); 15-20 % volumen suave +200; <15 % volumen +300. Proteína 2 g/kg.
// Modos: definicion (perder grasa, -500), recomposicion (mantener), volumen (+250). Si no hay modo, automático por % de grasa.
const MODOS = { definicion: { extra: -500, nombre: 'Perder grasa', protKg: 2.2 }, recomposicion: { extra: 0, nombre: 'Recomposición', protKg: 2 }, volumen: { extra: 250, nombre: 'Ganar músculo', protKg: 2 } };
function objetivos() {
  const t = tmb(), g = ((S.cuerpo || []).filter(x => x.grasa).slice(-1)[0] || {}).grasa, modo = S.perfil && MODOS[S.perfil.modo];
  if (modo) {
    const manual = +(S.perfil.kcalManual || 0), kcal = manual || Math.round((t.v * 1.55 + modo.extra) / 50) * 50;
    const prot = Math.round(pesoActual() * modo.protKg / 5) * 5, grasa = Math.round(pesoActual() * 0.8 / 5) * 5;
    return { kcal, prot, grasa, protKg: modo.protKg, modo: S.perfil.modo, carb: Math.max(0, Math.round((kcal - prot * 4 - grasa * 9) / 4 / 5) * 5), tmb: t, plan: { extra: manual ? kcal - Math.round(t.v * 1.55) : modo.extra, nombre: modo.nombre, por: manual ? 'objetivo ajustado' : (g != null ? `${kg(g)} % de grasa` : 'elegido por ti') } };
  }
  const plan = g == null ? { extra: 200, nombre: 'Volumen suave', por: 'sin dato de grasa' } : g >= 20 ? { extra: 0, nombre: 'Recomposición', por: `${kg(g)} % de grasa` } : g >= 15 ? { extra: 200, nombre: 'Volumen suave', por: `${kg(g)} % de grasa` } : { extra: 300, nombre: 'Volumen limpio', por: `${kg(g)} % de grasa` };
  const kcal = Math.round((t.v * 1.55 + plan.extra) / 50) * 50, prot = Math.round(pesoActual() * 2 / 5) * 5, grasa = Math.round(pesoActual() * 0.9 / 5) * 5;
  return { kcal, prot, grasa, protKg: 2, modo: plan.extra ? 'volumen' : 'recomposicion', carb: Math.round((kcal - prot * 4 - grasa * 9) / 4 / 5) * 5, tmb: t, plan };
}
function diasDesdePrueba() { const u = ultimaPrueba(); return u ? Math.floor((fdate(hoy()) - fdate(u.fecha)) / 864e5) : null; }
function tocaPrueba() { const d = diasDesdePrueba(); return d === null || d >= perfil().cadaSemanas * 7; }

const comidasHoy = () => (S.comidas || {})[hoy()] || [];
const sumar = l => l.reduce((a, x) => ({ kcal: a.kcal + (+x.kcal || 0), p: a.p + (+x.p || 0), c: a.c + (+x.carb || 0), g: a.g + (+x.grasa || 0) }), { kcal: 0, p: 0, c: 0, g: 0 });

function barra(v, max, color) { return `<div class="prog" style="margin-top:6px"><i style="width:${Math.min(100, v / max * 100)}%;background:${color || 'var(--lima)'}"></i></div>`; }

function consejoComida(s, o) {
  const h = new Date().getHours(), faltaP = o.prot - s.p, faltaK = o.kcal - s.kcal;
  if (!s.kcal) return '<span class="mut">Hazle una foto a lo que comas y la app saca calorías y macros.</span>';
  const def = o.modo === 'definicion';
  if (faltaP <= 0 && faltaK <= 0) return def && -faltaK > o.kcal * 0.1 ? `Proteína cumplida, pero <b>te has pasado ${-faltaK} kcal</b>. Lo que queda del día, ligero.`
    : `<b>Objetivo cumplido hoy.</b> ${{ definicion: 'Así se pierde grasa sin perder músculo.', volumen: 'Así se crece.' }[o.modo] || 'Así se gana músculo y se pierde grasa.'}`;
  if (faltaP > 40 && h >= 17) return `Te faltan <b>${faltaP} g de proteína</b>: métele un batido o una lata de atún y algo de pollo en la cena.`;
  if (faltaP > 0) return `Te faltan <b>${faltaP} g de proteína</b> y <b>${Math.max(0, faltaK)} kcal</b>. ${faltaP >= 24 ? 'Un batido de proteína (24 g) es lo más fácil.' : 'Un skyr o 2 huevos y listo.'}`;
  return `Proteína cumplida. Te faltan <b>${faltaK} kcal</b> para tu objetivo: ${def ? 'arroz, patata, fruta o avena, sin pasarte' : 'arroz, pasta, avena o frutos secos'}.`;
}
// Clave de IA: solo en este móvil (localStorage), nunca en el código. Llega con el enlace #k=... una vez.
(function () {
  const m = location.hash.match(/[#&]k=([^&]+)/);
  if (m) { try { localStorage.setItem('migym.ia', decodeURIComponent(m[1])); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); }
})();
const claveIA = () => { try { return localStorage.getItem('migym.ia') || ''; } catch (e) { return ''; } };
const GEMINI = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-3.5-flash-lite'];

function promptComida(texto, fecha) {
  const pasado = fecha && fecha !== hoy(), o = objetivos(), s = sumar((S.comidas || {})[fecha || hoy()] || []), p = perfil();
  return `Eres nutricionista deportivo. Analiza la comida ${texto ? `descrita así: "${texto}"` : 'de las fotos'}${texto ? ' (y las fotos si las hay)' : ''}. Puede haber varias fotos: el plato y también envases, ingredientes o etiquetas.
Si alguna foto muestra la TABLA NUTRICIONAL de un envase, usa esos valores reales y calcula según la cantidad que se ve o se indica. Si se ve la MARCA y el producto pero no la tabla, búscalo (si puedes buscar en internet) para usar sus valores exactos. Si no, estima cantidades realistas (raciones de España).
Usuario: hombre, ${p.edad} años, ${kg(p.altura / 100)} m, ${kg(pesoActual())} kg; objetivo ${o.plan.nombre.toLowerCase()}: ${o.kcal} kcal y ${o.prot} g de proteína al día. ${pasado ? `Es una comida de un día pasado (${fbonita(fecha)}) que apunta tarde; ese día, sin contar esta, lleva ${s.kcal} kcal y ${s.p} g de proteína. En el consejo no le digas qué comer hoy: valora brevemente cómo quedó ese día.` : `Hoy, antes de esta comida, lleva ${s.kcal} kcal y ${s.p} g de proteína. Son las ${new Date().getHours()}:00.`}
No le cambies la dieta: en "consejo" dile en UNA frase corta y práctica qué añadir o ajustar (por ejemplo, más proteína), teniendo en cuenta lo que le falta hoy.
Responde SOLO con JSON válido, sin texto alrededor: {"nombre":"resumen corto del plato","platos":[{"nombre":"...","cantidad":"150 g","kcal":0,"prot":0,"carb":0,"grasa":0}],"kcal":0,"prot":0,"carb":0,"grasa":0,"consejo":"..."}`;
}
function extraerJSON(t) { const m = String(t).match(/\{[\s\S]*\}/); if (!m) throw new Error('La IA no devolvió datos'); try { return JSON.parse(m[0]); } catch (e) { throw new Error('La IA devolvió datos ilegibles; prueba otra vez'); } }
// Normaliza el análisis de comida: números finitos y >= 0 con topes sensatos; si el total falta, suma los platos;
// si las kcal no cuadran con los macros (4P + 4C + 9G, más de un 15 % de diferencia), se recalculan y se avisa.
function validarComida(d) {
  if (!d || typeof d !== 'object') throw new Error('La IA no devolvió datos');
  const n = (v, max) => { const x = +v; return Number.isFinite(x) && x > 0 ? Math.min(Math.round(x), max) : 0; };
  const MAX = { kcal: 5000, prot: 400, carb: 700, grasa: 400 };
  const platos = (Array.isArray(d.platos) ? d.platos : []).filter(p => p && typeof p === 'object').map(p => ({ nombre: String(p.nombre || 'Plato'), cantidad: String(p.cantidad || ''), kcal: n(p.kcal, 5000), prot: n(p.prot, 400), carb: n(p.carb, 700), grasa: n(p.grasa, 400) }));
  const r = { nombre: String(d.nombre || 'Comida'), consejo: typeof d.consejo === 'string' ? d.consejo : '', platos };
  Object.keys(MAX).forEach(k => { r[k] = n(d[k], MAX[k]) || Math.min(platos.reduce((a, p) => a + p[k], 0), MAX[k]); });
  const calc = Math.round(4 * r.prot + 4 * r.carb + 9 * r.grasa);
  if (calc && Math.abs(r.kcal - calc) > calc * 0.15) { r.aviso = `Ajusté las calorías a los macros (${r.kcal || 0} → ${calc} kcal).`; r.kcal = Math.min(calc, MAX.kcal); }
  if (!r.kcal) throw new Error('La IA no ha sabido calcularlo; añade más detalle');
  return r;
}
const conTiempo = (url, op, ms = 60000) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms); return fetch(url, { ...op, signal: ac.signal }).catch(e => { throw new Error(e.name === 'AbortError' ? 'La IA ha tardado demasiado; revisa la cobertura' : 'Sin conexión'); }).finally(() => clearTimeout(t)); };
// imagen: una foto en base64 o una lista de fotos. buscar: deja a Claude buscar en internet (marcas de productos).
// Esfuerzo bajo (respuesta rápida); el pensamiento cuenta dentro de max_tokens, así que se deja margen.
async function preguntarIA(prompt, imagen, buscar) {
  const imgs = (Array.isArray(imagen) ? imagen : imagen ? [imagen] : []).filter(Boolean);
  const k = claveIA(); if (!k) throw new Error('SIN_CLAVE');
  if (k.startsWith('sk-ant-')) { // Claude (API de Anthropic), llamada directa desde el navegador
    const content = imgs.map(d => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d } })); content.push({ type: 'text', text: prompt });
    const pedir = async conBusqueda => {
      const body = { model: 'claude-sonnet-5-5', max_tokens: conBusqueda ? 8000 : 4000, output_config: { effort: 'low' }, messages: [{ role: 'user', content }] };
      if (conBusqueda) body.tools = [{ type: 'web_search_20260209', name: 'web_search', max_uses: 3 }];
      const r = await conTiempo('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) }, conBusqueda ? 90000 : 60000);
      const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || 'Error de Claude');
      if (j.stop_reason === 'refusal') throw new Error('La IA no ha querido analizar esto');
      if (j.stop_reason === 'max_tokens') throw new Error('Respuesta cortada; prueba otra vez');
      // con búsqueda la respuesta trae varios bloques; el JSON va en el último texto
      const textos = j.content.filter(x => x.type === 'text').map(x => x.text);
      return extraerJSON(textos.slice().reverse().find(t => /\{[\s\S]*\}/.test(t)) || textos.join(''));
    };
    if (!buscar) return pedir(false);
    try { return await pedir(true); } catch (e) { if (/tool|search|web/i.test(e.message)) return pedir(false); throw e; } // si la búsqueda no está disponible, sin ella
  }
  const parts = imgs.map(d => ({ inline_data: { mime_type: 'image/jpeg', data: d } })).concat([{ text: prompt }]);
  let ultimoError = 'La IA no responde';
  for (const m of GEMINI) { // si un modelo está saturado o sin cupo, prueba el siguiente
    try {
      const r = await conTiempo(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } }) });
      const j = await r.json();
      if (!r.ok) { ultimoError = (j.error && j.error.message) || 'Error ' + r.status; if (r.status === 400 && /API key/i.test(ultimoError)) throw new Error(ultimoError); continue; }
      return extraerJSON(j.candidates[0].content.parts.map(x => x.text || '').join(''));
    } catch (e) { ultimoError = e.message; if (/API key/i.test(e.message)) break; }
  }
  throw new Error(ultimoError);
}
// Reduce la foto para mandarla rápido (y una miniatura para guardar en el móvil).
async function prepararFoto(file, max = 1024) {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
  const lado = (max, q = 0.8) => { const e = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * e); cv.height = Math.round(img.height * e); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); };
  const r = { b64: lado(max).split(',')[1], mini: lado(128, 0.6) }; URL.revokeObjectURL(img.src); return r;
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
  let h = cabecera('Composición corporal', 'Cuerpo');
  h += `<div class="card" style="box-shadow:inset 0 0 0 1.5px ${tocaPrueba() ? 'var(--lima)' : 'transparent'}"><div class="row"><div class="sp"><div class="t3">${u ? `Última prueba: ${fcorta(u.fecha)}` : 'Aún no tienes ninguna prueba'}</div>
    <div class="mut sm">${u ? (tocaPrueba() ? `Hace ${diasDesdePrueba()} días: <b class="lima">toca repetirla</b>` : `La próxima toca en ${p.cadaSemanas * 7 - diasDesdePrueba()} días`) : 'Pídela en el gym: báscula de bioimpedancia (InBody, Tanita…)'}</div></div>
    <button class="mini l" id="nuevaPrueba">+ Prueba</button></div></div>`;
  if (u) {
    h += `<div class="grid-ej" style="margin-top:10px">${CAMPOS.filter(([k]) => u[k] != null && u[k] !== '').map(([k, n, ud]) => {
      const d = prev && prev[k] != null && prev[k] !== '' ? Math.round((u[k] - prev[k]) * 10) / 10 : null;
      const bueno = d === null || d === 0 || k === 'peso' ? 'mut' : (k === 'grasa' || k === 'visceral' || k === 'edadMet') ? (d < 0 ? 'sube' : 'baja') : (d > 0 ? 'sube' : 'baja');
      return `<div class="stat"><span>${n}</span><b style="font-size:28px;margin-top:4px">${kg(u[k])}<small class="mut" style="font-size:12px;font-family:var(--fuente)"> ${ud}</small></b>${d ? `<div class="${bueno}">${d > 0 ? '+' : ''}${kg(d)} ${ud}</div>` : ''}${miniGrafica(k)}</div>`;
    }).join('')}</div>`;
  }
  const ps = pesosTodos(), sem = ps.filter(x => x.f >= fstr(new Date(Date.now() - 7 * 864e5))), sem0 = ps.filter(x => x.f < fstr(new Date(Date.now() - 7 * 864e5)) && x.f >= fstr(new Date(Date.now() - 14 * 864e5)));
  const media = l => l.length ? l.reduce((a, x) => a + x.kg, 0) / l.length : null, m1 = media(sem), m0 = media(sem0);
  h += `<div class="sec"><span class="t2">Peso</span><button class="mini l" id="cuPeso">${ic('mas', 14)}Apuntar</button></div><div class="card">${ps.length ? `<div class="row"><div class="sp"><div class="peso" style="text-align:left;font-size:26px">${kg(ps[ps.length - 1].kg)}<small>kg</small></div><div class="mut xs">${m1 && m0 ? `Media semanal ${kg(Math.round(m1 * 10) / 10)} kg (${m1 - m0 >= 0 ? '+' : ''}${kg(Math.round((m1 - m0) * 10) / 10)} vs semana anterior)` : 'Apúntalo 2-3 veces por semana para ver la tendencia'}</div></div></div>${graficaPeso()}` : '<div class="mut sm">Apunta tu peso 2-3 veces por semana. La prueba completa sigue siendo cada 4 semanas.</div>'}</div>`;
  h += seccionFotos();
  h += `<div class="sec"><span class="t2">Tu objetivo diario</span></div>
    <div class="stats" style="grid-template-columns:1fr 1fr"><div class="stat"><b class="lima">${o.kcal}</b><span>kcal al día</span></div><div class="stat"><b style="color:#7cc6ff">${o.prot} g</b><span>proteína al día</span></div></div>
    <p class="mut sm" style="margin-top:10px"><b class="lima">${o.plan.nombre}</b> (${o.plan.por}): metabolismo basal ${o.tmb.v} kcal (${o.tmb.origen}) × 1,55 por tu actividad${o.plan.extra < 0 ? ` − ${-o.plan.extra} kcal para perder grasa` : o.plan.extra > 0 ? ` + ${o.plan.extra} kcal para construir músculo` : ' = lo que gastas: así ganas músculo y pierdes grasa a la vez'}. Proteína: ${kg(o.protKg)} g por kg. ${o.plan.extra < 0 ? 'Mira la tendencia en cada prueba: la grasa debe bajar y el músculo mantenerse. Si bajas más de 1 kg por semana, come algo más.' : o.plan.extra > 0 ? 'Mira la tendencia en cada prueba: el músculo debe subir sin que la grasa se dispare.' : 'Mira la tendencia en cada prueba: la grasa debe bajar y el músculo subir aunque el peso apenas cambie.'}</p>`;
  if (l.length) h += `<div class="sec"><span class="t2">Historial de pruebas</span></div><div class="card lista" style="padding:4px 14px">${l.slice().reverse().map((x, i) => `<div class="it"><span class="mut sm" style="width:56px">${fcorta(x.fecha)}</span><span class="sp sm">${CAMPOS.filter(([k]) => x[k] != null && x[k] !== '').map(([k, n, ud]) => `${n.split(' ')[0]} <b>${kg(x[k])}</b>${ud === '%' ? '%' : ''}`).join(' · ')}</span><button class="icono" data-delp="${l.length - 1 - i}" style="width:32px;height:32px;color:var(--rojo)">${ic('x', 16)}</button></div>`).join('')}</div>`;
  h += `<div class="sec"><span class="t2">Tus datos</span></div><div class="row" style="gap:8px">
    <label class="sp mut xs">Altura (cm)<input class="campo" id="pa" type="number" value="${p.altura}"></label>
    <label class="sp mut xs">Edad<input class="campo" id="pe" type="number" value="${p.edad}"></label>
    <label class="sp mut xs">Prueba cada (sem.)<input class="campo" id="pc" type="number" value="${p.cadaSemanas}"></label></div>`;
  $('#app').innerHTML = h;
  $('#nuevaPrueba').onclick = () => nuevaPrueba(vCuerpo);
  $('#cuPeso').onclick = () => apuntarPeso(vCuerpo);
  cablearFotos(vCuerpo);
  $$('[data-delp]').forEach(b => b.onclick = () => { if (confirm('¿Borrar esta prueba?')) { S.cuerpo.splice(+b.dataset.delp, 1); guardar(); vCuerpo(); } });
  [['pa', 'altura'], ['pe', 'edad'], ['pc', 'cadaSemanas']].forEach(([i, k]) => $('#' + i).onchange = e => { S.perfil = Object.assign(S.perfil || {}, { [k]: +e.target.value || PERFIL_BASE[k] }); guardar(); vCuerpo(); });
}
function nuevaPrueba(luego) {
  hoja(`<div class="eyebrow">Prueba de composición corporal</div><div class="t2" style="margin:6px 0 4px">Apunta lo que te dé la báscula</div><p class="mut sm" style="margin-bottom:12px">Rellena lo que tengas; lo demás déjalo vacío. Hazla siempre en condiciones parecidas (por la mañana, en ayunas, sin haber entrenado).</p>
    <label class="mut xs">Fecha<input class="campo" id="pf" type="date" value="${hoy()}"></label>
    <div class="grid-ej" style="margin-top:8px">${CAMPOS.map(([k, n, ud]) => `<label class="mut xs">${n} (${ud})<input class="campo" data-k="${k}" type="text" inputmode="decimal" autocomplete="off"></label>`).join('')}</div>
    <button class="btn pri" id="pok" style="margin-top:14px">Guardar prueba</button>`, luego, sh => {
    $('#pok', sh).onclick = () => {
      const x = { fecha: $('#pf', sh).value || hoy() };
      $$('[data-k]', sh).forEach(i => { if (i.value !== '') x[i.dataset.k] = +i.value.replace(',', '.'); });
      if (Object.keys(x).length < 2) { toast('Rellena al menos un dato'); return; }
      S.cuerpo = (S.cuerpo || []).concat(x).sort((a, b) => a.fecha < b.fecha ? -1 : 1); guardar(); cerrarHoja(); toast('Prueba guardada');
    };
  });
}
