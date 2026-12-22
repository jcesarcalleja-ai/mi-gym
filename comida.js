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
let diaComida = null, diaComidaEn = ''; // diaComidaEn: el día en que se eligió diaComida
const fechaComida = () => { const h = hoy(), f = diaComidaEn === h && diaComida && diaComida <= h && (fdate(h) - fdate(diaComida)) / 864e5 <= 6 ? diaComida : h; diaComidaEn = h; return diaComida = f; };
// La app sigue en memoria de un día para otro: al volver, lo que se ve es lo de hoy (si tiene algo abierto, a la siguiente)
let diaALaVista = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  const h = new Date().toDateString();
  if (document.visibilityState !== 'visible' || h === diaALaVista || ocupado()) return;
  diaALaVista = h; if (tab === 'comida' || tab === 'inicio') render();
});
const HORA_MOMENTO = { desayuno: '09:00', comida: '14:30', cena: '21:30', picoteo: '18:00' };
const textoGuardarEn = (m, fecha) => `Guardar en ${nombreMomento(m).toLowerCase()}${fecha !== hoy() ? ' del ' + DIAS[fdate(fecha).getDay()] : ''}`;

function resumenMacros(s, o, tam = 124, pasado) {
  const quedan = Math.max(0, o.kcal - s.kcal);
  const centro = pasado ? `<b>${miles(s.kcal)}</b><span>de ${miles(o.kcal)} kcal</span>` : `<b>${miles(quedan)}</b><span>kcal quedan</span>`;
  return `<div class="row" style="gap:16px;align-items:center">${anillo(s.kcal, o.kcal, tam, 11, 'var(--acc)', centro)}
    <div class="sp">${macro('Proteína', s.p, o.prot, 'var(--prot)')}${macro('Carbos', s.c, o.carb, 'var(--carb)')}${macro('Grasa', s.g, o.grasa, 'var(--grasa)')}</div></div>`;
}

