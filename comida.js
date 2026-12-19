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
  return `<div class="row" style="gap:16px;align-items:center">${anillo(s.kcal, o.kcal, tam, 11, 'var(--acc)', centro)}
    <div class="sp">${macro('Proteína', s.p, o.prot, 'var(--prot)')}${macro('Carbos', s.c, o.carb, 'var(--carb)')}${macro('Grasa', s.g, o.grasa, 'var(--grasa)')}</div></div>`;
}

// Pide a la IA y pinta el resultado editable en `res`; al guardar llama a `despues`. (Ojo: files.map(prepararFoto) pasaría el índice como
// tamaño máximo y la foto saldría vacía: por eso la flecha.)
// elegido: función que da el momento elegido AL GUARDAR (puede cambiarlo después de analizar).
// Si la IA ve una marca sin etiqueta legible, segunda pasada con búsqueda en internet (solo con Claude).
// Errores en español de calle: el navegador dice "Failed to fetch" y similares
const errorEs = m => { m = String(m || ''); return m === 'SIN_CLAVE' ? 'Falta la clave de la IA: ponla en Ajustes → Inteligencia artificial.' : /failed to fetch|networkerror|load failed|network request|sin conexi/i.test(m) ? 'Sin conexión. Inténtalo otra vez' : m || 'Algo ha fallado. Inténtalo otra vez'; };
// El resultado se ve sin tener que bajar: la hoja se desplaza hasta él
const verResultado = res => requestAnimationFrame(() => res.scrollIntoView({ block: 'start', behavior: reducido() ? 'auto' : 'smooth' }));
async function analizarComida(res, files, texto, despues, elegido, fecha) {
  files = files || []; fecha = fecha || hoy();
  const url = files[0] ? URL.createObjectURL(files[0]) : '';
  // Esqueleto con la forma del resultado (título, calorías, 3 macros, 3 filas); con foto, un barrido de "escaneo" encima
  const cargando = (t, sub) => { res.innerHTML = `<div class="card res res-carga" role="status" aria-live="polite">${url ? `<div class="scan"><img src="${url}" alt=""><i></i></div>` : ''}
    <div class="t3">${t}</div><div class="mut xs" style="margin-top:2px">${sub}</div>
    <div class="sk sk-k"></div><div class="sk-m"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div><div class="sk sk-r"></div><div class="sk sk-r"></div><div class="sk sk-r"></div></div>`; verResultado(res); };
  cargando(`Analizando${files.length > 1 ? ` ${files.length} fotos` : ''}…`, files.length > 1 ? 'Leyendo etiquetas y cantidades' : 'Midiendo la ración y los ingredientes');
  try {
    const fotos = await Promise.all(files.map(x => prepararFoto(x))), f = fotos[0] || null, b64 = fotos.map(x => x.b64);
    // Una pasada (y otra con búsqueda si hay marca o cadena). corr = {previo, notas} cuando él corrige a la IA.
    const pasada = async corr => {
      let d = validarComida(await preguntarIA(promptComida(texto, fecha, '', corr), b64, false, OP_COMIDA));
      if (d.buscarMarca && claveIA().startsWith('sk-ant-')) {
        cargando('Buscando en internet…', esc(d.buscarMarca));
        try { d = validarComida(await preguntarIA(promptComida(texto, fecha, d.buscarMarca, corr), b64, true, OP_COMIDA)); } catch (e) {} // si falla, vale la primera estimación
      }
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
// Resultado: calorías y macros grandes (se corrigen tocando el número), ingredientes con gramos editables (recalculan en proporción),
// ración Menos/Normal/Más (×0,75 / ×1 / ×1,25) y, abajo, "corregir a la IA" hablando (corr).
function pintarAnalisis(res, d, f, despues, elegido, fecha, corr) {
  const K = ['kcal', 'prot', 'carb', 'grasa'], R = 'kcal p carb grasa'.split(' '), RACION = [['Menos', 0.75], ['Normal', 1], ['Más', 1.25]];
  const ing = d.platos.map(x => ({ ...x, normal: x.g })); let fr = 1;
  const resto = Object.fromEntries(K.map(k => [k, Math.max(0, d[k] - ing.reduce((a, x) => a + x[k], 0))])); // lo que la IA contó fuera de la lista
  const actual = (x, k) => x.g ? x[k] * x.ahora / x.g : x[k] * fr; // con gramos: en proporción; sin ellos: según la ración
  const totales = () => Object.fromEntries(K.map(k => [k, Math.round(resto[k] * fr + ing.reduce((a, x) => a + actual(x, k), 0))]));
  ing.forEach(x => { x.ahora = x.g; });
  const conf = { alta: ['var(--ok)', 'Precisión alta'], media: ['var(--carb)', 'Precisión media'], baja: ['var(--mal)', 'Precisión baja: corrige los gramos si los sabes'] }[d.confianza];
  const notas = [conf ? `<i class="conf" style="background:${conf[0]}"></i>${conf[1]}` : '', ...d.supuestos.map(esc)].filter(Boolean).join(' · ');
  const t0 = totales();
  res.innerHTML = `<div class="card res">
    <div class="res-cab">${f ? `<img class="res-img" src="${f.mini}" alt="">` : `<span class="res-img ph">${ic('comida', 22)}</span>`}<div class="sp"><div class="t3 res-n">${esc(d.nombre || 'Comida')}</div>${notas ? `<div class="xs mut" style="margin-top:2px;line-height:1.4">${notas}</div>` : ''}</div></div>
    <div class="res-k"><input class="campo-n" data-r="kcal" type="number" inputmode="numeric" value="${t0.kcal}" aria-label="Calorías"><span>kcal</span></div>
    <div class="res-m">${[['Proteína', 'p', 'prot', 'var(--prot)'], ['Carbos', 'carb', 'carb', 'var(--carb)'], ['Grasa', 'grasa', 'grasa', 'var(--grasa)']].map(([n, r, k, c]) => `<label class="rm"><span class="rm-n"><i style="background:${c}"></i>${n}</span><span class="rm-v"><input class="campo-m" data-r="${r}" type="number" inputmode="numeric" value="${t0[k]}" aria-label="${n} (g)"><small>g</small></span></label>`).join('')}</div>
    <div class="xs t-ter res-hint">Toca un número para corregirlo</div>
    ${ing.length ? `<div class="tabs racion" style="margin:16px 0 4px">${RACION.map(([n, v]) => `<button data-fr="${v}" class="${v === 1 ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="lista">${ing.map((x, i) => `<div class="it ing"><span class="sp sm">${esc(x.nombre)}</span>${x.g ? `<label class="ing-g"><input class="campo" data-g="${i}" type="number" inputmode="numeric" min="0" value="${x.g}" aria-label="Gramos de ${esc(x.nombre)}"><span class="xs mut">g</span></label>` : ''}<span class="xs mut ing-k" data-k="${i}">${Math.round(x.kcal)} kcal</span></div>`).join('')}</div>` : ''}
    ${d.aviso ? `<div class="ch-aviso">${esc(d.aviso)}</div>` : ''}
    ${d.consejo ? `<div class="consejo">${ic('idea', 16)}<span>${esc(d.consejo)}</span></div>` : ''}
    ${corr ? `<div class="corr"><div class="t4">¿Algo no cuadra? Díselo a la IA</div>${corr.notas.map(n => `<div class="corr-n">${ic('checkC', 14)}<span>${esc(n)}</span></div>`).join('')}
      <div class="corr-f"><input class="campo sp" data-r="corr" placeholder="Eran 9 y falta la bebida" enterkeyhint="send" maxlength="300" aria-label="Corregir a la IA"><button class="corr-ok" data-r="corrOk" aria-label="Enviar corrección" disabled>${ic('enviar', 18)}</button></div></div>` : ''}
    <div style="margin-top:14px">${interruptorHabitual(false, 'data-r="hab"')}</div>
    <div style="margin-top:14px"><button class="btn pri" data-r="ok">${textoGuardarEn(elegido(), fecha)}</button><button class="btn sec2" data-r="no">Descartar</button></div></div>`;
  const campo = k => res.querySelector(`[data-r="${k}"]`), v = k => Math.max(0, Math.round(+campo(k).value || 0));
  const repintar = () => { const t = totales(); K.forEach((k, j) => { campo(R[j]).value = t[k]; }); ing.forEach((x, i) => { res.querySelector(`[data-k="${i}"]`).textContent = `${Math.round(actual(x, 'kcal'))} kcal`; }); };
  res.querySelectorAll('[data-g]').forEach(inp => inp.oninput = () => { const x = ing[+inp.dataset.g]; x.ahora = Math.max(0, +inp.value || 0); x.normal = x.ahora / fr; repintar(); });
  res.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => {
    fr = +b.dataset.fr; res.querySelectorAll('[data-fr]').forEach(y => y.classList.toggle('on', y === b));
    ing.forEach((x, i) => { if (x.g) { x.ahora = Math.round(x.normal * fr); res.querySelector(`[data-g="${i}"]`).value = x.ahora; } }); repintar();
  });
  res.querySelector('[data-r="ok"]').onclick = () => {
    const momento = elegido(), nombre = d.nombre || 'Comida';
    S.comidas = S.comidas || {};
    (S.comidas[fecha] = S.comidas[fecha] || []).push({ n: nombre, t: momento, kcal: v('kcal'), p: v('p'), carb: v('carb'), grasa: v('grasa'), foto: f && f.mini, consejo: d.consejo || '', h: fecha === hoy() ? new Date().toTimeString().slice(0, 5) : HORA_MOMENTO[momento] || '14:00' });
    // Solo se aprende lo que él corrigió (gramos, ración o totales): si guarda tal cual, es la estimación de la IA, no una referencia suya.
    if (ing.some(x => x.g && Math.round(x.ahora) !== x.g) || K.some((k, j) => v(R[j]) !== t0[k]))
      aprenderPlato(nombre, ing.filter(x => x.g && x.ahora).map(x => ({ n: x.nombre, g: Math.round(x.ahora) })), v('kcal'), fecha);
    if (res.querySelector('[data-r="hab"]').checked) guardarHabitual(S.comidas[fecha][S.comidas[fecha].length - 1]); // "lo de siempre": un toque, sin IA
    guardar(); toast(`${nombreMomento(momento)}${fecha !== hoy() ? ' del ' + DIAS[fdate(fecha).getDay()] : ''}: +${v('kcal')} kcal`); despues && despues();
  };
  res.querySelector('[data-r="no"]').onclick = () => { res.innerHTML = ''; };
  if (corr) {
    const ci = campo('corr'), cb = campo('corrOk'), enviar = () => { const t = ci.value.replace(/\s+/g, ' ').trim(); if (t) corr.corregir(t.slice(0, 300)); };
    ci.oninput = () => { cb.disabled = !ci.value.trim(); }; cb.onclick = enviar;
    ci.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); enviar(); } };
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
    <div class="mut xs" style="margin:10px 0 12px">Foto del plato. Si tienes, también la etiqueta.</div>
    <input class="campo" id="ct" placeholder="Detalles (opcional): cantidad, marca…">
    <button class="btn pri" id="ctok" style="margin-top:12px" disabled>${ic('ia', 18)}Analizar</button>
    <input type="file" accept="image/*" capture="environment" id="cf" hidden><input type="file" accept="image/*" multiple id="cg" hidden>
    <div id="cres"></div>`, luego, sh => {
    const res = $('#cres', sh), ok = $('#ctok', sh), txt = $('#ct', sh);
    let analizando = false; // mientras analiza, el botón no vale (evita pagar dos veces la misma foto)
    const puedeAnalizar = () => { ok.disabled = analizando || (!files.length && !txt.value.trim()); };
    const pintarFotos = () => {
      $('#fs', sh).innerHTML = files.map((f, i) => `<div class="fs-it"><img src="${f.url}" alt=""><button data-q="${i}" aria-label="Quitar foto">${ic('x', 14)}</button></div>`).join('')
        + `<button class="fs-add" id="fsCam">${ic('camara', 22)}<span>Cámara</span></button><button class="fs-add" id="fsGal">${ic('galeria', 22)}<span>${files.length ? 'Más fotos' : 'Galería'}</span></button>`;
      $$('[data-q]', sh).forEach(b => b.onclick = () => { URL.revokeObjectURL(files[+b.dataset.q].url); files.splice(+b.dataset.q, 1); pintarFotos(); });
      $('#fsCam', sh).onclick = () => $('#cf', sh).click(); $('#fsGal', sh).onclick = () => $('#cg', sh).click();
      puedeAnalizar();
    };
    const meter = lista => { [...lista].slice(0, 6 - files.length).forEach(f => files.push({ file: f, url: URL.createObjectURL(f) })); pintarFotos(); };
    $('#cf', sh).onchange = e => { meter(e.target.files); e.target.value = ''; };
    $('#cg', sh).onchange = e => { meter(e.target.files); e.target.value = ''; };
    txt.oninput = puedeAnalizar;
    $$('[data-m]', sh).forEach(b => b.onclick = () => { t = b.dataset.m; $$('[data-m]', sh).forEach(x => x.classList.toggle('on', x === b)); const g = res.querySelector('[data-r="ok"]'); if (g) g.textContent = textoGuardarEn(t, fecha); const a = $('#habOk', sh); if (a) a.lastChild.textContent = textoGuardarEn(t, fecha).replace('Guardar', 'Apuntar'); });
    ok.onclick = async () => {
      if (analizando) return;
      analizando = true; puedeAnalizar(); ok.innerHTML = '<span class="spin"></span>Analizando';
      try { await analizarComida(res, files.map(f => f.file), txt.value.trim(), () => cerrarHoja(), () => t, fecha); } finally { analizando = false; ok.innerHTML = `${ic('ia', 18)}Analizar`; puedeAnalizar(); }
    };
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
  h += `<div class="card">${resumenMacros(s, o, 112, !esHoy)}</div>
    <div class="card" style="margin-top:12px"><div class="row" style="gap:8px;margin-bottom:6px"><span class="lima">${ic('idea', 18)}</span><span class="t3">${esHoy ? 'Para hoy' : 'Ese día'}</span>${ultimo ? `<span class="mut xs sp" style="text-align:right">tras ${esc(nombreMomento(momentoDe(ultimo)).toLowerCase())}</span>` : ''}</div>
    <div class="sm" style="color:var(--sec);line-height:1.5">${ultimo ? esc(ultimo.consejo) : esHoy ? consejoComida(s, o) : (l.length ? `${s.kcal} de ${o.kcal} kcal y ${s.p} de ${o.prot} g de proteína.` : 'No apuntaste nada este día. Añádelo abajo.')}</div></div>`;
  MOMENTOS.forEach(([k, n, icono]) => {
    const it = l.map((c, i) => ({ c, i })).filter(x => momentoDe(x.c) === k), sm = sumar(it.map(x => x.c));
    h += `<div class="momento" style="margin-top:12px"><div class="momento-h"><span class="icono">${ic(icono, 18)}</span><div class="sp"><div class="t3">${n}</div><div class="mut xs">${it.length ? `${sm.kcal} kcal · ${sm.p} g proteína` : k === 'picoteo' ? (esHoy ? 'Lo que tomes entre horas' : 'Lo que tomaste entre horas') : 'Sin registrar'}</div></div>
      <button class="mini ${it.length ? '' : 'l'}" data-add="${k}">${ic('mas', 16)}${it.length ? 'Más' : 'Añadir'}</button></div>
      ${it.map(({ c, i }) => `<div class="plato-sw"><button class="plato-del" data-delc="${i}" tabindex="-1" aria-label="Borrar ${esc(c.n)}">${ic('basura', 18)}<span>Borrar</span></button><div class="plato" data-edc="${i}" role="button" tabindex="0">${c.foto ? `<img src="${c.foto}" alt="">` : `<span class="ph ${k}">${esc((c.n || '?').trim().charAt(0).toUpperCase())}</span>`}<div class="sp"><div class="t4 plato-n">${esc(c.n)}</div>
        <div class="xs mut" style="margin-top:2px">${c.h ? c.h + ' · ' : ''}${c.kcal} kcal · <span style="color:var(--prot)">P ${c.p}</span> · <span style="color:var(--carb)">C ${c.carb || 0}</span> · <span style="color:var(--grasa)">G ${c.grasa || 0}</span></div>
</div></div></div>`).join('')}</div>`;
  });
  // últimos 7 días: barras con el objetivo; verde = dentro del ±10 %, gris = por debajo, ámbar = te pasas
  const dias = Array.from({ length: 7 }, (_, i) => { const d = fdate(hoy()); d.setDate(d.getDate() - 6 + i); return fstr(d); });
  const tot = dias.map(f => sumar((S.comidas || {})[f] || [])), cerrados = tot.filter((t, i) => t.kcal >= 800 && dias[i] !== hoy());
  const pts7 = dias.map((f, i) => { const t = tot[i], r = o.kcal ? t.kcal / o.kcal : 0, dd = fdate(f);
    return { f, v: t.kcal, r, est: !t.kcal ? '' : f === hoy() ? 'hoy' : r > 1.1 ? 'alto' : r >= 0.9 ? 'ok' : 'bajo', etq: 'LMXJVSD'[(dd.getDay() + 6) % 7], dia: `${DIAS[dd.getDay()].slice(0, 3)} ${dd.getDate()}` }; });
  h += `<div class="sec"><span class="t2">Últimos 7 días</span>${cerrados.length ? `<span class="mut">Media ${miles(cerrados.reduce((a, t) => a + t.kcal, 0) / cerrados.length)} kcal</span>` : ''}</div>
    <div class="card">${tot.some(t => t.kcal) ? gf({ tipo: 'barras', pts: pts7, meta: o.kcal, alto: 176, fmt: v => miles(v), titulo: 'Calorías de los últimos 7 días', unidad: 'kcal',
      tip: p => p.v ? [`${miles(p.v)} kcal`, `${p.dia[0].toUpperCase() + p.dia.slice(1)} · ${Math.round(p.r * 100)} % del objetivo`] : ['Sin apuntar', p.dia[0].toUpperCase() + p.dia.slice(1)] })
      + `<div class="gf-ley"><span><i style="background:var(--acc)"></i>En objetivo (±10 %)</span><span><i style="background:var(--s3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)"></i>Por debajo</span><span><i style="background:var(--ambar)"></i>Te pasas</span></div>` : gfVacio('comida', 'Aún no hay días apuntados', 'Apunta lo que comas y verás aquí tu semana.')}</div>`;
  h += seccionGasto();
  $('#app').innerHTML = h;
  $$('[data-edc]').forEach(b => { b.onclick = e => { const w = b.parentElement; if (w._mov) { w._mov = false; return; } if (w._abierto) { w._cerrar(); return; } editarComida(fc, +b.dataset.edc, vComida); };
    b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }; });
  $$('[data-dc]').forEach(b => b.onclick = () => { diaComida = b.dataset.dc; vComida(); scrollTo(0, 0); });
  $$('[data-add]').forEach(b => b.onclick = () => anadirComida(vComida, b.dataset.add, fc));
  $$('[data-delc]').forEach(b => b.onclick = async () => { if (await confirmar('¿Borrar esta comida?')) { S.comidas[fc].splice(+b.dataset.delc, 1); guardar(); vComida(); } });
  cablearDeslizar();
  cablearGraficas($('#app'));
}
// Deslizar un plato a la izquierda enseña "Borrar" (como en iOS); en reposo no hay nada. El toque normal abre el editor.
function cablearDeslizar() {
  const ABIERTO = 84; let abierta = null;
  $$('.plato-sw').forEach(w => {
    const f = $('.plato', w), d = $('.plato-del', w); let x0 = null, y0 = 0, dx = 0, base = 0, h = false;
    const poner = (x, anima) => { f.style.transition = anima ? 'transform .24s cubic-bezier(.2,.8,.2,1)' : 'none'; f.style.transform = x ? `translateX(${x}px)` : ''; d.style.opacity = Math.min(1, -x / 40); };
    w._cerrar = () => { w._abierto = false; if (abierta === w) abierta = null; poner(0, true); };
    f.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; if (abierta && abierta !== w) abierta._cerrar(); x0 = e.clientX; y0 = e.clientY; base = w._abierto ? -ABIERTO : 0; h = false; });
    f.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; if (!h && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) h = true; if (h) { w._mov = true; poner(Math.max(-ABIERTO - 24, Math.min(0, base + dx))); } });
    const fin = () => { if (x0 == null) return; x0 = null; if (!h) return; const x = Math.max(-ABIERTO - 24, Math.min(0, base + dx)); if (x < -ABIERTO / 2) { w._abierto = true; abierta = w; poner(-ABIERTO, true); } else w._cerrar(); setTimeout(() => { w._mov = false; }, 50); };
    f.addEventListener('pointerup', fin); f.addEventListener('pointercancel', fin);
  });
}
