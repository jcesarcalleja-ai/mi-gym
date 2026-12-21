'use strict';
// ================= Entrenador IA =================
// Chat dentro de la app con Claude (o Gemini si la clave es de Google). Ve rutina, series, comentarios,
// composición corporal y comida, y propone cambios concretos que se aplican con un botón.
// Historial: S.chat = [{rol: 'yo'|'ia', txt, cambios?, aplicados?}]. Pesos propuestos: S.proxPeso = {ejId: kg}.
// El prompt se parte en dos: lo ESTABLE (instrucciones + catálogo + memoria, en chat.js) va en `system` con caché;
// lo que cambia (contextoIA, abajo) viaja en el último mensaje del usuario, fuera del prefijo cacheado.

// Catálogo para el prompt estable: sin los de tipo Discos (no se proponen salvo que él los pida; ver catalogoDiscosIA)
// Máquinas que él ha dicho que NO hay en su gimnasio: fuera del catálogo que ve la IA y no se pueden proponer
const noHay = id => (S.noHay || []).includes(id);
const catalogoIA = () => catalogo().filter(e => e.tipo !== 'Discos' && !noHay(e.id)).map(e => `${e.id}=${e.nombre} [${e.grupo}, ${e.tipo}]`).join('; ');
// ¿El último mensaje del usuario (antes de `hasta`) pide discos? (menciona discos sin negarlos)
const niegaDiscos = t => /\b(sin|no|nada de|nunca|evita\w*)\b[^.!?\n]{0,25}\bdiscos?\b/.test(t);
function mencionaDiscos(hasta) {
  const m = (S.chat || []).slice(0, hasta).reverse().find(x => x.rol === 'yo'), t = sinAcentos(m && m.txt);
  return !!t && !niegaDiscos(t) && /\bdiscos?\b/.test(t);
}
// "lun 21-12" para el calendario del contexto
const diaCorto = f => { const d = fdate(f); return `${DIAS[d.getDay()].slice(0, 3)} ${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const hace = f => { const n = Math.round((fdate(hoy()) - fdate(f)) / 864e5); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`; };

// Próximos 7 días con su día de la semana (la IA no tiene que calcular fechas): qué entreno toca o descanso
function calendarioIA() {
  const f0 = hoy(), plan = planFuturo(fstr(new Date(fdate(f0).getTime() + 6 * 864e5)));
  return Array.from({ length: 7 }, (_, i) => {
    const f = fstr(new Date(fdate(f0).getTime() + i * 864e5)), d = S.dias[f] || {}, pd = (S.planDia || {})[f];
    const et = d.estado === 'fui' ? 'ya entrenó' : d.estado === 'no' ? 'no fue' : plan[f] ? `gym: ${nombreDia(plan[f])}` : pd === 'descanso' ? 'descanso (lo pidió)' : 'descanso';
    return `${i === 0 ? 'hoy ' : ''}${diaCorto(f)} (${et})`;
  }).join('; ');
}

// ---------- Alertas calculadas en JS (la IA no hace las cuentas) ----------
// Reutiliza gastoReal / ritmoPeso / fuerzaMantenida de progreso.js sin tocarlas. Cada alerta: { k: tipo, t: texto, ej? }.
function alertasIA() {
  const L = [], f0 = hoy(), o = objetivos(), sal = S.salud || {};
  const validos = n => { const l = []; for (let i = 1; i <= n; i++) { const f = fMenos(f0, i), c = (S.comidas || {})[f] || [], s = sumar(c); if (c.length >= 2 && s.kcal >= 1000) l.push(s); } return l; };
  // 1) déficit excesivo sostenido: lo que come frente a lo que gasta (gasto real si ya hay datos)
  const d7 = validos(7);
  if (d7.length >= 4) {
    const come = Math.round(media(d7.map(s => s.kcal))), gasto = Math.round(gastoReal().v), def = gasto - come;
    if (def > 900 || come < 1800) L.push({ k: 'deficit', t: `déficit excesivo: come ${come} kcal de media (${d7.length} últimos días con comida apuntada) y gasta ~${gasto}${def > 0 ? ` (−${def} al día)` : ''}` });
  }
  // 2) bajada de peso por encima del 1 % semanal
  const r = ritmoPeso();
  if (r && -r.p > 1) L.push({ k: 'peso', t: `baja ${pct1(r.p)} % del peso por semana (más del 1 %: riesgo de perder músculo)` });
  // 3) proteína baja varios días
  const d5 = validos(5), bajas = d5.filter(s => s.p < o.prot * 0.8);
  if (d5.length >= 3 && bajas.length >= 3) L.push({ k: 'proteina', t: `proteína baja ${bajas.length} de los últimos ${d5.length} días (media ${Math.round(media(d5.map(s => s.p)))} g; objetivo ${o.prot} g)` });
  // 4) ejercicios estancados: su mejor 1RM estimado no sube desde hace 3 sesiones o más
  const enRutina = new Set(S.rutina.flatMap(d => d.ejercicios.map(x => x.ej))), est = [];
  Object.entries(S.logs).forEach(([id, l]) => {
    if (!enRutina.has(id) || l.length < 4 || diasEntre(l[l.length - 1].fecha, f0) > 28) return;
    const b = l.map(x => Math.max(0, ...x.sets.map(e1))), mx = Math.max(...b), desde = b.length - 1 - b.findIndex(v => v >= mx * 0.995);
    if (mx > 0 && desde >= 3) est.push({ id, n: desde });
  });
  est.sort((a, b) => b.n - a.n).slice(0, 3).forEach(x => L.push({ k: 'estancado', ej: x.id, t: `${ej(x.id).nombre} estancado: ${x.n} sesiones sin subir su mejor marca` }));
  // 5) semanas sin cumplir el objetivo de entrenos (las 2 últimas completas, solo si ya entrenaba antes)
  const obj = objetivoSemana(), w1 = fMenos(lunes(f0), 7), w2 = fMenos(lunes(f0), 14), primero = Object.keys(S.dias).filter(f => S.dias[f].estado === 'fui').sort()[0];
  if (primero && primero <= w2 && entrenosSemana(w1) < obj && entrenosSemana(w2) < obj) L.push({ k: 'semanas', t: `2 semanas seguidas sin llegar a ${obj} entrenos (${entrenosSemana(w2)} y ${entrenosSemana(w1)})` });
  // 6) pocos pasos
  const pasos = []; for (let i = 1; i <= 7; i++) { const x = sal[fMenos(f0, i)]; if (x && x.pasos > 0) pasos.push(x.pasos); }
  if (pasos.length >= 3 && media(pasos) < META_PASOS() * 0.6) L.push({ k: 'pasos', t: `pocos pasos: ${Math.round(media(pasos))} de media (meta ${META_PASOS()})` });
  // 7) fuerza bajando
  const fz = fuerzaMantenida();
  if (fz && fz.nivel === 'rojo') L.push({ k: 'fuerza', t: `la fuerza baja un ${pct1(fz.m)} % frente a hace 4-6 semanas` });
  return L;
}

