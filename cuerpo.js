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
    // Con gasto real (progreso.js) se parte de él; en Perder grasa, con un déficit del 0,6 % del peso a la semana
    const gr = gastoReal(), extra = gr.real && S.perfil.modo === 'definicion' ? -deficitDef() : modo.extra;
    const manual = +(S.perfil.kcalManual || 0), kcal = manual || Math.round((gr.v + extra) / 50) * 50;
    const prot = Math.round(pesoActual() * modo.protKg / 5) * 5, grasa = Math.round(pesoActual() * 0.8 / 5) * 5;
    return { kcal, prot, grasa, protKg: modo.protKg, modo: S.perfil.modo, carb: Math.max(0, Math.round((kcal - prot * 4 - grasa * 9) / 4 / 5) * 5), tmb: t, gasto: gr, plan: { extra: manual ? kcal - Math.round(gr.v) : extra, nombre: modo.nombre, por: manual ? 'objetivo ajustado' : gr.real ? 'ajustado a tu gasto real' : (g != null ? `${kg(g)} % de grasa` : 'elegido por ti') } };
  }
  const plan = g == null ? { extra: 200, nombre: 'Volumen suave', por: 'sin dato de grasa' } : g >= 20 ? { extra: 0, nombre: 'Recomposición', por: `${kg(g)} % de grasa` } : g >= 15 ? { extra: 200, nombre: 'Volumen suave', por: `${kg(g)} % de grasa` } : { extra: 300, nombre: 'Volumen limpio', por: `${kg(g)} % de grasa` };
  const kcal = Math.round((t.v * 1.55 + plan.extra) / 50) * 50, prot = Math.round(pesoActual() * 2 / 5) * 5, grasa = Math.round(pesoActual() * 0.9 / 5) * 5;
  return { kcal, prot, grasa, protKg: 2, modo: plan.extra ? 'volumen' : 'recomposicion', carb: Math.round((kcal - prot * 4 - grasa * 9) / 4 / 5) * 5, tmb: t, plan };
}
function diasDesdePrueba() { const u = ultimaPrueba(); return u ? Math.floor((fdate(hoy()) - fdate(u.fecha)) / 864e5) : null; }
function tocaPrueba() { const d = diasDesdePrueba(); return d === null || d >= perfil().cadaSemanas * 7; }

const comidasHoy = () => (S.comidas || {})[hoy()] || [];
const sumar = l => l.reduce((a, x) => ({ kcal: a.kcal + (+x.kcal || 0), p: a.p + (+x.p || 0), c: a.c + (+x.carb || 0), g: a.g + (+x.grasa || 0) }), { kcal: 0, p: 0, c: 0, g: 0 });

function barra(v, max, color) { return `<div class="prog" style="margin-top:6px"><i style="width:${Math.min(100, v / max * 100)}%;background:${color || 'var(--acc)'}"></i></div>`; }

function consejoComida(s, o) {
  const h = new Date().getHours(), faltaP = o.prot - s.p, faltaK = o.kcal - s.kcal;
  if (!s.kcal) return '<span class="mut">Hazle una foto a lo que comas y la app saca calorías y macros.</span>';
  const def = o.modo === 'definicion';
  if (faltaP <= 0 && faltaK <= 0) return def && -faltaK > o.kcal * 0.1 ? `Proteína cumplida, pero <b>te has pasado ${miles(-faltaK)} kcal</b>. Lo que queda del día, ligero.`
    : `<b>Objetivo cumplido hoy.</b> ${{ definicion: 'Así se pierde grasa sin perder músculo.', volumen: 'Así se crece.' }[o.modo] || 'Así se gana músculo y se pierde grasa.'}`;
  if (faltaP > 40 && h >= 17) return `Te faltan <b>${faltaP} g de proteína</b>: métele un batido o una lata de atún y algo de pollo en la cena.`;
  if (faltaP > 0) return `Te faltan <b>${faltaP} g de proteína</b> y <b>${miles(Math.max(0, faltaK))} kcal</b>. ${faltaP >= 24 ? 'Un batido de proteína (24 g) es lo más fácil.' : 'Un skyr o 2 huevos y listo.'}`;
  return `Proteína cumplida. Te faltan <b>${miles(faltaK)} kcal</b> para tu objetivo: ${def ? 'arroz, patata, fruta o avena, sin pasarte' : 'arroz, pasta, avena o frutos secos'}.`;
}
// Clave de IA: solo en este móvil (localStorage), nunca en el código. Llega con el enlace #k=... una vez.
(function () {
  const m = location.hash.match(/[#&]k=([^&]+)/);
  if (m) { try { localStorage.setItem('migym.ia', decodeURIComponent(m[1])); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); }
})();
const claveIA = () => { try { return localStorage.getItem('migym.ia') || ''; } catch (e) { return ''; } };
const GEMINI = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-3.5-flash-lite'];

// Platos que él ajustó a mano al guardar (S.platosHabituales): se pasan al prompt para calibrar las cantidades.
// Con texto: hasta 12 con palabras en común con él (a igualdad, los más repetidos y recientes); sin coincidencias no va ninguno.
// Sin texto (solo foto): como mucho los 5 más recientes, que se presentan como "platos que suele comer".
const palabras = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-zñ]+/).filter(w => w.length > 3);
function habitualesParecidos(texto, n = 12) {
  const l = S.platosHabituales || [];
  if (!String(texto || '').trim()) return l.slice(0, 5); // la lista se guarda con el más reciente primero
  const q = new Set(palabras(texto)), pt = x => x.c * 10 + Math.min(x.p.veces || 1, 5);
  return l.map(p => ({ p, c: palabras(p.n + ' ' + p.ing.map(x => x.n).join(' ')).filter(w => q.has(w)).length })).filter(x => x.c > 0)
    .sort((a, b) => pt(b) - pt(a) || (b.p.f || '').localeCompare(a.p.f || '')).slice(0, n).map(x => x.p);
}
// Guarda (o actualiza, si ya existe con ese nombre) el plato con los gramos que él dejó al guardar (solo se llama si los tocó). Máximo 60.
function aprenderPlato(nombre, ing, kcal, fecha) {
  const l = S.platosHabituales = S.platosHabituales || [], clave = palabras(nombre).join(' ');
  if (!clave || !ing.length) return;
  const i = l.findIndex(p => palabras(p.n).join(' ') === clave), viejo = i >= 0 ? l.splice(i, 1)[0] : null;
  l.unshift({ n: nombre, ing, kcal, f: fecha, veces: (viejo ? viejo.veces || 1 : 0) + 1 });
  l.length = Math.min(l.length, 60);
}