// Pide a la IA y pinta el resultado editable en `res`; al guardar llama a `despues`. (Ojo: files.map(prepararFoto) pasaría el índice como
// tamaño máximo y la foto saldría vacía: por eso la flecha.)
// elegido: función que da el momento elegido AL GUARDAR (puede cambiarlo después de analizar).
// Lo que la IA marca como producto de marca se busca en internet o sale de lo recordado (valoresDeMarca; solo con Claude).
// Errores en español de calle: el navegador dice "Failed to fetch" y similares
const errorEs = m => { m = String(m || ''); return m === 'SIN_CLAVE' ? 'Falta la clave de la IA: ponla en Ajustes → Inteligencia artificial.' : /failed to fetch|networkerror|load failed|network request|sin conexi/i.test(m) ? 'Sin conexión. Inténtalo otra vez' : m || 'Algo ha fallado. Inténtalo otra vez'; };
// El resultado se ve sin tener que bajar: la hoja se desplaza hasta él
const verResultado = res => requestAnimationFrame(() => res.scrollIntoView({ block: 'start', behavior: reducido() ? 'auto' : 'smooth' }));
async function analizarComida(res, files, texto, despues, elegido, fecha) {
  files = files || []; fecha = fecha || hoy();
  const url = files[0] ? URL.createObjectURL(files[0]) : '';
  // Esqueleto con la forma del resultado (título, calorías, 3 macros, 3 filas); con foto, un barrido de "escaneo" encima
  const cargando = (t, sub) => { res.innerHTML = `<div class="card res res-carga" role="status" aria-live="polite">${url ? `<div class="scan"><img src="${url}" alt=""><i></i></div>` : ''}
    <div class="rc-cab"><span class="rc-ic">${ic('ia', 18)}</span><div class="sp"><div class="t3">${t}</div><div class="mut xs" style="margin-top:2px">${sub}</div></div></div>
    <div class="sk sk-k"></div><div class="sk-m"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div><div class="sk sk-r"></div><div class="sk sk-r"></div><div class="sk sk-r"></div></div>`; verResultado(res); };
  cargando(`Analizando${files.length > 1 ? ` ${files.length} fotos` : ''}…`, files.length > 1 ? 'Leyendo etiquetas y cantidades' : 'Midiendo la ración y los ingredientes');
  try {
    const fotos = await Promise.all(files.map(x => prepararFoto(x))), f = fotos[0] || null, b64 = fotos.map(x => x.b64);
    // Todas las fotos (no solo la primera), a tamaño medio, para que el entrenador las vea luego. Solo se guardan si guarda la comida.
    if (f) { f.grandes = []; for (const x of fotos) { try { f.grandes.push("data:image/jpeg;base64," + await reducirFoto(x.b64, 1000)); } catch (e) {} } }
    // Una pasada con las fotos y, si hay productos de marca, sus valores oficiales. corr = {previo, notas} cuando él corrige a la IA.
    const buscados = []; // lo ya buscado en este análisis no se vuelve a buscar
    const pasada = async corr => {
      const d = validarComida(await preguntarIA(promptComida(texto, fecha, corr), b64, OP_COMIDA));
      if (claveIA().startsWith('sk-ant-')) await valoresDeMarca(d, corr, buscados, l => cargando('Buscando en internet…', esc(l)));
      return d;
    };
    // Hablar con la IA: cada corrección rehace el análisis con lo que él dice; si falla, se queda el anterior.
    const notas = [];
    const pintar = d => { pintarAnalisis(res, d, f, despues, elegido, fecha, { notas, corregir: async nota => {
      notas.push(nota); cargando('Corrigiendo…', esc(nota));
      try { pintar(await pasada({ previo: d, notas })); }
      catch (e) { notas.pop(); pintar(d); toast(e.message === 'SIN_CLAVE' ? 'Falta la clave de la IA' : 'No se pudo corregir: ' + e.message); }
    } }); verResultado(res); };
    pintar(await pasada());
  } catch (e) {
    res.innerHTML = `<div class="card res res-err" role="alert"><span class="res-err-ic">${ic('aviso', 20)}</span><div class="sp"><div class="t3">No se pudo analizar</div><div class="mut sm" style="margin-top:2px">${esc(errorEs(e.message))}</div></div></div>
      <button class="btn" data-r="reintentar" style="margin-top:12px">Reintentar</button>`;
    res.querySelector('[data-r="reintentar"]').onclick = () => { const b = document.getElementById('ctok'); if (b && !b.disabled) b.click(); else analizarComida(res, files, texto, despues, elegido, fecha); };
    verResultado(res);
  } finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 400); }
}
// ---------- Productos de marca ----------
// Lo encontrado con fuente se recuerda en S.productos = [{id, marca, producto, g, kcal, p, carb, grasa, fuente, est, usos, f}], valores POR UNIDAD.
const MAX_PRODUCTOS = 150;
const claveProducto = x => sinAcentos(`${x.marca} ${x.producto}`).split(/[^a-z0-9]+/).filter(w => w && !['de', 'del', 'el', 'la', 'los', 'las', 'y', 'ud', 'uds', 'unidad', 'unidades'].includes(w)).sort().join(' ');
const mismoTam = (a, b) => a > 0 && b > 0 && a / b > 0.8 && a / b < 1.25;
const unidadDe = x => ({ marca: x.marca, producto: x.producto, g: x.g ? Math.round(x.g / x.unidades * 10) / 10 : 0, kcal: x.kcal / x.unidades });
// Prudente: misma marca, mismas palabras del producto y tamaño parecido. Si hay duda, se busca.
const recordado = u => (S.productos || []).find(p => claveProducto(p) === claveProducto(u) && mismoTam(+p.g, u.g));
function guardarProductos(l) {
  if (!l.length) return;
  const nuevos = l.map((p, i) => ({ id: 'pr' + Date.now().toString(36) + i, ...p, usos: 0, f: hoy() }));
  const resto = (S.productos || []).filter(p => !nuevos.some(n => claveProducto(n) === claveProducto(p) && (n.g === +p.g || mismoTam(n.g, +p.g))))
    .sort((a, b) => (b.usos || 0) - (a.usos || 0) || String(b.f).localeCompare(String(a.f))); // los menos usados, fuera
  S.productos = nuevos.concat(resto.slice(0, MAX_PRODUCTOS - nuevos.length));
}
// La búsqueda la hace Haiku, sin fotos: recibe los productos y devuelve los valores de una unidad con su fuente
async function buscarEnInternet(l) {
  const prompt = `Busca los valores nutricionales oficiales DE ESPAÑA de estos productos (la ficha del producto en la web española del fabricante o de la cadena; si no salen, la versión española de FatSecret u Open Food Facts; nunca la de otro país). Tienes 4 búsquedas como mucho: una por producto (marca, nombre y «información nutricional»); si hay más de 4, junta los de la misma cadena. Copia de la ficha las calorías Y las macros (proteína, carbohidratos y grasa), no solo las kcal.
Da los valores de UNA unidad tal como se cuenta aquí (si la ficha va por 100 g, calcula la unidad).
${l.map((u, i) => `${i}. ${u.marca} · ${u.producto}${u.g ? ` · cada unidad unos ${u.g} g` : ''}`).join('\n')}
Responde SOLO con JSON: {"productos":[{"i":0,"gramos":0,"kcal":0,"prot":0,"carb":0,"grasa":0,"fuente":"https://...","estimado":false}]}. "gramos": peso de una unidad. "fuente": la página de donde sale; si no encuentras un producto, no lo incluyas. "estimado": true si algún valor no está publicado y lo has calculado tú.`;
  const t = await pedirClaude({ model: MODELO_RAPIDO, max_tokens: 8000, output_config: { effort: 'low' },
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4, user_location: BUSQUEDA_WEB.user_location }], messages: [{ role: 'user', content: prompt }] }, 180000, null, USO.comidas);
  const r = extraerJSON(t).productos;
  const n = (v, max) => { const x = +v; return v !== '' && v != null && Number.isFinite(x) && x >= 0 && x <= max ? Math.round(x * 10) / 10 : null; };
  return (Array.isArray(r) ? r : []).map(y => {
    const u = y && l[+y.i]; if (!u) return null;
    // La ficha va por 100 g o por el envase entero: se pasa a la unidad que se comió. Si solo difiere algo del peso calculado a ojo, manda la ficha
    const g0 = n(y.gramos, 3000), esc = g0 && u.g && !mismoTam(g0, u.g) && (g0 === 100 || g0 >= u.g * 1.8) ? u.g / g0 : 1, v = (x, max) => { const m = n(x, max); return m == null ? null : Math.round(m * esc * 10) / 10; };
    const kcal = v(y.kcal, 5000), p = v(y.prot, 400), carb = v(y.carb, 700), grasa = v(y.grasa, 400);
    const fuente = typeof y.fuente === 'string' && /^https?:\/\/[^\s"'<>]{4,280}$/.test(y.fuente) ? y.fuente : '';
    if (!fuente || kcal == null || p == null || carb == null || grasa == null || (kcal > 20 && !(p + carb + grasa))) return null; // con kcal y sin macros es que no las encontró
    // Muy lejos de lo que se ve en la foto es que ha cogido otra unidad (por 100 g, la caja entera): vale la estimación
    const margen = g0 ? 2.5 : 1.6; // sin el peso no se sabe si va por 100 g: solo vale si se parece
    if (u.kcal > 20 && (kcal > u.kcal * margen || kcal < u.kcal / margen)) return null;
    return { marca: u.marca, producto: u.producto, g: esc === 1 && g0 ? g0 : u.g, kcal, p, carb, grasa, fuente, est: y.estimado === true };
  }).filter(Boolean);
}
const dominio = u => String(u).replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0];
// Pone los valores reales en los ingredientes de marca y rehace el total; lo demás se queda como estaba. Sin ellos, vale la estimación.
async function valoresDeMarca(d, corr, buscados, avisa) {
  const marca = d.platos.filter(x => x.marca); if (!marca.length) return;
  const faltan = [], yaBuscado = u => buscados.find(b => b.k === claveProducto(u) && (b.g === u.g || mismoTam(b.g, u.g)));
  marca.map(unidadDe).forEach(u => {
    if (recordado(u) || yaBuscado(u)) return;
    buscados.push({ k: claveProducto(u), g: u.g }); faltan.push(u);
  });
  if (faltan.length) {
    avisa(faltan.map(u => u.producto).join(', '));
    try { // si falla, vale la primera estimación
      const hallados = await buscarEnInternet(faltan.slice(0, 10)); guardarProductos(hallados);
      hallados.forEach(p => { const b = yaBuscado(faltan.find(u => claveProducto(u) === claveProducto(p))); if (b) b.p = (S.productos || []).find(x => claveProducto(x) === claveProducto(p)); });
    } catch (e) {}
  }
  const K = ['kcal', 'prot', 'carb', 'grasa'], suma = k => d.platos.reduce((a, x) => a + x[k], 0);
  const resto = Object.fromEntries(K.map(k => [k, Math.max(0, d[k] - suma(k))])), usados = [];
  const diceValores = !!corr && corr.notas.some(n => /cal\b|calor|prote|carbo|grasa|macro|\bllevan?\b/.test(sinAcentos(n)));
  marca.forEach(x => {
    const u = unidadDe(x), p = recordado(u) || (yaBuscado(u) || {}).p; if (!p) return;
    // Corrigiendo: si él habla de lo que lleva y la IA ha cambiado el valor de una unidad, manda lo que ha dicho
    const dice = diceValores || (!!corr && corr.notas.some(t => [x.kcal, Math.round(x.kcal / x.unidades)].some(v => new RegExp(`\\b${v}\\b`).test(t))));
    const a = dice && corr.previo.platos.find(y => y.marca && claveProducto(y) === claveProducto(x));
    if (a && Math.abs(x.kcal / x.unidades - a.kcal / a.unidades) > 0.05 * a.kcal / a.unidades) {
      const u1 = v => Math.round(v / x.unidades * 10) / 10; // y así se recuerda para la próxima
      Object.assign(p, { kcal: u1(x.kcal), p: u1(x.prot), carb: u1(x.carb), grasa: u1(x.grasa), fuente: '', est: false, f: hoy() }); guardarLuego(); return;
    }
    const por = v => Math.round((+v || 0) * x.unidades);
    Object.assign(x, { kcal: por(p.kcal), prot: por(p.p), carb: por(p.carb), grasa: por(p.grasa) }, +p.g ? { g: por(p.g) } : {});
    p.usos = (p.usos || 0) + 1; p.f = hoy(); usados.push(p);
  });
  if (!usados.length) return;
  K.forEach(k => { d[k] = resto[k] + suma(k); });
  delete d.aviso;
  const webs = [...new Set(usados.map(p => dominio(p.fuente)).filter(Boolean))].slice(0, 2);
  if (usados.length === d.platos.length && !usados.some(p => p.est)) d.confianza = 'alta';
  d.supuestos = [`${usados.some(p => p.est) ? 'Parte estimada; datos' : 'Datos'} de ${webs.join(' y ') || 'lo que corregiste'}`, ...d.supuestos].slice(0, 3);
  guardarLuego();
}
// Lo recordado, para corregirlo o borrarlo
function verProductos() {
  const pintar = () => hoja(`<div class="t2 hoja-t">Productos recordados</div><p class="mut sm" style="margin-bottom:10px">Valores de una unidad. No se vuelven a buscar.</p>
    <div class="card lista" style="padding:2px 14px">${(S.productos || []).map((p, i) => `<button class="it prod" data-prod="${i}"><span class="sp"><span class="t4">${esc(p.producto)}</span><span class="mut xs">${esc(p.marca || '')}${p.fuente ? ` · ${esc(dominio(p.fuente))}` : ''}</span></span><span class="mut xs">${miles(+p.kcal || 0)} kcal</span>${ic('lapiz', 16)}</button>`).join('') || '<div class="it sm mut">Ninguno</div>'}</div>`, null, sh => {
    $$('[data-prod]', sh).forEach(b => b.onclick = () => editarProducto(+b.dataset.prod, pintar));
  });
  pintar();
}
function editarProducto(i, volver) {
  const p = (S.productos || [])[i]; if (!p) return volver();
  const C = [['kcal', 'Calorías'], ['p', 'Proteína'], ['carb', 'Carbos'], ['grasa', 'Grasa']];
  hoja(`<div class="t2 hoja-t">${esc(p.producto)}<div class="mut sm" style="font-weight:500">${esc(p.marca || '')}</div></div>
    <div class="prod-e">${C.map(([k, n]) => `<label><span class="xs mut">${n}</span><input class="campo" data-pr="${k}" type="text" inputmode="decimal" value="${esc(verNum(+p[k] || 0))}" aria-label="${n}"></label>`).join('')}</div>
    <button class="btn pri" id="prOk" style="margin-top:14px">Guardar</button><button class="btn sec2" id="prNo" style="color:var(--mal)">Olvidar este producto</button>`, null, sh => {
    $('#prOk', sh).onclick = () => {
      $$('[data-pr]', sh).forEach(x => { const v = +x.value.replace(',', '.'); if (x.value.trim() && v >= 0 && v <= 5000) p[x.dataset.pr] = v; });
      p.est = false; guardar(); toast('Guardado'); volver();
    };
    $('#prNo', sh).onclick = () => { S.productos.splice(S.productos.indexOf(p), 1); guardar(); toast('Olvidado'); volver(); };
  });
}