// Solo los DATOS que cambian (el prompt estable está en chat.js). Cada bloque vacío se omite.
function contextoIA() {
  const o = objetivos(), p = perfil(), f0 = hoy();
  const rutina = S.rutina.map(d => `"${d.nombre}" [dia="${d.id}"]: ` + d.ejercicios.map(x => `${x.ej} (${ej(x.ej).nombre}) ${x.s}x${x.r[0]}-${x.r[1]}, descanso ${x.d}s, sube de ${ej(x.ej).inc || 2.5} en ${ej(x.ej).inc || 2.5} kg`).join('; ')).join('\n');
  const hist = Object.entries(S.logs).map(([id, l]) => `${id} (${ej(id).nombre}): ` + l.slice(-4).map(x => `${x.fecha}: ${x.sets.map(s => `${s.kg}x${s.reps}`).join(',')}${x.nota ? ` [comentario: ${x.nota}]` : ''}`).join(' | ')).join('\n') || 'sin entrenos aún';
  // Orden real en que hizo los ejercicios los últimos días (importa: llega cansado a lo que hace después)
  const fechas = [...new Set(Object.values(S.logs).flatMap(l => l.map(x => x.fecha)))].sort().slice(-3);
  const ordenDias = fechas.map(f => { const xs = Object.entries(S.logs).map(([id, l]) => ({ id, x: l.find(z => z.fecha === f) })).filter(o => o.x).sort((a, b) => (a.x.orden || 99) - (b.x.orden || 99));
    return `${f}: ` + xs.map(o => `${ej(o.id).nombre}${o.x.hora ? ` (${o.x.hora})` : ''}`).join(' → '); }).join('\n');
  const cuerpo = (S.cuerpo || []).map(x => `${x.fecha}: ` + CAMPOS.filter(([k]) => x[k] != null).map(([k, n, u]) => `${n} ${x[k]} ${u}`).join(', ')).join('\n');
  const dias = Object.keys(S.comidas || {}).sort().slice(-7).map(f => { const s = sumar(S.comidas[f]); return `${f}: ${s.kcal} kcal, ${s.p} g proteína`; }).join('\n') || 'sin registros';
  const asist = Object.entries(S.dias).filter(([, x]) => x.estado === 'fui').map(([f]) => f).sort().slice(-12).join(', ') || 'ninguno';
  const alertas = alertasIA(), ajustes = Object.keys(S.ajustes || {}).length ? JSON.stringify(S.ajustes) : '';
  const discos = mencionaDiscos() ? catalogo().filter(e => e.tipo === 'Discos').map(e => `${e.id}=${e.nombre} [${e.grupo}]`).join('; ') : '';
  return [
    `HOY: ${f0} (${DIAS[new Date().getDay()]}).`,
    `PERFIL: hombre, ${p.edad} años, ${p.altura} cm, ${kg(pesoActual())} kg.`,
    `OBJETIVO NUTRICIÓN: ${o.plan.nombre}, ${o.kcal} kcal y ${o.prot} g proteína al día (gasto estimado por fórmula ${Math.round(o.tmb.v * 1.55)} kcal, que ya incluye una actividad normal: no le sumes encima las kcal activas; metabolismo basal ${o.tmb.v}).`,
    alertas.length ? `ALERTAS (calculadas por la app; si alguna es relevante para lo que te pregunta, menciónala en 1 frase): ${alertas.map(a => a.t).join('; ')}.` : '',
    `PRÓXIMOS 7 DÍAS: ${calendarioIA()}.`,
    `OBJETIVO SEMANAL: ${objetivoSemana()} entrenos; esta semana lleva ${entrenosSemana(lunes(f0))}. Días de gym fijos: ${diasGym().map(i => DIAS[(i + 1) % 7]).join(', ')}. Próximo entreno de la rotación: ${proximo().nombre}.`,
    `RUTINA ACTUAL (se rota por orden):\n${rutina}`,
    `ÚLTIMAS SESIONES POR EJERCICIO:\n${hist}`,
    ordenDias ? `ORDEN REAL DE LOS EJERCICIOS (lo de después se hace con más fatiga):\n${ordenDias}` : '',
    `DÍAS ENTRENADOS RECIENTES: ${asist}`,
    cuerpo ? `COMPOSICIÓN CORPORAL:\n${cuerpo}` : '',
    `PESAJES RECIENTES: ${pesosTodos().slice(-10).map(x => `${x.f} ${x.kg} kg`).join(', ') || 'ninguno'}`,
    `GASTO REAL (comida apuntada + pesajes + pasos): ${iaGasto()}`,
    `RITMO DE PESO: ${iaRitmo()}`,
    `CINTURA (cm): ${iaCintura()}`,
    `¿MANTIENE LA FUERZA? (mejor 1RM estimado, últimas 2 semanas vs hace 4-6): ${iaFuerza()}`,
    `RÉCORDS: ${records().slice(0, 10).map(r => `${ej(r.id).nombre} ${r.s.kg}x${r.s.reps} (${r.fecha})`).join('; ') || 'ninguno'}`,
    entrenoEnCurso(),
    contextoSalud(),
    contextoSueno(),
    contextoAgua(),
    `COMIDA ÚLTIMOS DÍAS:\n${dias}`,
    `COMIDA DE HOY: ${(S.comidas || {})[f0] && S.comidas[f0].length ? (() => { const s = sumar(S.comidas[f0]); return `${s.kcal} kcal y ${s.p} g de proteína en ${S.comidas[f0].length} comidas apuntadas hasta ahora (le quedan ${Math.max(0, o.kcal - s.kcal)} kcal y ${Math.max(0, o.prot - s.p)} g de proteína)`; })() : 'aún no ha apuntado nada'}.`,
    ajustes ? `AJUSTES DE MÁQUINAS: ${ajustes}` : '',
    contextoPendientes(),
    `METAS QUE PUEDES CAMBIAR: pasos ${META_PASOS()} al día; agua ${objetivoVasos()} vasos al día${(S.perfil || {}).metaVasos ? ' (la fijó él)' : ' (calculada por su peso)'}.`,
    `LO YA APLICADO (no lo repitas mientras siga vigente; si los datos de hoy lo justifican, sí puedes proponer algo nuevo): ${pendientesIA()}`,
    discos ? `MÁQUINAS DE TIPO DISCOS (solo las usa porque él las ha pedido ahora): ${discos}` : '',
  ].filter(Boolean).join('\n');
}