// Esquema de la respuesta (salidas estructuradas de Claude; en Gemini y con búsqueda se valida a mano en validarComida).
const ESQUEMA_COMIDA = { type: 'object', additionalProperties: false, required: ['nombre', 'ingredientes', 'kcal', 'prot', 'carb', 'grasa', 'confianza', 'supuestos', 'buscar_marca', 'consejo'], properties: {
  nombre: { type: 'string' }, kcal: { type: 'number' }, prot: { type: 'number' }, carb: { type: 'number' }, grasa: { type: 'number' },
  ingredientes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['nombre', 'gramos', 'kcal', 'prot', 'carb', 'grasa'], properties: {
    nombre: { type: 'string' }, gramos: { type: 'number' }, kcal: { type: 'number' }, prot: { type: 'number' }, carb: { type: 'number' }, grasa: { type: 'number' } } } },
  confianza: { type: 'string', enum: ['alta', 'media', 'baja'] }, supuestos: { type: 'array', items: { type: 'string' } }, buscar_marca: { type: 'string' }, consejo: { type: 'string' } } };
// Esfuerzo medio: piensa las cantidades con calma (unos céntimos por foto) sin llegar al gasto de "high".
const OP_COMIDA = { esquema: ESQUEMA_COMIDA, esfuerzo: 'medium', max: 8000 };