// Resultado: calorías y macros grandes (se corrigen tocando el número), ingredientes con gramos editables (recalculan en proporción),
// ración Menos/Normal/Más (×0,75 / ×1 / ×1,25) y, abajo, "corregir a la IA" hablando (corr).
function pintarAnalisis(res, d, f, despues, elegido, fecha, corr) {
  const K = ['kcal', 'prot', 'carb', 'grasa'], R = 'kcal p carb grasa'.split(' '), RACION = [['Menos', 0.75], ['Normal', 1], ['Más', 1.25]];
  const ing = d.platos.map(x => ({ ...x, normal: x.g })); let fr = 1;
  const resto = Object.fromEntries(K.map(k => [k, Math.max(0, d[k] - ing.reduce((a, x) => a + x[k], 0))])); // lo que la IA contó fuera de la lista
  const actual = (x, k) => x.g ? x[k] * x.ahora / x.g : x[k] * fr; // con gramos: en proporción; sin ellos: según la ración
  const totales = () => Object.fromEntries(K.map(k => [k, Math.round(resto[k] * fr + ing.reduce((a, x) => a + actual(x, k), 0))]));
  ing.forEach(x => { x.ahora = x.g; });
  const conf = { alta: ['ok', 'Precisión alta'], media: ['media', 'Precisión media'], baja: ['baja', 'Precisión baja'] }[d.confianza];
  const sup = [d.confianza === 'baja' ? 'Corrige los gramos si los sabes' : '', ...d.supuestos.map(esc)].filter(Boolean).join(' · ');
  const notas = (conf ? `<span class="conf-chip ${conf[0]}"><i></i>${conf[1]}</span>` : '') + (sup ? `<span class="res-sup">${sup}</span>` : '');
  const t0 = totales();
  res.innerHTML = `<div class="card res">
    <div class="res-cab">${f ? `<img class="res-img" src="${f.mini}" alt="">` : `<span class="res-img ph">${ic('comida', 24)}</span>`}<div class="sp"><div class="t3 res-n">${esc(d.nombre || 'Comida')}</div>${notas ? `<div class="res-notas">${notas}</div>` : ''}</div></div>
    <label class="res-k"><input class="campo-n" data-r="kcal" type="number" inputmode="numeric" value="${t0.kcal}" aria-label="Calorías"><span>kcal</span><span class="res-lapiz">${ic('lapiz', 16)}</span></label>
    <div class="res-m">${[['Proteína', 'p', 'prot', 'var(--azul)'], ['Carbos', 'carb', 'carb', 'var(--ambar)'], ['Grasa', 'grasa', 'grasa', 'var(--rosa)']].map(([n, r, k, c]) => `<label class="rm" style="--c:${c}"><span class="rm-n"><i></i>${n}</span><span class="rm-v"><input class="campo-m" data-r="${r}" type="number" inputmode="numeric" value="${t0[k]}" aria-label="${n} (g)"><small>g</small></span></label>`).join('')}</div>
    <div class="xs t-ter res-hint">Toca un número para corregirlo</div>
    ${ing.length ? `<div class="res-sub"><span class="t4">Ingredientes</span><div class="tabs racion" role="group" aria-label="Ración">${RACION.map(([n, v]) => `<button data-fr="${v}" class="${v === 1 ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div class="lista res-ing">${ing.map((x, i) => `<div class="it ing"><span class="sp sm">${esc(x.nombre)}</span>${x.g ? `<label class="ing-g"><input class="campo" data-g="${i}" type="number" inputmode="numeric" min="0" value="${x.g}" aria-label="Gramos de ${esc(x.nombre)}"><span class="xs mut">g</span></label>` : ''}<span class="xs mut ing-k" data-k="${i}">${miles(x.kcal)} kcal</span></div>`).join('')}</div>` : ''}
    ${d.aviso ? `<div class="ch-aviso">${esc(d.aviso)}</div>` : ''}
    ${d.consejo ? `<div class="idea">${ic('idea', 17)}<p>${esc(d.consejo)}</p></div>` : ''}
    ${corr ? `<div class="corr"><div class="corr-t">${ic('ia', 16)}<span class="t4">¿Algo no cuadra? Díselo a la IA</span></div>${corr.notas.map(n => `<div class="corr-n">${ic('checkC', 14)}<span>${esc(n)}</span></div>`).join('')}
      <div class="corr-f"><input class="campo sp" data-r="corr" placeholder="Eran 9 y falta la bebida" enterkeyhint="send" maxlength="300" aria-label="Corregir a la IA"><button class="corr-ok" data-r="corrOk" aria-label="Enviar corrección" disabled>${ic('enviar', 18)}</button></div></div>` : ''}
    <div style="margin-top:14px">${interruptorHabitual(false, 'data-r="hab"')}</div>
    <div class="res-fin"><button class="btn pri" data-r="ok">${textoGuardarEn(elegido(), fecha)}</button></div><button class="btn sec2" data-r="no">Descartar</button></div>`;
  const campo = k => res.querySelector(`[data-r="${k}"]`), v = k => Math.max(0, Math.round(+campo(k).value || 0));
  const repintar = () => { const t = totales(); K.forEach((k, j) => { campo(R[j]).value = t[k]; }); ing.forEach((x, i) => { res.querySelector(`[data-k="${i}"]`).textContent = `${miles(actual(x, 'kcal'))} kcal`; }); };
  res.querySelectorAll('[data-g]').forEach(inp => inp.oninput = () => { const x = ing[+inp.dataset.g]; x.ahora = Math.max(0, +inp.value || 0); x.normal = x.ahora / fr; repintar(); });
  res.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => {
    fr = +b.dataset.fr; res.querySelectorAll('[data-fr]').forEach(y => y.classList.toggle('on', y === b));
    ing.forEach((x, i) => { if (x.g) { x.ahora = Math.round(x.normal * fr); res.querySelector(`[data-g="${i}"]`).value = x.ahora; } }); repintar();
  });
  res.querySelector('[data-r="ok"]').onclick = () => {
    const momento = elegido(), nombre = d.nombre || 'Comida';
    S.comidas = S.comidas || {};
    const ids = f && f.grandes.map((x, i) => { const id = 'cf' + Date.now() + i; idb.put(id, x).catch(() => {}); return id; });
    (S.comidas[fecha] = S.comidas[fecha] || []).push({ n: nombre, t: momento, kcal: v('kcal'), p: v('p'), carb: v('carb'), grasa: v('grasa'), foto: f && f.mini, fotosId: ids, consejo: d.consejo || '', h: fecha === hoy() ? new Date().toTimeString().slice(0, 5) : HORA_MOMENTO[momento] || '14:00' });
    // Solo se aprende lo que él corrigió (gramos, ración o totales): si guarda tal cual, es la estimación de la IA, no una referencia suya.
    if (ing.some(x => x.g && Math.round(x.ahora) !== x.g) || K.some((k, j) => v(R[j]) !== t0[k]))
      aprenderPlato(nombre, ing.filter(x => x.g && x.ahora).map(x => ({ n: x.nombre, g: Math.round(x.ahora) })), v('kcal'), fecha);
    if (res.querySelector('[data-r="hab"]').checked) guardarHabitual(S.comidas[fecha][S.comidas[fecha].length - 1]); // "lo de siempre": un toque, sin IA
    guardar(); toast(`${nombreMomento(momento)}${fecha !== hoy() ? ' del ' + DIAS[fdate(fecha).getDay()] : ''}: +${miles(v('kcal'))} kcal`); despues && despues();
  };
  res.querySelector('[data-r="no"]').onclick = () => { res.innerHTML = ''; };
  if (corr) {
    const ci = campo('corr'), cb = campo('corrOk'), enviar = () => { const t = ci.value.replace(/\s+/g, ' ').trim(); if (t) corr.corregir(t.slice(0, 300)); };
    ci.oninput = () => { cb.disabled = !ci.value.trim(); }; cb.onclick = enviar;
    ci.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); enviar(); } };
  }
}

// Quitar una comida a mano: sus fotos grandes se borran, salvo que algo guardado (otra comida, un «Deshacer») aún las nombre
function borrarComida(fecha, i) {
  const [c] = S.comidas[fecha].splice(i, 1); guardar();
  const queda = JSON.stringify(S);
  ((c || {}).fotosId || []).forEach(id => { if (!queda.includes(id)) idb.del(id).catch(() => {}); });
}

// Lo que queda de kcal y proteína de un día (negativo = pasado), para decidir qué comer
function quedaDe(fecha) { const o = objetivos(), s = sumar((S.comidas || {})[fecha] || []); return { kcal: Math.round(o.kcal - s.kcal), p: Math.round(o.prot - s.p) }; }
function lineaQueda(fecha) {
  const q = quedaDe(fecha), esHoy = fecha === hoy(), prot = q.p > 0 ? `<b>${q.p} g</b> de proteína` : 'proteína cumplida';
  const t = q.kcal >= 0 ? `${esHoy ? 'Te quedan' : 'Ese día quedan'} <b>${miles(q.kcal)} kcal</b> · ${prot}`
    : `${esHoy ? 'Vas' : 'Ese día vas'} <b>${miles(-q.kcal)} kcal</b> por encima · ${q.p > 0 ? `faltan ${prot}` : prot}`;
  // La carta es para pedir ahora: solo al apuntar en hoy
  return `<div class="com-queda"><p>${t}</p>${esHoy ? `<button class="mini" id="ctCarta">${ic('camara', 15)}Foto de la carta</button><input type="file" accept="image/*" id="ctCartaF" hidden>` : ''}</div>`;
}
// La foto de la carta va al entrenador con lo que le queda y la pregunta. Sin clave, el aviso del propio entrenador.
function cablearCarta(sh) {
  const b = $('#ctCarta', sh), inp = $('#ctCartaF', sh); if (!b) return;
  b.onclick = () => claveIA() ? inp.click() : abrirEntrenador();
  inp.onchange = async () => {
    const file = inp.files[0]; inp.value = ''; if (!file) return;
    let foto; try { foto = await prepararFoto(file); } catch (e) { toast('No he podido abrir esa foto'); return; }
    const q = quedaDe(hoy()), texto = `Te mando la carta. ${q.kcal >= 0 ? `Me quedan ${q.kcal} kcal` : `Ya me he pasado ${-q.kcal} kcal`} y ${q.p > 0 ? `me faltan ${q.p} g de proteína` : 'la proteína ya la tengo'} para hoy: ¿qué pido?`;
    cerrarHoja(); abrirEntrenador(); // al crear el chat vacía los adjuntos: la foto se pone después
    adjuntos = [foto]; pintarAdjuntos();
    if (enviando) { const i = $('#chQ'); i.value = texto; i.oninput(); } else enviarChat(texto);
  };
}

// Hoja para añadir comida: varias fotos (plato + envases/etiquetas) y/o texto; se analiza al pulsar "Analizar".
// opc: { fotos: [File] } ya elegidas desde la pestaña, o { escribir: true } para empezar por el texto.
// Selector de momento (también en editar comida): 4 botones con su icono
const selectorMomento = (t, attr) => `<div class="com-momsel" role="group" aria-label="Momento del día">${MOMENTOS.map(([k, n, icono]) => `<button class="${k === t ? 'on' : ''}" ${attr}="${k}" aria-pressed="${k === t}">${ic(icono, 18)}<span>${n}</span></button>`).join('')}</div>`;
const marcarMomento = (sh, attr, b) => $$(`[${attr}]`, sh).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
function anadirComida(luego, momento, fecha, opc) {
  fecha = fecha || hoy(); opc = opc || {};
  let t = momento || (fecha === hoy() ? momentoPorHora() : 'comida');
  const cab = `<div class="t2 hoja-t">Añadir comida${fecha !== hoy() ? `<div class="mut sm" style="font-weight:500;margin-top:2px">${esc(fbonita(fecha))}</div>` : ''}</div>${selectorMomento(t, 'data-m')}`;
  if (!claveIA()) { hoja(`${cab}${lineaQueda(fecha)}${filaHabituales(t)}<div class="idea sin-clave">${ic('ia', 17)}<p>Para analizar fotos con IA hace falta <b>tu clave de Claude</b>. Lo de siempre funciona sin ella.</p></div><button class="btn pri" id="irk" style="margin-top:14px">Ponerla en Ajustes</button>`, luego, sh => {
    $$('[data-m]', sh).forEach(b => b.onclick = () => { t = b.dataset.m; marcarMomento(sh, 'data-m', b); const a = $('#habOk', sh); if (a) a.lastChild.textContent = textoGuardarEn(t, fecha).replace('Guardar', 'Apuntar'); });
    cablearHabituales(sh, () => t, fecha); cablearCarta(sh); $('#irk', sh).onclick = () => { cerrarHoja(); tab = 'ajustes'; render(); }; }); return; }
  const files = [];
  hoja(`${cab}
    ${lineaQueda(fecha)}
    ${filaHabituales(t)}
    <div class="fotos-sel" id="fs"></div>
    <div class="mut xs fs-nota">Foto del plato. Si tienes, también la etiqueta.</div>
    <input class="campo" id="ct" placeholder="Detalles (opcional): cantidad, marca…" enterkeyhint="done">
    <button class="btn pri" id="ctok" style="margin-top:12px" disabled>${ic('ia', 18)}Analizar</button>
    <input type="file" accept="image/*" capture="environment" id="cf" hidden><input type="file" accept="image/*" multiple id="cg" hidden>
    <div id="cres"></div>`, luego, sh => {
    const res = $('#cres', sh), ok = $('#ctok', sh), txt = $('#ct', sh);
    let analizando = false; // mientras analiza, el botón no vale (evita pagar dos veces la misma foto)
    const puedeAnalizar = () => { ok.disabled = analizando || (!files.length && !txt.value.trim()); };
    // Sin fotos: dos baldosas grandes (cámara y galería); con fotos: miniaturas y dos huecos pequeños para añadir más
    const pintarFotos = () => {
      $('#fs', sh).classList.toggle('vacia', !files.length);
      $('#fs', sh).innerHTML = files.map((f, i) => `<div class="fs-it"><img src="${f.url}" alt=""><button data-q="${i}" aria-label="Quitar foto">${ic('x', 14)}</button></div>`).join('')
        + `<button class="fs-add cam" id="fsCam">${ic('camara', files.length ? 22 : 26)}<span>${files.length ? 'Cámara' : 'Hacer foto'}</span></button><button class="fs-add" id="fsGal">${ic('galeria', files.length ? 22 : 26)}<span>${files.length ? 'Más fotos' : 'Galería'}</span></button>`;
      $$('[data-q]', sh).forEach(b => b.onclick = () => { URL.revokeObjectURL(files[+b.dataset.q].url); files.splice(+b.dataset.q, 1); pintarFotos(); });
      $('#fsCam', sh).onclick = () => $('#cf', sh).click(); $('#fsGal', sh).onclick = () => $('#cg', sh).click();
      puedeAnalizar();
    };
    const meter = lista => { [...lista].slice(0, 6 - files.length).forEach(f => files.push({ file: f, url: URL.createObjectURL(f) })); pintarFotos(); };
    $('#cf', sh).onchange = e => { meter(e.target.files); e.target.value = ''; };
    $('#cg', sh).onchange = e => { meter(e.target.files); e.target.value = ''; };
    txt.oninput = puedeAnalizar;
    $$('[data-m]', sh).forEach(b => b.onclick = () => { t = b.dataset.m; marcarMomento(sh, 'data-m', b); const g = res.querySelector('[data-r="ok"]'); if (g) g.textContent = textoGuardarEn(t, fecha); const a = $('#habOk', sh); if (a) a.lastChild.textContent = textoGuardarEn(t, fecha).replace('Guardar', 'Apuntar'); });
    ok.onclick = async () => {
      if (analizando) return;
      analizando = true; puedeAnalizar(); ok.innerHTML = '<span class="spin"></span>Analizando';
      try { await analizarComida(res, files.map(f => f.file), txt.value.trim(), () => cerrarHoja(), () => t, fecha); } finally { analizando = false; ok.innerHTML = `${ic('ia', 18)}Analizar`; puedeAnalizar(); }
    };
    pintarFotos(); cablearHabituales(sh, () => t, fecha); cablearCarta(sh);
    if (opc.fotos) meter(opc.fotos);
    if (opc.escribir) txt.focus({ preventScroll: true }); // dentro del mismo toque: en iPhone abre el teclado
  });
}

// ---------- Pestaña Comida: el día de un vistazo ----------
IC.lapiz = '<path d="M4.5 19.5h4l10-10-4-4-10 10z"/><path d="M13 7l4 4"/>';
const LETRA_DIA = f => 'LMXJVSD'[(fdate(f).getDay() + 6) % 7];
const sieteDias = () => Array.from({ length: 7 }, (_, i) => { const d = fdate(hoy()); d.setDate(d.getDate() - 6 + i); return fstr(d); });
// Cómo fue un día de comida frente al objetivo, por kcal y proteína. La única regla (Comida y Calendario):
// 'ok' = kcal ±10 % y 85 % de la proteína · 'cerca' = kcal ±20 % y 75 % · 'lejos' · 'curso' = hoy · '' = nada apuntado
function estadoDiaComida(f, o = objetivos()) {
  const l = (S.comidas || {})[f] || []; if (!l.length) return '';
  if (f === hoy()) return 'curso';
  const s = sumar(l), d = Math.abs(s.kcal - o.kcal) / (o.kcal || 1);
  return d <= 0.1 && s.p >= o.prot * 0.85 ? 'ok' : d <= 0.2 && s.p >= o.prot * 0.75 ? 'cerca' : 'lejos';
}
const NOMBRE_ESTADO = { ok: 'en objetivo', cerca: 'cerca', lejos: 'lejos' };
// Anillos concéntricos del resumen: kcal fuera; proteína, carbos y grasa dentro. Cada uno con su color de dato.
const ANILLOS_COMIDA = [['kcal', 'kcal', 'var(--acc)', 'var(--lima-2)', '212,242,74'], ['p', 'prot', 'var(--azul)', 'var(--azul-2)', '90,200,250'], ['c', 'carb', 'var(--ambar)', 'var(--ambar-2)', '255,179,64'], ['g', 'grasa', 'var(--rosa)', 'var(--rosa-2)', '255,111,168']];
function anillosComida(s, o) {
  const an = ANILLOS_COMIDA.map(([k, ko, c1, c2, rgb], i) => {
    const r = 76 - i * 16, C = 2 * Math.PI * r, p = Math.max(0, Math.min(1, o[ko] ? s[k] / o[ko] : 0));
    return { grad: `<linearGradient id="ca-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c1}"/><stop offset="1" style="stop-color:${c2}"/></linearGradient>`,
      pista: `<circle cx="82" cy="82" r="${r}" fill="none" stroke="rgba(${rgb},.14)" stroke-width="12"/>`,
      arco: p ? `<circle cx="82" cy="82" r="${r}" fill="none" stroke="url(#ca-${k})" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - p)).toFixed(2)}" transform="rotate(-90 82 82)"/>` : '' };
  });
  return `<div class="anillo com-an"><svg viewBox="0 0 164 164" width="164" height="164" aria-hidden="true"><defs>${an.map(x => x.grad).join('')}
    <filter id="ca-brillo" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="3.5" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .4 0" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    ${an.map(x => x.pista).join('')}<g filter="url(#ca-brillo)">${an.map(x => x.arco).join('')}</g></svg><span class="com-an-ic">${ic('llama', 26)}</span></div>`;
}
// Resumen del día: anillos + lo que queda (hoy) o lo que comiste (otro día) + las tres macros
function resumenComida(s, o, esHoy) {
  const pasa = s.kcal > o.kcal * (esHoy ? 1 : 1.1); // otro día: ámbar solo si se pasó más del 10 %
  const [q, n, sub] = esHoy ? (pasa ? ['Te pasas', s.kcal - o.kcal, `kcal · llevas ${miles(s.kcal)}`] : ['Quedan', o.kcal - s.kcal, s.kcal ? `kcal · llevas ${miles(s.kcal)}` : 'kcal · aún no has apuntado nada'])
    : ['Comiste', s.kcal, s.kcal ? `kcal de ${miles(o.kcal)}` : 'kcal · no apuntaste nada'];
  const fila = (nom, v, max, c) => `<div class="mr" style="--c:${c}"><i></i>${nom}<b>${Math.round(v)}<small>/${max} g</small></b></div>`;
  return `<section class="com-res${pasa ? ' pasa' : ''}" aria-label="Resumen del día">${anillosComida(s, o)}
    <div class="com-dat"><div class="q">${q}</div><div class="n" data-cuenta>${miles(n)}</div><div class="s">${sub}</div>
    ${fila('Proteína', s.p, o.prot, 'var(--azul)')}${fila('Carbos', s.c, o.carb, 'var(--ambar)')}${fila('Grasa', s.g, o.grasa, 'var(--rosa)')}</div></section>`;
}
// Semana: un mini anillo por día (kcal; el color, estadoDiaComida); toca uno para verlo y apuntar en él
function semanaComida(fc, o) {
  const C = 2 * Math.PI * 15.5;
  return `<div class="com-sem" role="group" aria-label="Elegir día">${sieteDias().map(f => {
    const k = sumar((S.comidas || {})[f] || []).kcal, est = estadoDiaComida(f, o), p = Math.min(1, k / (o.kcal || 1)), esH = f === hoy();
    return `<button class="d ${est}${f === fc ? ' sel' : ''}${esH ? ' hoy' : ''}" data-dc="${f}" aria-pressed="${f === fc}" aria-label="${esc(fbonita(f))}: ${k ? miles(k) + ' kcal' : 'sin apuntar'}${NOMBRE_ESTADO[est] ? ', ' + NOMBRE_ESTADO[est] : ''}"><span>${esH ? 'Hoy' : LETRA_DIA(f)}</span>
      <span class="r"><svg viewBox="0 0 38 38" aria-hidden="true"><circle class="p" cx="19" cy="19" r="15.5"/>${k ? `<circle class="a" cx="19" cy="19" r="15.5" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - p)).toFixed(2)}" transform="rotate(-90 19 19)"/>` : ''}</svg><b>${fdate(f).getDate()}</b></span></button>`;
  }).join('')}</div>`;
}
function vComida() {
  const fc = fechaComida(), esHoy = fc === hoy(), o = objetivos(), l = (S.comidas || {})[fc] || [], s = sumar(l), dfc = fdate(fc);
  let h = `<div class="head"><div><div class="eyebrow">${esc(o.plan.nombre)} · ${miles(o.kcal)} kcal</div><div class="titulo">Comida</div></div></div>`;
  h += semanaComida(fc, o);
  if (!esHoy) h += `<div class="aviso-dia">${ic('calendario', 16)}<span class="sp">Estás apuntando el <b>${esc(fbonita(fc))}</b></span><button class="enlace" data-dc="${hoy()}">Volver a hoy</button></div>`;
  h += resumenComida(s, o, esHoy);
  // Añadir: foto (lo normal), galería o escribirlo
  h += `<div class="com-add"><button class="btn pri" data-ca="cam">${ic('camara', 20)}Hacer foto</button><button class="com-cuad" data-ca="gal" aria-label="Elegir fotos de la galería">${ic('galeria', 20)}</button><button class="com-cuad" data-ca="txt" aria-label="Escribir lo que has comido">${ic('lapiz', 20)}</button>
    <input type="file" accept="image/*" capture="environment" id="caCam" hidden><input type="file" accept="image/*" multiple id="caGal" hidden></div>`;
  // Un solo consejo para el día: el de la última comida analizada (ya cuenta todo lo comido); si no hay, el cálculo de lo que falta.
  // Va dentro del siguiente momento por apuntar (hoy); si no queda ninguno, encima de la lista.
  const ultimo = l.slice().sort((a, b) => (a.h || '') < (b.h || '') ? -1 : 1).reverse().find(c => c.consejo);
  const textoIdea = ultimo ? esc(ultimo.consejo) : esHoy ? consejoComida(s, o) : '';
  const idea = (cl = '') => textoIdea ? `<div class="idea${cl}">${ic('ia', 17)}<p>${textoIdea}</p></div>` : '';
  const tiene = k => l.some(c => momentoDe(c) === k), ahora = ['desayuno', 'comida', 'cena'].indexOf(momentoPorHora());
  const sig = esHoy ? ['desayuno', 'comida', 'cena'].slice(ahora < 0 ? 2 : ahora).find(k => !tiene(k)) : null;
  const hechos = MOMENTOS.filter(([k]) => tiene(k)).length;
  h += `<div class="sec com-sec"><span class="t2">${esHoy ? 'Hoy' : `${DIAS[dfc.getDay()][0].toUpperCase() + DIAS[dfc.getDay()].slice(1)} ${dfc.getDate()}`}</span><span class="mut">${hechos ? `${hechos} de 4 comidas` : 'Nada apuntado'}</span></div>`;
  if (!sig) h += idea(' suelta');
  h += `<div class="com-moms">`;
  MOMENTOS.forEach(([k, n, icono]) => {
    const it = l.map((c, i) => ({ c, i })).filter(x => momentoDe(x.c) === k), sm = sumar(it.map(x => x.c));
    h += `<section class="card mom"><div class="mh"><span class="mic">${ic(icono, 18)}</span><h3 class="t3">${n}</h3>
      ${it.length ? `<span class="mk">${miles(sm.kcal)} <small>kcal</small></span><button class="madd mas" data-add="${k}" aria-label="Añadir más a ${n.toLowerCase()}">${ic('mas', 18)}</button>`
        : `<button class="madd${k === sig ? ' sig' : ''}" data-add="${k}" aria-label="Añadir ${n.toLowerCase()}">${ic('mas', 16)}Añadir</button>`}</div>
      ${it.map(({ c, i }) => `<div class="plato-sw"><button class="plato-del" data-delc="${i}" tabindex="-1" aria-label="Borrar ${esc(c.n)}">${ic('basura', 18)}<span>Borrar</span></button><div class="plato" data-edc="${i}" role="button" tabindex="0">
        <span class="ft">${c.foto ? `<img src="${esc(c.foto)}" alt="">` : `<span class="ph ${k}">${esc((c.n || '?').trim().charAt(0).toUpperCase())}</span>`}</span>
        <div class="sp"><div class="plato-n">${esc(c.n)}</div><div class="plato-h">${[esc(c.h), it.length > 1 ? `${miles(c.kcal)} kcal` : ''].filter(Boolean).join(' · ')}</div>
        <div class="mac"><span style="--c:var(--azul)">P ${esc(c.p || 0)}</span><span style="--c:var(--ambar)">C ${esc(c.carb || 0)}</span><span style="--c:var(--rosa)">G ${esc(c.grasa || 0)}</span></div></div></div></div>`).join('')}
      ${k === sig ? idea() : ''}</section>`;
  });
  h += `</div>`;
  // Últimos 7 días: barras de kcal con el objetivo; el color es estadoDiaComida (rayas = hoy, a medias)
  const dias = sieteDias(), tot = dias.map(f => sumar((S.comidas || {})[f] || [])), cerrados = tot.filter((t, i) => t.kcal >= 800 && dias[i] !== hoy());
  const pts7 = dias.map((f, i) => { const t = tot[i], r = o.kcal ? t.kcal / o.kcal : 0, dd = fdate(f);
    return { f, v: t.kcal, r, prot: Math.round(t.p), est: !t.kcal ? '' : f === hoy() ? 'hoy' : estadoDiaComida(f, o), etq: LETRA_DIA(f), dia: `${DIAS[dd.getDay()].slice(0, 3)} ${dd.getDate()}` }; });
  const defs = `<svg class="cg-defs" width="0" height="0" aria-hidden="true"><defs><linearGradient id="cg-ok" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--lima-2)"/></linearGradient>
    <linearGradient id="cg-cerca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ambar)"/><stop offset="1" style="stop-color:var(--ambar-2)"/></linearGradient>
    <linearGradient id="cg-lejos" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--mal)"/><stop offset="1" stop-color="#b32a22"/></linearGradient>
    <pattern id="cg-rayas" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgba(212,242,74,.2)"/><rect width="4" height="8" fill="rgba(212,242,74,.55)"/></pattern>
    <filter id="cg-luz" x="-60%" y="-40%" width="220%" height="180%"><feDropShadow dx="0" dy="-4" stdDeviation="6" flood-color="#d4f24a" flood-opacity=".4"/></filter></defs></svg>`;
  h += `<div class="sec"><span class="t2">Últimos 7 días</span>${cerrados.length ? `<span class="mut">Media ${miles(cerrados.reduce((a, t) => a + t.kcal, 0) / cerrados.length)} kcal</span>` : ''}</div>
    <div class="card com-graf">${tot.some(t => t.kcal) ? defs + `<div class="cg-z">${gf({ tipo: 'barras', pts: pts7, meta: o.kcal, alto: 176, fmt: v => miles(v), titulo: 'Calorías de los últimos 7 días', unidad: 'kcal',
      tip: p => p.v ? [`${miles(p.v)} kcal · ${p.prot} g prot`, `${p.dia[0].toUpperCase() + p.dia.slice(1)} · ${Math.round(p.r * 100)} % del objetivo`] : ['Sin apuntar', p.dia[0].toUpperCase() + p.dia.slice(1)] })}</div>`
      + `<div class="gf-ley cg-ley"><span>Kcal y proteína:</span><span><i class="ok"></i>En objetivo</span><span><i class="cerca"></i>Cerca</span><span><i class="lejos"></i>Lejos</span>${tot[6].kcal ? '<span><i class="hoy"></i>Hoy</span>' : ''}</div>` : gfVacio('comida', 'Aún no hay días apuntados', 'Apunta lo que comas y verás aquí tu semana.')}</div>`;
  h += seccionGasto();
  $('#app').innerHTML = h;
  $$('[data-edc]').forEach(b => { b.onclick = e => { const w = b.parentElement; if (w._mov) { w._mov = false; return; } if (w._abierto) { w._cerrar(); return; } editarComida(fc, +b.dataset.edc, vComida); };
    b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }; });
  $$('[data-dc]').forEach(b => b.onclick = () => { diaComida = b.dataset.dc; vComida(); scrollTo(0, 0); llenar($('.com-res')); });
  $$('[data-add]').forEach(b => b.onclick = () => anadirComida(vComida, b.dataset.add, fc));
  // Sin clave de IA, los tres abren la hoja (con lo de siempre y el aviso); con clave, la foto abre la cámara directamente
  $$('[data-ca]').forEach(b => b.onclick = () => { const q = b.dataset.ca; if (q === 'txt' || !claveIA()) anadirComida(vComida, null, fc, { escribir: q === 'txt' }); else $(q === 'cam' ? '#caCam' : '#caGal').click(); });
  ['#caCam', '#caGal'].forEach(id => $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) anadirComida(vComida, null, fc, { fotos: f }); });
  $$('[data-delc]').forEach(b => b.onclick = async () => { if (await confirmar('¿Borrar esta comida?')) { borrarComida(fc, +b.dataset.delc); vComida(); } });
  cablearDeslizar();
  cablearGraficas($('#app'));
  cifraHoyGf();
}
// La cifra de hoy encima de su barra (como en la maqueta); se recoloca si cambia el ancho
function cifraHoyGf() {
  const z = $('.com-graf .cg-z'), b = z && $('.gf-bar.hoy', z); if (!z) return;
  let e = $('.cg-hoy', z); if (!b) { if (e) e.remove(); return; }
  const r = b.getBBox(), v = sumar((S.comidas || {})[hoy()] || []).kcal;
  if (!e) { e = document.createElement('em'); e.className = 'cg-hoy'; z.appendChild(e); }
  e.textContent = miles(v); e.style.left = (r.x + r.width / 2) + 'px'; e.style.top = ($('.gf', z).offsetTop + r.y) + 'px';
}
addEventListener('resize', () => requestAnimationFrame(cifraHoyGf));
// Deslizar un plato a la izquierda enseña "Borrar" (como en iOS); en reposo no hay nada. El toque normal abre el editor.
function cablearDeslizar() {
  const ABIERTO = 84; let abierta = null;
  $$('.plato-sw').forEach(w => {
    const f = $('.plato', w), d = $('.plato-del', w); let x0 = null, y0 = 0, dx = 0, base = 0, h = false;
    const poner = (x, anima) => { f.style.transition = anima ? 'transform .24s cubic-bezier(.2,.8,.2,1)' : 'none'; f.style.transform = x ? `translateX(${x}px)` : ''; d.style.opacity = Math.min(1, -x / 40); w.classList.toggle('mueve', !!x); };
    w._cerrar = () => { w._abierto = false; if (abierta === w) abierta = null; poner(0, true); };
    f.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; if (abierta && abierta !== w) abierta._cerrar(); x0 = e.clientX; y0 = e.clientY; base = w._abierto ? -ABIERTO : 0; h = false; });
    f.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; if (!h && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) h = true; if (h) { w._mov = true; poner(Math.max(-ABIERTO - 24, Math.min(0, base + dx))); } });
    const fin = () => { if (x0 == null) return; x0 = null; if (!h) return; const x = Math.max(-ABIERTO - 24, Math.min(0, base + dx)); if (x < -ABIERTO / 2) { w._abierto = true; abierta = w; poner(-ABIERTO, true); } else w._cerrar(); setTimeout(() => { w._mov = false; }, 50); };
    f.addEventListener('pointerup', fin); f.addEventListener('pointercancel', fin);
  });
}