// Repinta la pantalla de detrás del chat (calendario, inicio…) tras cambiar el plan de días
const refrescar = () => { if (['cal', 'inicio', 'hoy'].includes(tab)) setTimeout(() => { if (!$('#chatp')) render(); }, 0); };
const existeEj = id => catalogo().some(e => e.id === id);
// Item del entreno en curso por id de ejercicio (null si no hay entreno o no está)
const itemActivo = id => S.activa ? S.activa.items.find(x => x.ej === id) : null;
const pendientes = it => it.sets.filter(s => !s.hecho);
// Rango numérico; opcional = puede faltar (se usa el valor por defecto al aplicar)
const enRango = (v, min, max, opcional) => (opcional && v == null) || ((typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(+v) && +v >= min && +v <= max);
const entero = (v, min, max, opcional) => enRango(v, min, max, opcional) && (v == null || Number.isInteger(+v));
// Los ejercicios de tipo "Discos" solo valen si el último mensaje del usuario (antes de `hasta`) los pide: menciona discos
// (no "sin discos") o el nombre o el id de ese ejercicio.
const sinAcentos = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function pideDiscos(id, hasta) {
  const m = (S.chat || []).slice(0, hasta).reverse().find(x => x.rol === 'yo'), t = sinAcentos(m && m.txt);
  if (!t) return false;
  if (niegaDiscos(t)) return false;
  const nombre = sinAcentos(ej(id).nombre).replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  return /\bdiscos?\b/.test(t) || (!!nombre && t.includes(nombre)) || t.split(/[^a-z0-9_]+/).includes(id.toLowerCase());
}
const sinDiscos = (id, hasta) => existeEj(id) && !noHay(id) && (ej(id).tipo !== 'Discos' || pideDiscos(id, hasta));
const KCAL_SUELO = 1800;
// La IA a veces escribe el nombre del entreno en "dia" en vez de su id interno: se traduce al id
function normalizarDia(c) {
  if (c && typeof c === 'object' && typeof c.dia === 'string' && !S.rutina.some(d => d.id === c.dia)) { const d = S.rutina.find(x => sinAcentos(x.nombre) === sinAcentos(c.dia)); if (d) c.dia = d.id; }
  // y para marcar o quitar un pendiente puede dar su texto en vez del id: se fija el id (y el texto, para la tarjeta)
  if (c && typeof c === 'object' && (c.tipo === 'pendiente_hecho' || c.tipo === 'pendiente_quitar')) { const p = pendienteDe(c); if (p) { c.id = p.id; c.txt = p.txt; } }
  return c;
}
// Texto corto de la IA: espacios juntos y sin los de los extremos
const limpio = t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
const textoOk = (t, max) => typeof t === 'string' && limpio(t).length >= 1 && limpio(t).length <= max;
// Pendiente propio activo al que se refiere el cambio: por id, o por su texto (igual, o que lo contenga) si solo hay uno así
function pendienteDe(c) {
  const l = pendientesPropios();
  if (typeof c.id === 'string' && c.id) { const p = l.find(x => x.id === c.id); if (p) return p; }
  const t = typeof c.txt === 'string' ? sinAcentos(limpio(c.txt)) : ''; if (!t) return null;
  const igual = l.filter(p => sinAcentos(p.txt) === t); if (igual.length) return igual.length === 1 ? igual[0] : null;
  const pareci = l.filter(p => { const q = sinAcentos(p.txt); return q.includes(t) || t.includes(q); });
  return pareci.length === 1 ? pareci[0] : null;
}
const repsOk = (c, opcional) => entero(c.r0, 1, 30, opcional) && entero(c.r1, 1, 30, opcional) && (c.r0 == null || c.r1 == null || +c.r0 <= +c.r1);
// hasta: nº de mensajes del chat que cuentan como "lo que pidió" (al aplicar, los anteriores a la propuesta).
// Cambio general: corregir o borrar CUALQUIER dato guardado por su ruta en S ("comidas.2026-12-21.1.kcal"). Siempre con Deshacer.
const PROHIBIDOS_DATO = ['chat', 'chatId', 'correcciones', 'version'];
function rutaDato(r) {
  if (typeof r !== 'string' || r.length > 200) return null;
  const p = r.split('.'); if (!p.length || p.some(x => !x) || PROHIBIDOS_DATO.includes(p[0]) || !(p[0] in S)) return null;
  let o = S; for (const k of p.slice(0, -1)) { if (o == null || typeof o !== 'object' || !(k in o)) return null; o = o[k]; }
  if (o == null || typeof o !== 'object') return null;
  const ult = p[p.length - 1]; if (Array.isArray(o) && !/^\d+$/.test(ult)) return null;
  return { o, k: Array.isArray(o) ? +ult : ult, top: p[0] };
}
function validoDato(c) {
  const r = rutaDato(c.ruta); if (!r || !textoOk(c.desc, 120)) return false;
  if (c.borrar === true) return r.k in r.o;
  if (!('valor' in c) || JSON.stringify(c.valor).length > 4000) return false;
  const v = r.o[r.k]; if (v !== undefined && v !== null && c.valor !== null && typeof v !== typeof c.valor) return false; // mismo tipo que lo que había
  return r.k in r.o || !Array.isArray(r.o) || r.k === r.o.length; // posición = longitud: añade al final
}
function validoCambio(c, hasta = (S.chat || []).length) {
  if (!c || typeof c !== 'object' || typeof c.tipo !== 'string') return false;
  if (c.ej != null && typeof c.ej !== 'string') return false;
  const sd = id => sinDiscos(id, hasta);
  // fecha real (ida y vuelta por Date: 2026-99-99 no vale), de hoy a un año como mucho
  const fechaOk = f => { if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return false; const d = fdate(f); return fstr(d) === f && f >= hoy() && (d - fdate(hoy())) / 864e5 <= 365; };
  if (c.tipo === 'dias_gym') return Array.isArray(c.dias) && c.dias.length > 0 && c.dias.every(d => entero(d, 0, 6));
  if (c.tipo === 'descansar' || c.tipo === 'entrenar') return fechaOk(c.fecha) && !(S.dias[c.fecha] && S.dias[c.fecha].estado === 'fui');
  if (c.tipo === 'objetivo') return Object.keys(MODOS).includes(c.modo) && (!c.kcal || enRango(c.kcal, KCAL_SUELO, 4999)); // suelo calórico: nunca por debajo
  if (c.tipo.startsWith('ahora_')) {
    const it = itemActivo(c.ej); if (!it) return false;
    if (c.tipo === 'ahora_peso') return enRango(c.kg, 0, 400) && pendientes(it).length > 0;
    if (c.tipo === 'ahora_series') return entero(c.s, 1, 8) && +c.s >= it.sets.filter(s => s.hecho).length;
    if (c.tipo === 'ahora_reps') return entero(c.r, 3, 20) && pendientes(it).length > 0;
    if (c.tipo === 'ahora_descanso') return enRango(c.d, 30, 300);
    if (c.tipo === 'ahora_lados') return typeof c.lados === 'boolean';
    if (c.tipo === 'ahora_fallo') return pendientes(it).length > 0;
    if (c.tipo === 'ahora_cambiar') return sd(c.por) && !itemActivo(c.por) && !it.sets.some(s => s.hecho);
    if (c.tipo === 'ahora_quitar') return !it.sets.some(s => s.hecho);
    return false;
  }
  if (c.tipo === 'peso') return existeEj(c.ej) && enRango(c.kg, 0, 400);
  // El resto de la app: Pendiente, Salud, agua, cuerpo, comida y ajustes de máquina
  if (c.tipo === 'no_hay') return existeEj(c.ej) && !noHay(c.ej);
  if (c.tipo === 'dato') return validoDato(c);
  if (c.tipo === 'empezar') return !S.activa && S.rutina.some(x => x.id === c.dia);
  if (c.tipo === 'pendiente') return textoOk(c.txt, MAX_PEND_TXT);
  if (c.tipo === 'pendiente_hecho' || c.tipo === 'pendiente_quitar') return !!pendienteDe(c);
  if (c.tipo === 'meta_pasos') return entero(c.pasos, 2000, 40000);
  if (c.tipo === 'meta_agua') return entero(c.vasos, 4, 20);
  if (c.tipo === 'agua') return entero(c.vasos, 0, 30);
  if (c.tipo === 'pesaje') return enRango(c.kg, 30, 250);
  if (c.tipo === 'cintura') return enRango(c.cm, 40, 200);
  if (c.tipo === 'comida') return textoOk(c.n, 60) && enRango(c.kcal, 0, 3000) && enRango(c.p, 0, 300) && enRango(c.carb, 0, 600, true) && enRango(c.grasa, 0, 300, true) && (c.momento == null || MOMENTOS.some(m => m[0] === c.momento));
  if (c.tipo === 'ajuste_maquina') return existeEj(c.ej) && typeof c.txt === 'string' && limpio(c.txt).length <= 80;
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return false;
  if (c.tipo === 'nombre_dia') return textoOk(c.nombre, 40) && !/^(d[ií]a\s*)?[a-z]$/i.test(limpio(c.nombre)); // nunca «Día A»
  const tiene = id => d.ejercicios.some(x => x.ej === id);
  if (c.tipo === 'anadir') return sd(c.ej) && !tiene(c.ej) && entero(c.s, 1, 8, true) && repsOk(c, true) && enRango(c.d, 30, 300, true) && entero(c.pos, 0, 50, true);
  if (!tiene(c.ej)) return false;
  if (c.tipo === 'cambiar') return sd(c.por) && !tiene(c.por);
  if (c.tipo === 'series') return entero(c.s, 1, 8) && repsOk(c);
  if (c.tipo === 'descanso') return enRango(c.d, 30, 300);
  if (c.tipo === 'lados') return typeof c.lados === 'boolean';
  return c.tipo === 'quitar';
}
// Las propuestas caducan: las de "ahora" solo valen en el entreno en que se hicieron; el resto, 7 días.
function vigente(m, c) {
  if (c.tipo.startsWith('ahora_')) return !!S.activa && c.sesion === S.activa.inicio;
  return !m.f || (fdate(hoy()) - fdate(m.f)) / 864e5 <= 7;
}
// Todo lo que viene de la IA se pinta escapado o convertido a número (puede traer HTML inyectado)
function textoCambio(c) {
  const n = id => esc(ej(id).nombre), dia = () => esc(nombreDia(c.dia)), num = v => esc(kg(+v || 0));
  const f = ({
    peso: () => `${n(c.ej)}: próxima vez <b>${num(c.kg)} kg</b>`,
    series: () => `${dia()} · ${n(c.ej)}: <b>${num(c.s)} × ${num(c.r0)}-${num(c.r1)}</b>`,
    descanso: () => `${dia()} · ${n(c.ej)}: descanso <b>${esc(tdesc(+c.d))}</b>`,
    cambiar: () => `${dia()}: ${n(c.ej)} → <b>${n(c.por)}</b>`,
    anadir: () => `${dia()}: añadir <b>${n(c.ej)}</b> ${num(c.s || 3)} × ${num(c.r0 || 6)}-${num(c.r1 || 8)}`,
    quitar: () => `${dia()}: quitar <b>${n(c.ej)}</b>`,
    dias_gym: () => `Tus días de gym: <b>${esc([...new Set((c.dias || []).map(Number))].sort().map(i => DIAS[(i + 1) % 7]).join(', '))}</b>`,
    descansar: () => `<b>${esc(fbonita(c.fecha))}</b>: descanso`,
    entrenar: () => `<b>${esc(fbonita(c.fecha))}</b>: toca entrenar`,
    objetivo: () => `Objetivo de comida: <b>${esc((MODOS[c.modo] || {}).nombre)}</b>${c.kcal ? ` · ${num(c.kcal)} kcal` : ''}`,
    ahora_peso: () => `Ahora · ${n(c.ej)}: series que quedan a <b>${num(c.kg)} kg</b>`,
    ahora_series: () => `Ahora · ${n(c.ej)}: <b>${num(c.s)} series</b> en total`,
    ahora_reps: () => `Ahora · ${n(c.ej)}: busca <b>${num(c.r)} reps</b> en las que quedan`,
    ahora_descanso: () => `Ahora · ${n(c.ej)}: descanso de <b>${esc(tdesc(Math.round(+c.d)))}</b>`,
    ahora_fallo: () => `Ahora · ${n(c.ej)}: <b>última serie al fallo</b>`,
    ahora_cambiar: () => `Ahora · ${n(c.ej)} → <b>${n(c.por)}</b>`,
    ahora_quitar: () => `Ahora · quitar <b>${n(c.ej)}</b> de hoy`,
    ahora_lados: () => `Ahora · ${n(c.ej)}: <b>${c.lados ? 'series por brazo (I / D)' : 'sin separar brazos'}</b>`,
    lados: () => `${dia()} · ${n(c.ej)}: <b>${c.lados ? 'series por brazo (I / D)' : 'sin separar brazos'}</b>`,
    no_hay: () => `No hay en tu gimnasio: <b>${n(c.ej)}</b>`,
    empezar: () => `Empezar ya: <b>${dia()}</b>`,
    dato: () => `${c.borrar ? 'Borrar' : 'Corregir'}: <b>${esc(limpio(c.desc))}</b>`,
    pendiente: () => `Pendiente: <b>${esc(limpio(c.txt))}</b>`,
    pendiente_hecho: () => `Hecho en Pendiente: <b>${esc(limpio(c.txt))}</b>`,
    pendiente_quitar: () => `Quitar de Pendiente: <b>${esc(limpio(c.txt))}</b>`,
    meta_pasos: () => `Meta de pasos: <b>${esc(miles(+c.pasos))}</b> al día`,
    meta_agua: () => `Objetivo de agua: <b>${num(c.vasos)} vasos</b> al día`,
    agua: () => `Agua de hoy: <b>${num(c.vasos)} ${+c.vasos === 1 ? 'vaso' : 'vasos'}</b>`,
    pesaje: () => `Peso de hoy: <b>${num(c.kg)} kg</b>`,
    cintura: () => `Cintura de hoy: <b>${num(c.cm)} cm</b>`,
    comida: () => `${esc(nombreMomento(c.momento || momentoPorHora()))}: <b>${esc(limpio(c.n))}</b> · ${esc(Math.round(+c.kcal || 0))} kcal, ${esc(Math.round(+c.p || 0))} g proteína`,
    ajuste_maquina: () => `${n(c.ej)}: ajuste <b>${esc(limpio(c.txt) || 'sin apuntar')}</b>`,
    nombre_dia: () => `Entreno renombrado: <b>${esc(limpio(c.nombre))}</b>`,
  })[c.tipo];
  return f ? f() : '';
}
// Lo mismo en texto plano (sin etiquetas ni entidades) para el historial y el prompt; esc() se aplica al pintarlo.
const planoCambio = c => textoCambio(c).replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|#39|amp);/g, (m, e) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' })[e]);
function aplicarCambio(c) {
  if (c.tipo === 'peso') { S.proxPeso = S.proxPeso || {}; S.proxPeso[c.ej] = +c.kg; return; }
  if (c.tipo === 'no_hay') { S.noHay = [...new Set((S.noHay || []).concat(c.ej))]; return; }
  if (c.tipo === 'empezar') { const i = S.rutina.findIndex(x => x.id === c.dia); setTimeout(() => { if (!S.activa && i >= 0) { tab = 'hoy'; empezar(i); } }, 0); return; }
  if (c.tipo === 'dato') { const r = rutaDato(c.ruta); if (c.borrar) { if (Array.isArray(r.o)) r.o.splice(r.k, 1); else delete r.o[r.k]; } else r.o[r.k] = JSON.parse(JSON.stringify(c.valor)); refrescar(); return; }
  if (c.tipo === 'dias_gym') { const d = [...new Set(c.dias.map(Number))].sort((a, b) => a - b); S.perfil = Object.assign(S.perfil || {}, { diasGym: d, objetivoSemanal: d.length }); refrescar(); return; }
  if (c.tipo === 'descansar' || c.tipo === 'entrenar') { S.planDia = S.planDia || {}; S.planDia[c.fecha] = c.tipo === 'descansar' ? 'descanso' : 'entreno'; refrescar(); return; }
  if (c.tipo === 'objetivo') { S.perfil = Object.assign(S.perfil || {}, { modo: c.modo, kcalManual: +c.kcal || 0 }); return; }
  if (CAMPO_CAMBIO[c.tipo] || c.tipo === 'meta_pasos' || c.tipo === 'meta_agua' || c.tipo === 'comida') {
    const f = hoy(), d10 = v => Math.round(+v * 10) / 10;
    if (c.tipo === 'pendiente') nuevoPendiente(c.txt, 'ia');
    if (c.tipo === 'pendiente_hecho') pendienteDe(c).hecho = f;
    if (c.tipo === 'pendiente_quitar') { const p = pendienteDe(c); S.pendientes = S.pendientes.filter(x => x !== p); }
    if (c.tipo === 'meta_pasos') S.perfil = Object.assign(S.perfil || {}, { metaPasos: +c.pasos });
    if (c.tipo === 'meta_agua') S.perfil = Object.assign(S.perfil || {}, { metaVasos: +c.vasos });
    if (c.tipo === 'agua') S.agua = Object.assign(S.agua || {}, { [f]: +c.vasos });
    if (c.tipo === 'pesaje') S.pesos = (S.pesos || []).filter(x => x.f !== f).concat({ f, kg: d10(c.kg) }).slice(-400);
    if (c.tipo === 'cintura') S.cintura = (S.cintura || []).filter(x => x.f !== f).concat({ f, cm: d10(c.cm) }).slice(-200);
    if (c.tipo === 'comida') { const h = new Date().toTimeString().slice(0, 5); S.comidas = S.comidas || {}; (S.comidas[f] = S.comidas[f] || []).push({ n: limpio(c.n), t: c.momento || momentoPorHora(h), kcal: Math.round(+c.kcal), p: Math.round(+c.p), carb: Math.round(+c.carb || 0), grasa: Math.round(+c.grasa || 0), h }); }
    if (c.tipo === 'ajuste_maquina') { const v = limpio(c.txt); if (v) S.ajustes[c.ej] = v; else delete S.ajustes[c.ej]; }
    refrescar(); return;
  }
  if (c.tipo.startsWith('ahora_')) { // solo el entreno de hoy; el plan no se toca
    const a = S.activa, it = itemActivo(c.ej);
    if (c.tipo === 'ahora_peso') pendientes(it).forEach(s => { s.kg = +c.kg; });
    if (c.tipo === 'ahora_series') { const n = Math.max(1, +c.s); while (it.sets.length < n) { const l = it.sets[it.sets.length - 1]; it.sets.push({ kg: l ? l.kg : '', reps: '', hecho: false, ant: '—', ph: it.r[1] }); } while (it.sets.length > n && !it.sets[it.sets.length - 1].hecho) it.sets.pop(); }
    if (c.tipo === 'ahora_reps') pendientes(it).forEach(s => { s.ph = +c.r; });
    if (c.tipo === 'ahora_descanso') it.d = Math.round(+c.d);
    if (c.tipo === 'ahora_lados') it.lados = c.lados;
    if (c.tipo === 'ahora_fallo') { const p = pendientes(it); p[p.length - 1].fallo = true; }
    if (c.tipo === 'ahora_cambiar') { it.ej = c.por; const o = ej(c.por).ori; it.sets.forEach(s => { s.kg = o ?? ''; s.ant = '—'; }); }
    if (c.tipo === 'ahora_quitar') a.items.splice(a.items.indexOf(it), 1);
    if (tab === 'hoy') setTimeout(() => { if (!$('#chatp')) render(); }, 0);
    return;
  }
  const d = S.rutina.find(x => x.id === c.dia), i = d.ejercicios.findIndex(x => x.ej === c.ej);
  if (c.tipo === 'nombre_dia') { d.nombre = limpio(c.nombre); refrescar(); return; }
  if (c.tipo === 'series') Object.assign(d.ejercicios[i], { s: Math.max(1, +c.s || 3), r: [+c.r0 || 6, +c.r1 || 8] });
  if (c.tipo === 'descanso') d.ejercicios[i].d = Math.max(30, +c.d || 90);
  if (c.tipo === 'lados') { if (c.lados) d.ejercicios[i].lados = true; else delete d.ejercicios[i].lados; if (S.activa && S.activa.rutina === d.id) { const it = itemActivo(c.ej); if (it) it.lados = c.lados; } }
  if (c.tipo === 'cambiar') d.ejercicios[i].ej = c.por;
  if (c.tipo === 'quitar') d.ejercicios.splice(i, 1);
  if (c.tipo === 'anadir') d.ejercicios.splice(Math.min(d.ejercicios.length, Math.max(0, c.pos ?? d.ejercicios.length)), 0, { ej: c.ej, s: +c.s || 3, r: [+c.r0 || 6, +c.r1 || 8], d: +c.d || 90 });
  if (['anadir', 'cambiar', 'quitar'].includes(c.tipo)) d.ejercicios = alternar(d.ejercicios, S.propios); // siempre alternando grupos
}

// ---------- Deshacer ----------
// Cada cambio aplicado guarda cómo estaba lo que tocó (un trozo del estado, como JSON). Deshacer lo restaura, pero solo si
// ese trozo sigue igual que justo después de aplicar: si el usuario lo ha vuelto a tocar, no se pisa su cambio.
// Lo que guarda cada tipo de la app (no del plan) en S: se restaura entero (son listas o mapas pequeños)
const CAMPO_CAMBIO = { pendiente: 'pendientes', pendiente_hecho: 'pendientes', pendiente_quitar: 'pendientes', agua: 'agua', pesaje: 'pesos', cintura: 'cintura', ajuste_maquina: 'ajustes', no_hay: 'noHay' };
const trozoCambio = c => {
  const t = c.tipo;
  if (t === 'peso') return { k: 'peso', ej: c.ej, v: (S.proxPeso || {})[c.ej] };
  if (t === 'dias_gym' || t === 'objetivo' || t === 'meta_pasos' || t === 'meta_agua') return { k: 'perfil', v: S.perfil || {} };
  if (CAMPO_CAMBIO[t]) return { k: 'campo', c: CAMPO_CAMBIO[t], v: S[CAMPO_CAMBIO[t]] };
  if (t === 'empezar') return { k: 'nada' };
  if (t === 'dato') { const top = String(c.ruta || '').split('.')[0]; return { k: 'campo', c: top, v: S[top] }; }
  if (t === 'comida') return { k: 'comidas', f: hoy(), v: (S.comidas || {})[hoy()] };
  if (t === 'nombre_dia') { const d = S.rutina.find(x => x.id === c.dia); return { k: 'nombre', dia: c.dia, v: d ? d.nombre : null }; }
  if (t === 'descansar' || t === 'entrenar') return { k: 'plan', f: c.fecha, v: (S.planDia || {})[c.fecha] };
  if (t.startsWith('ahora_')) return { k: 'activa', ini: S.activa ? S.activa.inicio : 0, v: S.activa ? S.activa.items : null };
  const d = S.rutina.find(x => x.id === c.dia); return { k: 'rutina', dia: c.dia, v: d ? d.ejercicios : null };
};
function restaurarTrozo(z) {
  if (z.k === 'peso') { S.proxPeso = S.proxPeso || {}; if (z.v == null) delete S.proxPeso[z.ej]; else S.proxPeso[z.ej] = z.v; }
  if (z.k === 'perfil') S.perfil = z.v;
  if (z.k === 'plan') { S.planDia = S.planDia || {}; if (z.v == null) delete S.planDia[z.f]; else S.planDia[z.f] = z.v; }
  if (z.k === 'activa' && S.activa && S.activa.inicio === z.ini && z.v) { S.activa.items = z.v; if (tab === 'hoy') setTimeout(() => { if (!$('#chatp')) render(); }, 0); }
  if (z.k === 'rutina') { const d = S.rutina.find(x => x.id === z.dia); if (d && z.v) d.ejercicios = z.v; }
  if (z.k === 'campo') { if (z.v === undefined) delete S[z.c]; else S[z.c] = z.v; }
  if (z.k === 'comidas') { S.comidas = S.comidas || {}; if (z.v == null) delete S.comidas[z.f]; else S.comidas[z.f] = z.v; }
  if (z.k === 'nombre') { const d = S.rutina.find(x => x.id === z.dia); if (d && z.v != null) d.nombre = z.v; }
  refrescar();
}
// Deshace con lo que había antes y justo después de aplicar ('' si ha ido bien, o el motivo por el que ya no se puede).
// Son textos JSON: se pueden guardar en S y deshacer aunque la app se haya cerrado (ajustes automáticos de auto.js).
function deshacerTrozo(c, antes, despues) {
  if (JSON.stringify(trozoCambio(c)) !== despues) return 'Ya lo has cambiado después: no se puede deshacer';
  restaurarTrozo(JSON.parse(antes)); return '';
}
// Aplica el cambio y devuelve la función que lo deshace (con .antes y .despues por si hay que guardarlo)
function aplicarReversible(c) {
  const antes = JSON.stringify(trozoCambio(c)); aplicarCambio(c); const despues = JSON.stringify(trozoCambio(c));
  return Object.assign(() => deshacerTrozo(c, antes, despues), { antes, despues });
}

// Ajustes de IA (en la pestaña Rutina)
function seccionIA() {
  const k = claveIA(), tipo = k ? (k.startsWith('sk-ant-') ? 'Claude' : 'Gemini') : '';
  return `<div class="sec"><span class="t2">Inteligencia artificial</span></div>
    <div class="card"><div class="t3 row" style="gap:8px">${k ? `<span style="color:var(--ok)">${ic('checkC', 18)}</span>Activada con ${tipo}` : 'Sin activar'}</div>
    <p class="mut sm" style="margin:6px 0 10px">La usan el <b>entrenador</b> y las <b>fotos de comida</b>. Pega tu clave de la API de Claude (empieza por sk-ant-). Se guarda solo en este móvil.</p>
    <div class="row"><input class="campo sp" id="iaClave" type="password" autocomplete="off" placeholder="${k ? 'Nueva clave' : 'sk-ant-...'}"><button class="mini l" id="iaOk" style="height:50px">Guardar</button></div>
    ${k ? '<div class="row" style="margin-top:8px"><button class="mini" id="iaTest">Probar</button><button class="mini" id="iaBorra" style="color:var(--mal)">Quitar clave</button></div>' : ''}${campoVoz()}</div>`;
}
function cablearIA() {
  cablearVoz();
  const ok = $('#iaOk'); if (!ok) return;
  ok.onclick = () => { const v = $('#iaClave').value.trim(); if (!v) return; try { localStorage.setItem('migym.ia', v); } catch (e) {} toast('Clave guardada'); render(); };
  const bo = $('#iaBorra'); if (bo) bo.onclick = async () => { if (await confirmar('¿Quitar la clave de este móvil?', 'El entrenador y las fotos de comida dejarán de funcionar hasta que pongas otra.', 'Quitar')) { try { localStorage.removeItem('migym.ia'); } catch (e) {} render(); } };
  const te = $('#iaTest'); if (te) te.onclick = async () => { te.textContent = 'Probando…'; try { const r = await preguntarIA('Responde solo con este JSON: {"ok":true}'); if (!r || r.ok !== true) throw new Error('respuesta rara'); toast('Funciona correctamente'); } catch (e) { toast('Error: ' + e.message.slice(0, 60)); } te.textContent = 'Probar'; };
}

// Lo ya hecho o pendiente, para que la IA no lo repita: el estado actual (pesos propuestos aún sin usar) y los cambios de los
// últimos 30 días (máx. 12), en UN solo bloque. Lo más antiguo caduca: así puede volver a proponer algo que ya usó.
const DIAS_CADUCA_HECHO = 30;
function pendientesIA() {
  const l = [], f0 = hoy(), lim = fstr(new Date(fdate(f0).getTime() - DIAS_CADUCA_HECHO * 864e5));
  Object.entries(S.proxPeso || {}).forEach(([id, k]) => l.push(`${ej(id).nombre}: próxima vez ${k} kg (pendiente de usar)`));
  (S.cambiosHechos || []).filter(c => c.f >= lim).slice(-12).forEach(c => l.push(`${c.t} (aplicado ${hace(c.f)})`));
  return l.join('; ') || 'nada';
}
// ¿El cambio ya coincide con lo que tiene? (entonces no se muestra)
function yaAplicado(c) {
  if (c.tipo === 'dias_gym') return JSON.stringify([...new Set(c.dias.map(Number))].sort((a, b) => a - b)) === JSON.stringify(diasGym());
  if (c.tipo === 'descansar') return (S.planDia || {})[c.fecha] === 'descanso';
  if (c.tipo === 'entrenar') return (S.planDia || {})[c.fecha] === 'entreno';
  if (c.tipo === 'peso') return (S.proxPeso || {})[c.ej] === +c.kg;
  if (c.tipo === 'no_hay') return noHay(c.ej);
  if (c.tipo === 'empezar') return !!S.activa && S.activa.rutina === c.dia;
  if (c.tipo === 'dato') { const r = rutaDato(c.ruta); return !r ? false : c.borrar ? !(r.k in r.o) : JSON.stringify(r.o[r.k]) === JSON.stringify(c.valor); }
  if (c.tipo === 'pendiente') return pendientesPropios().some(p => sinAcentos(p.txt) === sinAcentos(limpio(c.txt)));
  if (c.tipo === 'pendiente_hecho' || c.tipo === 'pendiente_quitar') return !pendienteDe(c);
  if (c.tipo === 'meta_pasos') return META_PASOS() === +c.pasos;
  if (c.tipo === 'meta_agua') return (S.perfil || {}).metaVasos === +c.vasos;
  if (c.tipo === 'agua') return vasosHoy() === +c.vasos;
  if (c.tipo === 'pesaje') return (S.pesos || []).some(x => x.f === hoy() && x.kg === Math.round(+c.kg * 10) / 10);
  if (c.tipo === 'cintura') return (S.cintura || []).some(x => x.f === hoy() && x.cm === Math.round(+c.cm * 10) / 10);
  if (c.tipo === 'ajuste_maquina') return (S.ajustes[c.ej] || '') === limpio(c.txt);
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return false;
  if (c.tipo === 'nombre_dia') return d.nombre === limpio(c.nombre);
  const x = d.ejercicios.find(e => e.ej === c.ej);
  if (c.tipo === 'series') return !!x && x.s === +c.s && x.r[0] === +c.r0 && x.r[1] === +c.r1;
  if (c.tipo === 'descanso') return !!x && x.d === +c.d;
  if (c.tipo === 'lados') return !!x && !!x.lados === c.lados;
  if (c.tipo === 'cambiar') return !x && d.ejercicios.some(e => e.ej === c.por);
  if (c.tipo === 'anadir') return d.ejercicios.some(e => e.ej === c.ej);
  return false;
}

// Entreno en directo para el entrenador: qué lleva hecho y qué le queda
function entrenoEnCurso() {
  const a = S.activa; if (!a) return 'ENTRENO EN CURSO: ninguno ahora mismo.';
  const min = Math.round((Date.now() - a.inicio) / 60000);
  const filas = ordenReal(a.items).map(([it]) => {
    const h = it.sets.filter(s => s.hecho), p = pendientes(it);
    return `- ${it.ej} (${ej(it.ej).nombre}) objetivo ${it.sets.length}x${it.r[1]}${it.lados ? ' (por brazos: impares izquierdo, pares derecho)' : ''}: hechas ${h.length ? h.map(s => `${s.kg}x${s.reps}`).join(', ') : 'ninguna'}; quedan ${p.length}${p.length ? ` a ${p[0].kg || '?'} kg` : ''}${it.nota ? ` [nota: ${it.nota}]` : ''}`;
  }).join('\n');
  const ult = a.items.flatMap(it => it.sets.filter(s => s.hecho && s.t).map(s => ({ it, t: s.t }))).sort((x, y) => y.t - x.t)[0];
  return `ENTRENO EN CURSO AHORA (${nombreDia(a.rutina)}, lleva ${min} min)${ult ? `; está con: ${ej(ult.it.ej).nombre}` : ''}:\n${filas}`;
}