// corr: {previo, notas} cuando él corrige a la IA sobre un análisis ya hecho (se rehace entero con lo que dice).
function promptComida(texto, fecha, marca, corr) {
  const pasado = fecha && fecha !== hoy(), o = objetivos(), s = sumar((S.comidas || {})[fecha || hoy()] || []), p = perfil(), hab = habitualesParecidos(texto), conTexto = !!String(texto || '').trim();
  return `Eres nutricionista deportivo experto en estimar raciones a partir de fotos. Analiza la comida ${texto ? `de las fotos (si las hay) y de lo que él escribe: "${texto}"` : 'de las fotos'}. Puede haber varias fotos: el plato y también envases, ingredientes, etiquetas o el ticket. El texto completa las fotos, no las sustituye: si da la cantidad de algo, esa cantidad manda para ese alimento, pero todo lo demás que se vea en las fotos o en el ticket se cuenta igual (salvo que diga que no lo comió).

Método (razónalo por dentro paso a paso; en la respuesta solo va el JSON):
1. Separa cada componente (proteína, guarnición, salsa, pan, bebida…) y su forma de cocinado: frito, rebozado/empanado, plancha, horno, guiso, hervido, crudo.
2. Escala con referencias que se vean: plato llano 26-27 cm de diámetro (zona útil ≈ 20 cm), plato hondo ≈ 22 cm (≈ 300-350 ml lleno), plato de postre ≈ 20 cm, bol ≈ 15 cm (400-500 ml), tenedor ≈ 19 cm, cuchara sopera 15 ml, cucharilla 5 ml, palma de la mano ≈ 9 cm (≈ 100-120 g de carne de 2 cm), puño ≈ 250 ml, lata de refresco 330 ml, lata de atún 80 g (52 g escurrido), huevo M 50 g, rebanada de pan de molde 25-30 g, barra de pan 250 g.
3. Volumen: qué fracción del plato ocupa cada cosa y qué altura tiene. Un plato lleno hasta el borde lleva mucho más que uno medio vacío: calcula con lo que ves, no pongas una ración estándar por defecto.
4. Gramos con densidades típicas: arroz o pasta cocidos 0,8-0,9 g/ml (arroz blanco 130 kcal/100 g, pasta 155), patata cocida ≈ 0,7 g/ml, patatas fritas 0,4-0,5 g/ml (≈ 300 kcal/100 g), hojas de ensalada 0,1-0,2 g/ml, legumbre guisada ≈ 1 g/ml, carne o pescado ≈ 1,05 g/ml, salsas 1-1,1 g/ml. Gramos siempre del alimento tal como está en el plato (cocinado).
5. Grasa oculta, con cantidades realistas de España: plancha ≈ 5 ml de aceite por pieza, salteado 10-15 ml, frito en sartén absorbe un 8-15 % de su peso, rebozado o empanado y frito un 15-25 %, patatas fritas caseras 10-15 g de aceite por 100 g, guiso o sofrito 10-15 ml por ración, ensalada aliñada 10-15 ml (restaurante 15-20), mayonesa 1 cda = 15 g, mantequilla en tostada 8-10 g, queso rallado 10-20 g. Brillo o aceite en el fondo = más grasa. Pon el aceite y las salsas como ingredientes aparte.
6. Si una foto muestra la TABLA NUTRICIONAL, usa sus valores por 100 g y la cantidad que se ve o se indica (el peso neto si se lo toma entero). Si hay restos en el plato (foto de después), descuenta lo que sobró.
7. TICKET o cuenta (restaurante, comida rápida, súper): si una foto es un ticket, lee TODAS sus líneas con las unidades y cuenta cada producto como un ingrediente; los menús, desglosados (hamburguesa, patatas, bebida, salsas). No te quedes solo con lo que nombre el texto. Bebidas zero o agua: 0 kcal. Si una línea no se lee, dilo en "supuestos".
8. En cada ingrediente, kcal ≈ 4·prot + 4·carb + 9·grasa (+7 por gramo de alcohol); el total es la suma de los ingredientes.
${hab.length ? `\n${conTexto ? 'Raciones que él ajustó a mano en platos parecidos' : 'Platos que suele comer (con las cantidades que ajustó a mano; solo orientativo)'}. Si el plato se parece, úsalas para calibrar cantidades y aceite; si la foto se ve claramente distinta, manda la foto:\n${hab.map(h => `- ${h.n}${h.veces > 1 ? ` (${h.veces} veces)` : ''}: ${h.ing.map(x => `${x.n} ${x.g} g`).join(', ')} · ${h.kcal} kcal`).join('\n')}\n` : ''}
${corr ? `
CORRECCIÓN. Ya analizaste esta comida y diste esto: ${JSON.stringify({ nombre: corr.previo.nombre, ingredientes: corr.previo.platos.map(x => ({ nombre: x.nombre, gramos: x.g, kcal: x.kcal })), kcal: corr.previo.kcal, prot: corr.previo.prot, carb: corr.previo.carb, grasa: corr.previo.grasa })}
Él te corrige (si se contradicen, manda lo último):
${corr.notas.map((n, i) => `${i + 1}. «${n}»`).join('\n')}
Rehaz el análisis completo aplicando lo que dice: sobre qué comió, cuánto y qué no comió, su palabra manda sobre lo que ves. No cambies lo que no ha corregido. Si pide buscar algo en internet, rellena "buscar_marca".
` : ''}
${marca ? `Busca en internet los valores nutricionales oficiales (web del fabricante o de la cadena, en España; si no salen, una base de datos como FatSecret u Open Food Facts) de «${marca}». Haz una búsqueda por cada producto y usa sus valores por unidad con el tamaño que diga el ticket o el texto (pequeño, mediano, grande): no estimes gramos de lo que tiene valor publicado. "confianza": alta si todos los productos salen de valores publicados; media solo si alguno has tenido que estimarlo, y di cuál en "supuestos". Deja "buscar_marca" vacío.` : `"buscar_marca": si se ve, se menciona o sale en el ticket un producto de marca o de una cadena (McDonald's, Burger King, KFC, Telepizza, Starbucks…) cuya tabla nutricional NO se lee en las fotos, pon la marca y TODOS los productos a buscar (p. ej. "McDonald's España: Big Mac, patatas medianas, 6 McNuggets"); en platos caseros o si la etiqueta se lee, "".`}
"confianza": alta (etiqueta o cantidades claras), media (plato bien visible), baja (foto confusa, mezclas o cantidades ocultas). "supuestos": 1-3 notas muy cortas de lo que no se ve seguro (p. ej. "1 cda de aceite", "arroz blanco").
Usuario: hombre, ${p.edad} años, ${kg(p.altura / 100)} m, ${kg(pesoActual())} kg; objetivo ${o.plan.nombre.toLowerCase()}: ${o.kcal} kcal y ${o.prot} g de proteína al día. ${pasado ? `Es una comida de un día pasado (${fbonita(fecha)}) que apunta tarde; ese día, sin contar esta, lleva ${s.kcal} kcal y ${s.p} g de proteína. En el consejo no le digas qué comer hoy: valora brevemente cómo quedó ese día.` : `Hoy, antes de esta comida, lleva ${s.kcal} kcal y ${s.p} g de proteína. Son las ${new Date().getHours()}:00.`}
No le cambies la dieta: en "consejo" dile en UNA frase corta y práctica qué añadir o ajustar (por ejemplo, más proteína), teniendo en cuenta lo que le falta hoy.
Responde SOLO con JSON válido, sin texto alrededor: {"nombre":"nombre corto, 40 caracteres como mucho (p. ej. Menú McDonald's con nuggets)","ingredientes":[{"nombre":"Arroz blanco cocido","gramos":180,"kcal":0,"prot":0,"carb":0,"grasa":0}],"kcal":0,"prot":0,"carb":0,"grasa":0,"confianza":"media","supuestos":["..."],"buscar_marca":"","consejo":"..."}`;
}
function extraerJSON(t) { const m = String(t).match(/\{[\s\S]*\}/); if (!m) throw new Error('La IA no devolvió datos'); try { return JSON.parse(m[0]); } catch (e) { throw new Error('La IA devolvió datos ilegibles; prueba otra vez'); } }
// Normaliza el análisis de comida: números finitos y >= 0 con topes sensatos y textos de una línea de 80 caracteres como mucho
// (vuelven a los prompts); si el total falta, suma los ingredientes. Las kcal nunca se bajan solas (el alcohol da 7 kcal/g y no
// sale en 4P + 4C + 9G): solo se suben si los macros dan más de un 15 % por encima, y el aviso dice la cifra que se ve en pantalla.
function validarComida(d) {
  if (!d || typeof d !== 'object') throw new Error('La IA no devolvió datos');
  const n = (v, max) => { const x = +v; return Number.isFinite(x) && x > 0 ? Math.min(Math.round(x), max) : 0; };
  const linea = (v, max = 80) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
  const MAX = { kcal: 5000, prot: 400, carb: 700, grasa: 400 };
  const platos = (Array.isArray(d.ingredientes) ? d.ingredientes : []).filter(p => p && typeof p === 'object').slice(0, 20).map(p => ({ nombre: linea(p.nombre) || 'Plato',
    g: n(p.gramos, 3000), kcal: n(p.kcal, 5000), prot: n(p.prot, 400), carb: n(p.carb, 700), grasa: n(p.grasa, 400) }));
  platos.forEach(p => { if (!p.kcal) p.kcal = Math.min(4 * p.prot + 4 * p.carb + 9 * p.grasa, 5000); }); // sin kcal pero con macros
  const corto = (t, max) => t.length <= max ? t : t.slice(0, max).replace(/[\s,]+\S*$/, '') + '…'; // nunca cortado a media palabra
  const r = { nombre: corto(linea(d.nombre, 200), 48) || 'Comida', consejo: typeof d.consejo === 'string' ? d.consejo : '', platos,
    confianza: ['alta', 'media', 'baja'].includes(d.confianza) ? d.confianza : '', supuestos: (Array.isArray(d.supuestos) ? d.supuestos : []).map(s => linea(s, 60)).filter(Boolean).slice(0, 3), buscarMarca: linea(d.buscar_marca, 200) };
  const suma = k => platos.reduce((a, p) => a + p[k], 0);
  Object.keys(MAX).forEach(k => { r[k] = n(d[k], MAX[k]) || Math.min(suma(k), MAX[k]); });
  // Si los ingredientes explican todo el total (o más), el total es su suma: así cuadra al editar gramos.
  if (platos.length && suma('kcal') >= r.kcal) Object.keys(MAX).forEach(k => { r[k] = Math.min(suma(k), MAX[k]); });
  const calc = Math.round(4 * r.prot + 4 * r.carb + 9 * r.grasa), antes = Math.max(r.kcal, suma('kcal')); // la pantalla enseña el mayor de los dos
  if (calc > r.kcal * 1.15) r.kcal = Math.min(calc, MAX.kcal);
  const ahora = Math.max(r.kcal, suma('kcal'));
  if (ahora > antes) r.aviso = `Subí las calorías a lo que dan los macros (${miles(antes)} → ${miles(ahora)} kcal).`;
  if (!r.kcal) throw new Error('La IA no ha sabido calcularlo; añade más detalle');
  return r;
}
const conTiempo = (url, op, ms = 60000) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms); return fetch(url, { ...op, signal: ac.signal }).catch(e => { throw new Error(e.name === 'AbortError' ? 'La IA ha tardado demasiado; revisa la cobertura' : 'Sin conexión. Inténtalo otra vez'); }).finally(() => clearTimeout(t)); };
// imagen: una foto en base64 o una lista de fotos. buscar: deja a Claude buscar en internet (marcas de productos).
// op: {esquema (salida JSON garantizada; no se usa con búsqueda), esfuerzo (por defecto bajo), max (max_tokens sin búsqueda)}.
// El pensamiento cuenta dentro de max_tokens, así que se deja margen.
async function preguntarIA(prompt, imagen, buscar, op = {}) {
  const imgs = (Array.isArray(imagen) ? imagen : imagen ? [imagen] : []).filter(Boolean);
  const k = claveIA(); if (!k) throw new Error('SIN_CLAVE');
  if (k.startsWith('sk-ant-')) { // Claude (API de Anthropic), llamada directa desde el navegador
    const content = imgs.map(d => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d } })); content.push({ type: 'text', text: prompt });
    // Salidas estructuradas solo sin búsqueda (la búsqueda trae citas, que no se combinan con el formato JSON).
    const pedir = async (conBusqueda, conEsquema = !!op.esquema && !conBusqueda) => {
      const body = { model: MODELO_CHAT, max_tokens: Math.max(op.max || 0, 16000), output_config: { effort: op.esfuerzo || 'low' }, messages: [{ role: 'user', content }] };
      if (conBusqueda) body.tools = [{ type: 'web_search_20260209', name: 'web_search', max_uses: 8 }];
      if (conEsquema) body.output_config.format = { type: 'json_schema', schema: op.esquema };
      const r = await conTiempo(API_CLAUDE, { method: 'POST', headers: cabecerasClaude(k), body: JSON.stringify(body) }, conBusqueda ? 180000 : 150000);
      const j = await r.json(); const err = (j.error && j.error.message) || 'Error de Claude';
      if (!r.ok && conEsquema && /format|schema/i.test(err)) return pedir(conBusqueda, false); // si el esquema no se acepta, sin él (se valida a mano)
      if (!r.ok) throw new Error(err);
      if (j.stop_reason === 'refusal') throw new Error('La IA no ha querido analizar esto');
      if (j.stop_reason === 'max_tokens') throw new Error('Respuesta cortada; prueba otra vez');
      if (j.stop_reason === 'pause_turn') throw new Error('La búsqueda quedó a medias'); // sin "tool/search/web": así no se repite sin búsqueda (otra llamada de pago)
      if (j.stop_reason === 'schema_enforcement_failed') { // solo puede valer el último texto; si no, una vez más sin esquema
        const ult = j.content.filter(x => x.type === 'text').pop();
        try { return extraerJSON(ult && ult.text); } catch (e) { if (conEsquema) return pedir(conBusqueda, false); throw e; }
      }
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
// Reduce la foto para mandarla rápido (y una miniatura para guardar en el móvil). 1568 px de lado: lo máximo que aprovecha
// la IA; con 1024 no se leía la letra pequeña de un ticket o de una etiqueta.
async function prepararFoto(file, max = 1568) {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
  const lado = (max, q = 0.8) => { const e = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * e); cv.height = Math.round(img.height * e); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); };
  const r = { b64: lado(max).split(',')[1], mini: lado(128, 0.6) }; URL.revokeObjectURL(img.src); return r;
}

// ---------- Pestaña Cuerpo ----------
const CAMPOS = [['peso', 'Peso', 'kg'], ['grasa', 'Grasa', '%'], ['musculo', 'Músculo esquelético', 'kg'], ['tmb', 'Metabolismo basal', 'kcal'], ['visceral', 'Grasa visceral', 'nivel'], ['edadMet', 'Edad metabólica', 'años'], ['agua', 'Agua', '%']];
const CORTO = { peso: 'Peso', grasa: 'Grasa corporal', musculo: 'Músculo', tmb: 'Metabolismo basal', visceral: 'Grasa visceral', edadMet: 'Edad metabólica', agua: 'Agua' };
const PRINCIPALES = ['peso', 'grasa', 'musculo', 'tmb'], SECUNDARIOS = ['visceral', 'edadMet', 'agua'];
const BAJAR_ES_BUENO = ['grasa', 'visceral', 'edadMet'];
// Serie de una medida a lo largo de las pruebas: [{f, v}]
const serieCuerpo = k => (S.cuerpo || []).filter(x => x[k] != null && x[k] !== '').map(x => ({ f: x.fecha, v: +x[k] }));
// Cambio frente a la prueba anterior, con la fecha: "↓ 0,7 % desde el 9 nov" (verde si va hacia donde quieres)
function cambioPrueba(k, ud) {
  const s = serieCuerpo(k); if (s.length < 2) return '';
  const u = s[s.length - 1], p = s[s.length - 2], d = Math.round((u.v - p.v) * 10) / 10;
  if (!d) return `<div class="tile-d">= Igual que el ${fcorta(p.f)}</div>`;
  const bueno = BAJAR_ES_BUENO.includes(k) ? d < 0 : d > 0;
  return `<div class="tile-d ${bueno ? 'ok' : 'mal'}">${ic(d > 0 ? 'sube' : 'baja', 11)}${kg(Math.abs(d))} ${ud === 'nivel' ? 'nivel' : ud} desde el ${fcorta(p.f)}</div>`;
}
// Un color y un icono por medida (dirección A): peso verde, grasa rosa, músculo azul, basal lima (kcal)
IC.gota = '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>';
const ESTILO_CUERPO = { peso: ['var(--ok)', 'cuerpo'], grasa: ['var(--rosa)', 'gota'], musculo: ['var(--azul)', 'pesa'], tmb: ['var(--acc)', 'llama'], visceral: ['var(--rosa)', 'gota'], edadMet: ['var(--lila)', 'reloj'], agua: ['var(--azul)', 'gota'] };
const CORTO_PEQ = { visceral: 'Visceral', edadMet: 'Edad met.', agua: 'Agua' };
function tileCuerpo(k, grande) {
  const campo = CAMPOS.find(c => c[0] === k), ud = campo[2], u = ultimaPrueba(), [color, icono] = ESTILO_CUERPO[k];
  const val = k === 'peso' ? pesoActual() : u[k], s = k === 'peso' ? tendenciaPeso().filter(x => x.f > fMenos(hoy(), 56)).map(x => ({ f: x.f, v: x.t })) : serieCuerpo(k);
  const camb = k === 'peso' ? (cambioPeso() ? `<div class="tile-d ${{ ok: 'ok', mal: 'mal', neu: '' }[claseCambioPeso(cambioPeso().kg)]}">${cambioPeso().texto}</div>` : '') : cambioPrueba(k, ud);
  const mini = grande && s.length >= 3 ? gf({ pts: s, alto: 38, mini: true, color, titulo: CORTO[k] }) : '';
  return `<div class="card tile ${grande ? '' : 'peq'}">${etiquetaWidget(color, icono, grande ? (k === 'tmb' ? 'Metabolismo' : CORTO[k]) : CORTO_PEQ[k] || CORTO[k])}<div class="wn">${k === 'tmb' ? miles(val) : kg(val)}${ud === 'nivel' ? '' : `<small>${ud}</small>`}</div>${camb}${mini}</div>`;
}
// Meta de peso: cuánto falta y en cuántas semanas al ritmo actual (una horquilla, nunca una fecha inventada)
function textoMeta(meta, actual, kgSem) {
  const falta = meta - actual;
  if (Math.abs(falta) < 0.3) return 'Ya estás en tu meta';
  const t = `Faltan ${kg(Math.round(Math.abs(falta) * 10) / 10)} kg`;
  if (kgSem == null) return `${t} · con más pesajes te digo cuánto tardarás`;
  if (Math.abs(kgSem) < 0.05 || kgSem * falta < 0) return `${t} · ahora no te estás acercando: sin plazo`;
  const sem = falta / kgSem;
  if (sem > 52) return `${t} · más de un año a este ritmo`;
  const a = Math.max(1, Math.floor(sem * 0.8)), b = Math.max(a + 1, Math.ceil(sem * 1.25));
  return `${t} · entre ${a} y ${b} semanas a este ritmo`;
}
// Media de los pesajes de los últimos 7 días (null si no hay)
function mediaSemana() { const v = pesosTodos().filter(x => x.f > fMenos(hoy(), 7)).map(x => x.kg); return v.length ? media(v) : null; }
// Para el entrenador IA: la meta y cuánto falta, con la misma cuenta que se ve en Cuerpo
function iaMetaPeso() {
  const m = +(S.perfil || {}).metaPeso; if (!m) return 'sin meta de peso fijada.';
  const r = ritmoPeso();
  return `${kg(m)} kg. ${textoMeta(m, mediaSemana() ?? pesoActual(), r && r.kgSem)}.`;
}
function filaMeta(actual) {
  const m = +(S.perfil || {}).metaPeso;
  if (!m) return `<button class="mini meta-add" id="cuMeta">${ic('diana', 15)}Fijar meta de peso</button>`;
  const r = ritmoPeso();
  return `<button class="meta-w" id="cuMeta"><span class="meta-ic">${ic('diana', 18)}</span><span class="sp"><b>Meta ${kg(m)} kg</b><span>${textoMeta(m, actual, r && r.kgSem)}</span></span>${ic('lapiz', 16)}</button>`;
}
function apuntarMeta(luego) {
  const m = +(S.perfil || {}).metaPeso;
  hoja(`<div class="t2" style="margin-bottom:4px">Meta de peso</div><p class="mut sm" style="margin-bottom:14px">El peso al que quieres llegar.</p>
    <div class="row"><input class="campo sp" id="mw" type="text" inputmode="decimal" autocomplete="off" value="${m ? kg(m) : ''}" placeholder="${kg(Math.round(pesoActual()))}" aria-label="Peso objetivo en kilos" style="font-size:22px;font-weight:600;text-align:center"><span class="t3">kg</span></div>
    <button class="btn pri" id="mwok" style="margin-top:14px">Guardar</button>${m ? '<button class="btn sec2" id="mwno">Quitar meta</button>' : ''}`, luego, sh => {
    const i = $('#mw', sh), no = $('#mwno', sh); setTimeout(() => i.focus(), 250);
    $('#mwok', sh).onclick = () => { const v = +leerNum(i.value); if (!(v >= 40 && v <= 200)) { toast('Pon un peso válido'); return; }
      S.perfil = Object.assign(S.perfil || {}, { metaPeso: Math.round(v * 10) / 10 }); guardar(); cerrarHoja(); };
    if (no) no.onclick = () => { delete S.perfil.metaPeso; guardar(); cerrarHoja(); };
  });
}
function vCuerpo() {
  const o = objetivos(), l = S.cuerpo || [], u = l[l.length - 1], p = perfil();
  let h = cabecera('Composición corporal', 'Cuerpo');
  // 1 · Peso: la cifra del día en grande, su tendencia (verde) y el ritmo
  const ps = pesosTodos(), c = cambioPeso(), media7 = mediaSemana();
  h += `<div class="card peso-w">${etiquetaWidget('var(--ok)', 'cuerpo', 'Peso', `<button class="mini${!ps.length || diasEntre(ps[ps.length - 1].f, hoy()) >= 3 ? ' l' : ''}" id="cuPeso">${ic('mas', 14)}Apuntar</button>`)}${ps.length
    ? `<div class="wn xl">${kg(ps[ps.length - 1].kg)}<small>kg</small></div><div class="ws row" style="gap:8px;flex-wrap:wrap">${c ? `${chipCambioPeso()}<span>${c.corto}${media7 != null ? ` · media ${kg(Math.round(media7 * 10) / 10)} kg` : ''}</span>` : 'Apúntalo 2-3 veces por semana para ver la tendencia'}</div>${graficaTendencia()}${filaRitmo('margin-top:14px')}${filaAjusteKcal()}${filaMeta(media7 != null ? media7 : ps[ps.length - 1].kg)}`
    : gfVacio('cuerpo', 'Apunta tu peso', '2-3 veces por semana y verás tu tendencia. La prueba completa sigue siendo cada 4 semanas.', 120)}</div>`;
  // 2 · Prueba de composición: medidas en rejilla (una cifra y un color cada una) y cuándo toca la siguiente
  const prueba = ancho => u
    ? `<div class="card prueba-w${ancho ? ' ancho' : ''}${tocaPrueba() ? ' toca' : ''}">${etiquetaWidget(tocaPrueba() ? 'var(--acc)' : 'var(--sec)', 'calendario', 'Prueba')}<div class="wn">${diasDesdePrueba()}<small>${diasDesdePrueba() === 1 ? 'día' : 'días'}</small></div><div class="ws">${tocaPrueba() ? '<b class="lima">Toca repetirla</b>' : `Próxima en ${p.cadaSemanas * 7 - diasDesdePrueba()} días`}</div><button class="mini${tocaPrueba() ? ' l' : ''}" id="nuevaPrueba">${ic('mas', 14)}Prueba</button></div>`
    : `<div class="card prueba-w ancho toca">${etiquetaWidget('var(--acc)', 'calendario', 'Prueba de composición')}<div class="t3" style="margin-top:10px">Aún no tienes ninguna prueba</div><div class="ws">Pídela en el gym: báscula de bioimpedancia (InBody, Tanita…). Verás tu grasa, tu músculo y tu metabolismo.</div><button class="mini l" id="nuevaPrueba">${ic('mas', 14)}Apuntar prueba</button></div>`;
  if (u) {
    const hay = k => u[k] != null && u[k] !== '', pri = PRINCIPALES.filter(k => k !== 'peso' && hay(k)), sec = SECUNDARIOS.filter(hay);
    h += `<div class="wg tiles">${pri.map(k => tileCuerpo(k, true)).join('')}${prueba(pri.length % 2 === 0)}</div>`;
    if (sec.length) h += `<div class="wg tiles3" style="grid-template-columns:repeat(${sec.length},minmax(0,1fr))">${sec.map(k => tileCuerpo(k, false)).join('')}</div>`;
  } else h += `<div class="wg">${prueba(true)}</div>`;
  h += seccionCintura();
  h += seccionFotos();
  // Objetivo diario: kcal en lima y proteína en azul, como en Inicio y Comida
  h += `<div class="card obj">${etiquetaWidget('var(--txt)', 'diana', 'Tu objetivo diario', `<span class="t-ter xs">${o.plan.nombre}</span>`)}<div class="obj-l"><div><b class="lima">${miles(o.kcal)}</b><span>kcal</span></div><i></i><div><b style="color:var(--prot)">${o.prot}</b><span>g de proteína</span></div></div>
      <details class="obj-d"><summary>¿De dónde sale?</summary><p class="mut sm"><b class="lima">${o.plan.nombre}</b> (${o.plan.por}): ${o.gasto && o.gasto.real ? `tu gasto real ${miles(o.gasto.v)} kcal (con ${o.gasto.n} días de datos)` : `metabolismo basal ${miles(o.tmb.v)} kcal (${o.tmb.origen}) × 1,55 por tu actividad`}${o.plan.extra < 0 ? ` − ${-o.plan.extra} kcal para perder grasa` : o.plan.extra > 0 ? ` + ${o.plan.extra} kcal para construir músculo` : ' = lo que gastas: así ganas músculo y pierdes grasa a la vez'}. Proteína: ${kg(o.protKg)} g por kg. ${o.plan.extra < 0 ? 'Mira la tendencia en cada prueba: la grasa debe bajar y el músculo mantenerse. Si bajas más de 1 kg por semana, come algo más.' : o.plan.extra > 0 ? 'Mira la tendencia en cada prueba: el músculo debe subir sin que la grasa se dispare.' : 'Mira la tendencia en cada prueba: la grasa debe bajar y el músculo subir aunque el peso apenas cambie.'}</p></details></div>`;
  if (l.length) h += `<div class="card lista-w">${etiquetaWidget('var(--txt)', 'lista', 'Historial de pruebas', `<span class="t-ter xs">${l.length}</span>`)}<div class="lista hist">${l.slice().reverse().map((x, i) => {
    const pr = ['peso', 'grasa'].filter(k => x[k] != null && x[k] !== '').map(k => `<b>${kg(x[k])}</b> ${{ peso: 'kg', grasa: '% grasa', musculo: 'kg músculo' }[k]}`).join(' · '), re = ['musculo', 'tmb', 'visceral', 'edadMet', 'agua'].filter(k => x[k] != null && x[k] !== '').map(k => `${{ musculo: 'Músculo', tmb: 'Basal', visceral: 'Visceral', edadMet: 'Edad met.', agua: 'Agua' }[k]} ${k === 'tmb' ? miles(x[k]) : kg(x[k])}${k === 'agua' ? '%' : ''}`).join(' · ');
    return `<div class="it"><span class="mut sm" style="width:52px;flex:none">${fcorta(x.fecha)}</span><div class="sp"><div class="sm">${pr || '—'}</div>${re ? `<div class="t-ter xs" style="margin-top:2px">${re}</div>` : ''}</div><button class="x-suave" data-delp="${l.length - 1 - i}" aria-label="Borrar prueba">${ic('x', 15)}</button></div>`; }).join('')}</div></div>`;
  h += `<div class="card">${etiquetaWidget('var(--txt)', 'ajustes', 'Tus datos')}<div class="row datos" style="gap:8px;align-items:flex-end;margin-top:12px">
    <label class="sp mut xs">Altura<span class="campo-suf"><input class="campo" id="pa" type="number" inputmode="numeric" value="${esc(p.altura)}"><i>cm</i></span></label>
    <label class="sp mut xs">Edad<span class="campo-suf"><input class="campo" id="pe" type="number" inputmode="numeric" value="${esc(p.edad)}"><i>años</i></span></label>
    <label class="sp mut xs">Prueba cada<span class="campo-suf"><input class="campo" id="pc" type="number" inputmode="numeric" value="${esc(p.cadaSemanas)}"><i>sem</i></span></label></div></div>`;
  $('#app').innerHTML = h;
  $('#nuevaPrueba').onclick = () => nuevaPrueba(vCuerpo);
  $('#cuPeso').onclick = () => apuntarPeso(vCuerpo);
  const enSitio = () => { const y = scrollY; vCuerpo(); scrollTo(0, y); };
  cablearAjusteKcal(enSitio);
  const meta = $('#cuMeta'); if (meta) meta.onclick = () => apuntarMeta(vCuerpo);
  $('#cuCint').onclick = () => apuntarCintura(vCuerpo);
  $$('[data-rg]').forEach(b => b.onclick = () => { rangoPeso = +b.dataset.rg; const y = scrollY; vCuerpo(); scrollTo(0, y); });
  cablearFotos(vCuerpo);
  cablearGraficas($('#app'));
  $$('[data-delp]').forEach(b => b.onclick = async () => { if (await confirmar('¿Borrar esta prueba?')) { S.cuerpo.splice(+b.dataset.delp, 1); guardar(); vCuerpo(); } });
  [['pa', 'altura'], ['pe', 'edad'], ['pc', 'cadaSemanas']].forEach(([i, k]) => $('#' + i).onchange = e => { S.perfil = Object.assign(S.perfil || {}, { [k]: +e.target.value || PERFIL_BASE[k] }); guardar(); vCuerpo(); });
}
function nuevaPrueba(luego) {
  hoja(`<div class="eyebrow">Prueba de composición corporal</div><div class="t2" style="margin:6px 0 4px">Apunta lo que te dé la báscula</div><p class="mut sm" style="margin-bottom:12px">Rellena lo que tengas; lo demás déjalo vacío. Hazla siempre en condiciones parecidas (por la mañana, en ayunas, sin haber entrenado).</p>
    <label class="mut xs">Fecha<input class="campo" id="pf" type="date" value="${hoy()}"></label>
    <div class="grid-ej" style="margin-top:8px">${CAMPOS.map(([k, n, ud]) => `<label class="mut xs">${n} (${ud})<input class="campo" data-k="${k}" type="text" inputmode="decimal" autocomplete="off"></label>`).join('')}</div>
    <button class="btn pri" id="pok" style="margin-top:14px">Guardar prueba</button>`, luego, sh => {
    $('#pok', sh).onclick = () => {
      const x = { fecha: $('#pf', sh).value || hoy() };
      $$('[data-k]', sh).forEach(i => { const v = +i.value.replace(',', '.'); if (i.value !== '' && isFinite(v)) x[i.dataset.k] = v; });
      if (Object.keys(x).length < 2) { toast('Rellena al menos un dato'); return; }
      S.cuerpo = (S.cuerpo || []).concat(x).sort((a, b) => a.fecha < b.fecha ? -1 : 1); guardar(); cerrarHoja(); toast('Prueba guardada');
    };
  });
}
