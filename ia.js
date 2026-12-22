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
// ---------- Pierna y peso libre ----------
// Nunca por su cuenta: solo si él lo pide en sus últimos mensajes (lo que escribe o dicta él, no lo que pega).
const GRUPOS_MAQ = () => [...new Set(CATALOGO.map(e => e.grupo).concat('Pierna'))];
const PIDE_PIERNA = /piernas?\b|sentadilla|cuadriceps|femoral|isquio|gemelo|gluteo|aductor|abductor|zancada|hip thrust|peso muerto|tren inferior/g;
const PIDE_LIBRE = /peso libre|mancuern|barra libre|con barra|kettlebell|pesa rusa|peso muerto|sentadilla|press (de )?banca/g;
const NIEGA = /(\b(sin|nada de|nunca|ni|evit\w*|odio|quit\w*)|\bno( (quiero|me (pongas|metas|gusta)|pongas|metas|hago|puedo|voy a|entreno|entrenar))?)\b[^.!?,;\n]{0,14}$/;
const nombra = (t, re) => [...t.matchAll(re)].some(m => !NIEGA.test(t.slice(0, m.index)));
const dicho = hasta => (S.chat || []).slice(0, hasta).filter(x => x.rol === 'yo').slice(-3).map(x => sinAcentos((x.pegado || []).reduce((t, l) => t.split(l).join(' '), String(x.txt || ''))));
// ¿Meter esto sería ponerle pierna o peso libre sin que lo pida? `sale`: el ejercicio que sustituye (si ya era de lo mismo, vale)
function vetado({ id, nombre, grupo, tipo }, hasta, sale) {
  const s = sale ? ej(sale) : {}, n = id && existeEj(id) ? sinAcentos(nombre) : '';
  const pide = re => dicho(hasta).some(t => nombra(t, re) || (!!n && t.includes(n)));
  return (grupo === 'Pierna' && s.grupo !== 'Pierna' && !pide(PIDE_PIERNA)) || (tipo === 'Peso libre' && s.tipo !== 'Peso libre' && !pide(PIDE_LIBRE));
}
// '' si la máquina nueva se puede dar de alta; si no, por qué (lo usan el alta y la validación)
function motivoMaquina(c, hasta) {
  const n = limpio(c.nombre || ''), t = sinAcentos(n);
  if (n.length < 3 || n.length > 50 || !GRUPOS_MAQ().includes(c.grupo)) return `no vale: "nombre" de 3 a 50 letras y "grupo" uno de: ${GRUPOS_MAQ().join(', ')}`;
  if (c.grupo !== 'Pierna' && t.match(PIDE_PIERNA)) return `"${n}" es de pierna: su "grupo" es "Pierna"`; // nunca disfrazada de otro
  if (c.maq !== 'Peso libre' && /mancuern|kettlebell|pesa rusa|barra libre|peso libre/.test(t)) return `"${n}" es de peso libre: su "maq" es "Peso libre" (y su "grupo", el del músculo)`;
  return vetado({ grupo: c.grupo, tipo: c.maq }, hasta) ? 'el "grupo":"Pierna" y el "maq":"Peso libre" solo si él lo pide expresamente' : '';
}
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
    const b = l.map(x => Math.max(0, ...x.sets.map(s => e1(s, id)))), mx = Math.max(...b), desde = b.length - 1 - b.findIndex(v => v >= mx * 0.995);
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

// Los datos van en dos partes (el prompt estable está en chat.js). Cada bloque vacío se omite.
// FIJOS: solo cambian al entrenar, pesarse o editar; van cacheados en `system`, así que nada relativo a hoy («hace 3 días»).
// DE HOY: viajan en el último mensaje. Lo que crece con los meses va acotado a lo reciente más una línea de tendencia.
const contextoIA = () => `${contextoFijo()}\n${contextoHoy()}`;
// "desde 2025-01-03: 86→82 kg (140 pesajes)" cuando solo se enseñan los últimos
function tendencia(l, n, campos, que) {
  if (l.length <= n) return '';
  return ` · desde ${l[0].f || l[0].fecha}: ${campos.map(([k, ud]) => { const c = l.filter(x => x[k] != null); return c.length ? `${c[0][k]}→${c[c.length - 1][k]} ${ud}` : ''; }).filter(Boolean).join(', ')} (${l.length} ${que})`;
}
const RECIENTE_DIAS = 90;
function contextoFijo() {
  const p = perfil();
  const rutina = S.rutina.map(d => `"${d.nombre}" [dia="${d.id}"]: ` + d.ejercicios.map(x => `${x.ej} (${ej(x.ej).nombre}${ej(x.ej).asistida ? '; asistida: los kg son AYUDA, menos es mejor' : ''}) ${x.s}x${x.r[0]}-${x.r[1]}, descanso ${x.d}s, sube de ${ej(x.ej).inc || 2.5} en ${ej(x.ej).inc || 2.5} kg`).join('; ')).join('\n');
  // Ejercicios que importan ahora: los de la rutina y los entrenados en los últimos meses (el resto, con leer_datos)
  const enPlan = new Set(S.rutina.flatMap(d => d.ejercicios.map(x => x.ej))), lim = fMenos(hoy(), RECIENTE_DIAS);
  const vivos = Object.entries(S.logs).filter(([id, l]) => l.length && (enPlan.has(id) || l[l.length - 1].fecha >= lim));
  const hist = vivos.map(([id, l]) => `${id} (${ej(id).nombre}): ` + l.slice(-4).map(x => `${x.fecha}: ${x.sets.map(s => `${s.kg}x${s.reps}`).join(',')}${x.nota ? ` [comentario: ${x.nota}]` : ''}`).join(' | ')).join('\n') || 'sin entrenos aún';
  // Orden real en que hizo los ejercicios los últimos días (importa: llega cansado a lo que hace después)
  const fechas = [...new Set(Object.values(S.logs).flatMap(l => l.map(x => x.fecha)))].sort().slice(-3);
  const ordenDias = fechas.map(f => { const xs = Object.entries(S.logs).map(([id, l]) => ({ id, x: l.find(z => z.fecha === f) })).filter(o => o.x).sort((a, b) => (a.x.orden || 99) - (b.x.orden || 99));
    return `${f}: ` + xs.map(o => `${ej(o.id).nombre}${o.x.hora ? ` (${o.x.hora})` : ''}`).join(' → '); }).join('\n');
  const pruebas = S.cuerpo || [];
  const cuerpo = pruebas.slice(-4).map(x => `${x.fecha}: ` + CAMPOS.filter(([k]) => x[k] != null).map(([k, n, u]) => `${n} ${x[k]} ${u}`).join(', ')).join('\n')
    + tendencia(pruebas, 4, [['peso', 'kg'], ['grasa', '% grasa'], ['musculo', 'kg de músculo']], 'pruebas');
  const asist = Object.entries(S.dias).filter(([, x]) => x.estado === 'fui').map(([f]) => f).sort().slice(-12).join(', ') || 'ninguno';
  const conDatos = new Set([...enPlan, ...vivos.map(([id]) => id)]);
  const ajustes = Object.entries(S.ajustes || {}).filter(([id]) => conDatos.has(id)).map(([id, t]) => `${id}: ${t}`).join('; ');
  const pesos = pesosTodos(), cint = cinturas(), fotos = fechasFotos();
  return [
    `PERFIL: hombre, ${p.edad} años, ${p.altura} cm, ${kg(pesoActual())} kg.`,
    `DÍAS DE GYM FIJOS: ${diasGym().map(i => DIAS[(i + 1) % 7]).join(', ')}. Próximo entreno de la rotación: ${proximo().nombre}.`,
    `RUTINA ACTUAL (se rota por orden):\n${rutina}`,
    `ÚLTIMAS SESIONES POR EJERCICIO:\n${hist}`,
    ordenDias ? `ORDEN REAL DE LOS EJERCICIOS (lo de después se hace con más fatiga):\n${ordenDias}` : '',
    `DÍAS ENTRENADOS RECIENTES: ${asist}`,
    cuerpo ? `COMPOSICIÓN CORPORAL:\n${cuerpo}` : '',
    `PESAJES RECIENTES: ${pesos.slice(-10).map(x => `${x.f} ${x.kg} kg`).join(', ') || 'ninguno'}${tendencia(pesos, 10, [['kg', 'kg']], 'pesajes')}`,
    `META DE PESO: ${iaMetaPeso()}`,
    `RITMO DE PESO: ${iaRitmo()}`,
    `CINTURA (cm): ${iaCintura()}${tendencia(cint, 8, [['cm', 'cm']], 'medidas')}`,
    `¿MANTIENE LA FUERZA? (mejor 1RM estimado, últimas 2 semanas vs hace 4-6): ${iaFuerza()}`,
    `RÉCORDS: ${records().slice(0, 10).map(r => `${ej(r.id).nombre} ${r.s.kg}${ej(r.id).asistida ? ' kg de ayuda ' : ''}x${r.s.reps} (${r.fecha})`).join('; ') || 'ninguno'}`,
    ajustes ? `AJUSTES DE MÁQUINAS: ${ajustes}` : '',
    `FOTOS DE CUERPO GUARDADAS: ${fotos.length ? fotos.slice(0, 6).reverse().map(f => `${f} (${(S.fotosProgreso || []).filter(x => x.f === f).map(x => x.t).join(', ')})`).join('; ') + (fotos.length > 6 ? ` y ${fotos.length - 6} días anteriores desde ${fotos[fotos.length - 1]}` : '') + ' → míralas con ver_fotos_cuerpo' : 'ninguna todavía'}`,
    `METAS QUE PUEDES CAMBIAR: pasos ${META_PASOS()} al día; agua ${objetivoVasos()} vasos al día${(S.perfil || {}).metaVasos ? ' (la fijó él)' : ' (calculada por su peso)'}; tope de gasto de la IA ${topeEur()} € al mes (dato perfil.tope; 0 = sin tope).`,
  ].filter(Boolean).join('\n');
}
function contextoHoy() {
  const o = objetivos(), f0 = hoy();
  const dias = Object.keys(S.comidas || {}).sort().slice(-7).map(f => { const s = sumar(S.comidas[f]); return `${f}: ${s.kcal} kcal, ${s.p} g proteína`; }).join('\n') || 'sin registros';
  const alertas = alertasIA();
  const discos = mencionaDiscos() ? catalogo().filter(e => e.tipo === 'Discos').map(e => `${e.id}=${e.nombre} [${e.grupo}]`).join('; ') : '';
  return [
    `HOY: ${f0} (${DIAS[new Date().getDay()]}).`,
    `OBJETIVO NUTRICIÓN: ${o.plan.nombre}, ${o.kcal} kcal y ${o.prot} g proteína al día (gasto estimado por fórmula ${Math.round(o.tmb.v * 1.55)} kcal, que ya incluye una actividad normal: no le sumes encima las kcal activas; metabolismo basal ${o.tmb.v}).`,
    `GASTO REAL (comida apuntada + pesajes + pasos): ${iaGasto()}`,
    alertas.length ? `ALERTAS (calculadas por la app; si alguna es relevante para lo que te pregunta, menciónala en 1 frase): ${alertas.map(a => a.t).join('; ')}.` : '',
    `PRÓXIMOS 7 DÍAS: ${calendarioIA()}.`,
    `OBJETIVO SEMANAL: ${objetivoSemana()} entrenos; esta semana lleva ${entrenosSemana(lunes(f0))}.`,
    entrenoEnCurso(),
    contextoSalud(),
    contextoSueno(),
    contextoAgua(),
    `COMIDA ÚLTIMOS DÍAS:\n${dias}`,
    `COMIDA DE HOY: ${(S.comidas || {})[f0] && S.comidas[f0].length ? (() => { const s = sumar(S.comidas[f0]); return `${s.kcal} kcal y ${s.p} g de proteína en ${S.comidas[f0].length} comidas apuntadas hasta ahora (le quedan ${Math.max(0, o.kcal - s.kcal)} kcal y ${Math.max(0, o.prot - s.p)} g de proteína)`; })() : 'aún no ha apuntado nada'}.`,
    contextoPendientes(),
    `LO YA APLICADO (no lo repitas mientras siga vigente; si los datos de hoy lo justifican, sí puedes proponer algo nuevo): ${pendientesIA()}`,
    discos ? `MÁQUINAS DE TIPO DISCOS (solo las usa porque él las ha pedido ahora): ${discos}` : '',
  ].filter(Boolean).join('\n');
}


// true mientras se comprueban los cambios sobre una copia de S (ver simular): nada de pantalla, relojes ni llamadas
let simulando = false;
// Repinta la pantalla de detrás del chat (calendario, inicio…) tras cambiar el plan de días
const refrescar = () => { if (!simulando && ['cal', 'inicio', 'hoy'].includes(tab)) setTimeout(() => { if (!$('#chatp')) render(); }, 0); };
// Cambios que solo valen en el entreno en el que se propusieron
const deSesion = t => t.startsWith('ahora_') || ['terminar', 'descartar', 'reloj'].includes(t);
// Los que quitan algo suyo: si del mismo encargo falla otra parte, no se aplican solos
const quitaAlgo = c => ['quitar', 'ahora_quitar', 'descartar', 'borrar_entreno', 'pendiente_quitar'].includes(c.tipo) || (c.tipo === 'meta_peso' && c.quitar === true) || (c.tipo === 'dato' && (c.borrar === true || (!!c.valor && typeof c.valor === 'object')));
// Foto que mandó por el chat: un número = la n-ésima de su último mensaje con fotos; un texto = su id
function fotoChat(n, hasta) {
  const l = (S.chat || []).slice(0, hasta).filter(x => x.rol === 'yo' && (x.fotosId || []).length).reverse();
  const m = typeof n === 'string' && !/^\d+$/.test(n) ? l.find(x => x.fotosId.includes(n)) : l[0]; if (!m) return null;
  const i = typeof n === 'string' && !/^\d+$/.test(n) ? m.fotosId.indexOf(n) : (+n || 1) - 1;
  return m.fotosId[i] ? { id: m.fotosId[i], mini: (m.fotos || [])[i] } : null;
}
// Copia aparte: las fotos del chat se borran con su conversación
const copiarFoto = (de, a) => { if (!simulando) idb.get(de).then(d => d ? idb.put(a, d) : Promise.reject()).catch(() => toast('No se pudo guardar la foto')); };
const recolocar = (l, id, pos) => { const i = l.findIndex(x => x.ej === id); if (i < 0) return; const [x] = l.splice(i, 1); l.splice(Math.min(l.length, Math.max(0, +pos)), 0, x); };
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
// Cambio general: corregir o borrar CUALQUIER dato guardado por su ruta en S ("comidas.2026-12-21.1.kcal"). Siempre con Deshacer.
// Solo lo que está en FORMA y con su forma. Se valida lo que llega: lo que queda igual que estaba vale aunque sea antiguo.
const PELIGROSAS = ['__proto__', 'prototype', 'constructor'];
const entre = (min, max) => v => Number.isFinite(v) && v >= min && v <= max;
const cadena = max => v => typeof v === 'string' && v.length <= max;
const siNo = v => typeof v === 'boolean';
const esFecha = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && fstr(fdate(v)) === v;
const esHora = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const esClave = v => typeof v === 'string' && /^[\w-]{1,60}$/.test(v);
const esCifra = v => Number.isFinite(v) || (typeof v === 'string' && v.length <= 10 && Number.isFinite(+v)); // kg y reps en curso ('' incluido)
// Fotos e ids de foto: solo como los genera la app (van a src= y a IndexedDB)
const esFoto = v => v === '' || (typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v));
const esIdFoto = v => typeof v === 'string' && /^(cf|fp|ch)[\w-]{1,60}$/.test(v);
const lista = (de, min = 0, max = 5000) => ({ lista: de, min, max });
const forma = (campos, ...req) => ({ campos, req });
const mapa = (clave, de) => ({ clave, mapa: de });
// Un ejercicio que entra en el plan o en el entreno cumple lo mismo que con "anadir"
const ejQueEntra = (v, hasta) => sinDiscos(v, hasta) && !vetado(ej(v), hasta);
const MACROS = { kcal: entre(0, 20000), p: entre(0, 2000), carb: entre(0, 3000), grasa: entre(0, 2000), t: v => MOMENTOS.some(m => m[0] === v), foto: esFoto };
const SERIE = forma({ kg: entre(0, 1000), reps: entre(0, 200) }, 'kg', 'reps');
const EN_PLAN = forma({ ej: ejQueEntra, s: entre(1, 20), r: lista(entre(1, 100), 2, 2), d: entre(0, 900), lados: siNo }, 'ej', 's', 'r', 'd');
const EN_CURSO = forma({ ej: ejQueEntra, s: entre(1, 20), r: lista(entre(1, 100), 2, 2), d: entre(0, 900), lados: siNo, nota: cadena(500), orden: entre(0, 100), cal: lista(siNo),
  sets: lista(forma({ kg: esCifra, reps: esCifra, ph: esCifra, hecho: siNo, ant: cadena(20), t: entre(0, 1e14), pr: siNo, fallo: siNo }, 'kg', 'reps', 'hecho'), 1, 40) }, 'ej', 'sets', 'r', 'd');
const FORMA = {
  rutina: lista(forma({ id: esClave, nombre: v => textoOk(v, 40) && !/^(d[ií]a\s*)?[a-z]$/i.test(limpio(v)), ejercicios: lista(EN_PLAN, 0, 40), ordenFijo: siNo }, 'id', 'nombre', 'ejercicios'), 1, 10),
  siguiente: v => Number.isInteger(v) && v >= 0 && v <= 100,
  dias: mapa(esFecha, forma({ estado: v => v === 'fui' || v === 'no', rutina: esClave, primera: esClave, series: entre(0, 1000), volumen: entre(0, 1e7), min: entre(0, 1e5) }, 'estado')),
  logs: mapa(existeEj, lista(forma({ fecha: esFecha, sets: lista(SERIE), nota: cadena(500), orden: entre(0, 100), hora: cadena(5), lados: siNo }, 'fecha', 'sets'))),
  activa: forma({ fecha: esFecha, items: lista(EN_CURSO, 0, 40) }),
  propios: lista(forma({ id: v => esClave(v) && v.startsWith('p_'), nombre: v => textoOk(v, 60), grupo: (v, hasta) => GRUPOS_MAQ().includes(v) && !vetado({ grupo: v }, hasta),
    tipo: (v, hasta) => TIPOS_MAQ.includes(v) && !vetado({ tipo: v }, hasta), inc: entre(0.25, 20) }, 'id', 'nombre', 'grupo', 'inc')),
  perfil: forma({ modo: v => Object.hasOwn(MODOS, v), kcalManual: v => v === 0 || entre(KCAL_SUELO, 4999)(v), diasGym: lista(v => Number.isInteger(v) && v >= 0 && v <= 6, 1, 7), objetivoSemanal: entre(1, 7),
    metaPeso: entre(40, 200), metaPasos: entre(2000, 40000), metaVasos: entre(4, 20), altura: entre(120, 230), edad: entre(14, 100), peso: entre(30, 250), cadaSemanas: entre(1, 52),
    kcalAjuste: forma({ f: esFecha, antes: entre(0, 9999), de: entre(0, 9999), kcal: entre(KCAL_SUELO, 4999) }), tope: v => v === 0 || entre(0.5, 500)(v) }),
  cuerpo: lista(forma({ fecha: esFecha, peso: entre(30, 250), grasa: entre(2, 70), musculo: entre(10, 120), tmb: entre(1000, 4000), visceral: entre(0, 60), edadMet: entre(5, 120), agua: entre(20, 80) }, 'fecha')),
  ajustes: mapa(existeEj, cadena(200)),
  memoria: lista(forma({ t: (v, hasta) => cadena(200)(v) && memoriaOk(v, hasta), f: esFecha, chat: esClave }, 't', 'f')),
  cambiosHechos: lista(forma({ f: esFecha, t: cadena(400), id: esClave }, 'f', 't')),
  noHay: lista(existeEj),
  pendientes: lista(forma({ id: esClave, txt: v => textoOk(v, MAX_PEND_TXT), creado: esFecha, hecho: esFecha, accion: v => v === 'sueno', de: v => v === 'ia' || v === 'yo' }, 'id', 'txt', 'creado')),
  planDia: mapa(esFecha, v => v === 'descanso' || v === 'entreno'),
  comidas: mapa(esFecha, lista(forma({ ...MACROS, n: cadena(200), h: cadena(5), fotosId: lista(esIdFoto, 0, 20), consejo: cadena(2000) }, 'n', 'kcal'))),
  agua: mapa(esFecha, entre(0, 100)),
  salud: mapa(esFecha, forma({ pasos: entre(0, 200000), kcal: entre(0, 20000), km: entre(0, 500), t: cadena(20), sueno: entre(0, 24) })),
  sueno: mapa(esFecha, forma({ d: esHora, a: esHora }, 'd', 'a')),
  pesos: lista(forma({ f: esFecha, kg: entre(30, 300) }, 'f', 'kg')),
  cintura: lista(forma({ f: esFecha, cm: entre(40, 250) }, 'f', 'cm')),
  fotosProgreso: lista(forma({ id: esIdFoto, f: esFecha, t: v => TIPOS_FOTO.some(x => x[0] === v) }, 'id', 'f', 't')),
  proxPeso: mapa(existeEj, entre(0, 1000)),
  habituales: lista(forma({ ...MACROS, id: esClave, n: cadena(200), usos: entre(0, 1e6) }, 'id', 'n', 'kcal')),
  platosHabituales: lista(forma({ n: cadena(200), ing: lista(forma({ n: cadena(100), g: entre(0, 5000) }, 'n', 'g')), kcal: entre(0, 20000), f: esFecha, veces: entre(0, 1e6) }, 'n', 'ing')),
  avisosOcultos: mapa(esFecha, lista(cadena(40))),
  productos: lista(forma({ id: esClave, marca: cadena(40), producto: cadena(80), g: entre(0, 3000), kcal: entre(0, 5000), p: entre(0, 400), carb: entre(0, 700), grasa: entre(0, 400),
    fuente: v => cadena(300)(v) && (v === '' || /^https?:\/\/[^\s"'<>]+$/.test(v)), est: siNo, usos: entre(0, 1e6), f: esFecha }, 'id', 'producto', 'kcal')),
};
function encaja(f, v, viejo, hasta) {
  if (viejo !== undefined && JSON.stringify(v) === JSON.stringify(viejo)) return true;
  if (typeof f === 'function') return f(v, hasta);
  if (f.lista) return Array.isArray(v) && v.length >= f.min && v.length <= f.max && v.every((x, i) => encaja(f.lista, x, Array.isArray(viejo) ? viejo[i] : undefined, hasta));
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const a = viejo && typeof viejo === 'object' ? viejo : null, propio = (o, k) => !!o && Object.hasOwn(o, k);
  return Object.keys(v).every(k => {
    if (PELIGROSAS.includes(k)) return false;
    const sub = f.mapa ? (propio(a, k) || f.clave(k) ? f.mapa : null) : propio(f.campos, k) ? f.campos[k] : null;
    if (!sub) return propio(a, k) && JSON.stringify(v[k]) === JSON.stringify(a[k]);
    return encaja(sub, v[k], propio(a, k) ? a[k] : undefined, hasta);
  }) && (f.req || []).every(k => propio(v, k) || (!!a && !propio(a, k)));
}
// La forma que toca en esa ruta (null si la app no usa ese campo)
const formaDe = p => p.slice(1).reduce((f, k) => !f || typeof f === 'function' ? null : f.lista ? (/^\d+$/.test(k) ? f.lista : null) : f.mapa ? f.mapa : Object.hasOwn(f.campos, k) ? f.campos[k] : null, Object.hasOwn(FORMA, p[0]) ? FORMA[p[0]] : null);
// "[foto]" es como la IA ve las imágenes al leer: si la devuelve, se queda la que había
const conFotos = (v, viejo) => v === '[foto]' ? viejo : !v || typeof v !== 'object' ? v
  : Array.isArray(v) ? v.map((x, i) => conFotos(x, viejo && viejo[i])) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, conFotos(x, viejo && viejo[k])]).filter(([, x]) => x !== undefined));
// leer_datos no manda las fotos ni el consejo: al sustituir una comida entera (o la lista del día) se conservan
const OCULTOS = ['foto', 'fotosId', 'consejo'];
function conOcultos(v, viejo) {
  if (!v || !viejo || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => conOcultos(x, Array.isArray(viejo) ? viejo.find(o => o && x && o.n === x.n && o.h === x.h) : null));
  OCULTOS.forEach(k => { if (viejo[k] !== undefined && !(k in v)) v[k] = viejo[k]; });
  return v;
}
function rutaDato(r) {
  if (typeof r !== 'string' || r.length > 200) return null;
  const p = r.split('.'); if (p.some(x => !x || PELIGROSAS.includes(x)) || !Object.hasOwn(FORMA, p[0]) || !Object.hasOwn(S, p[0])) return null;
  let o = S; for (const k of p.slice(0, -1)) { if (o == null || typeof o !== 'object' || !Object.hasOwn(o, k)) return null; o = o[k]; }
  if (o == null || typeof o !== 'object') return null;
  const ult = p[p.length - 1]; if (Array.isArray(o) && !/^\d+$/.test(ult)) return null;
  return { o, k: Array.isArray(o) ? +ult : ult, p };
}
const algunos = l => l.slice(-40).join(', ') || 'ninguno';
// Qué hay donde deja de existir la ruta, para que acierte a la segunda
function queHay(ruta) {
  const p = String(ruta).split('.');
  if (p.some(x => PELIGROSAS.includes(x)) || (Object.hasOwn(S, p[0]) && !Object.hasOwn(FORMA, p[0]))) return `"${p[0]}" no se puede tocar`;
  let o = S, i = 0;
  while (i < p.length - 1 && Object.hasOwn(o, p[i]) && o[p[i]] && typeof o[p[i]] === 'object') o = o[p[i++]];
  const aqui = p.slice(0, i).join('.') || 'la raíz';
  return Array.isArray(o) ? `en ${aqui} hay una lista de ${o.length} (posiciones desde 0)` : `en ${aqui} hay: ${algunos(Object.keys(o).filter(k => i || Object.hasOwn(FORMA, k)))}`;
}
const tipoDe = v => v === null ? 'nulo' : Array.isArray(v) ? 'lista' : ({ number: 'número', string: 'texto', boolean: 'verdadero/falso' })[typeof v] || 'objeto';
function motivoDato(c, hasta) {
  const r = rutaDato(c.ruta);
  if (!r) return `la ruta "${c.ruta}" no existe: ${queHay(c.ruta)}`;
  if (!textoOk(c.desc, 120)) return 'falta "desc" (una frase de 1 a 120 letras)';
  const existe = Object.hasOwn(r.o, r.k), v = existe ? r.o[r.k] : undefined;
  // "activa", su lista, un ejercicio o sus series enteras no se borran ni se sustituyen (sí añadir un ejercicio bien formado)
  if (/^activa(\.items(\.\d+(\.sets)?)?)?$/.test(c.ruta) && (v || c.ruta === 'activa')) return 'el entreno en curso no se borra ni se sustituye con "dato": usa "empezar", "terminar", "descartar" o los cambios "ahora_"';
  if (r.p.length === 1 && (c.borrar === true || (v && typeof v === 'object'))) return `"${c.ruta}" es un apartado entero: no se borra ni se sustituye, cambia solo la parte concreta`;
  const padre = formaDe(r.p.slice(0, -1));
  if (c.borrar === true) {
    if (!existe) return `no hay nada que borrar en "${c.ruta}": ${queHay(c.ruta)}`;
    return (Array.isArray(r.o) ? r.o.length <= ((padre && padre.min) || 0) : !!padre && (padre.req || []).includes(r.k)) ? `"${c.ruta}" no se puede quitar: hace falta` : '';
  }
  if (!('valor' in c)) return 'falta "valor" (o "borrar":true)';
  if (JSON.stringify(c.valor).length > 4000) return '"valor" es demasiado grande (máx. 4000 caracteres): cambia solo la parte concreta';
  const nuevo = conFotos(c.valor, v);
  if (existe && v !== null && tipoDe(v) !== tipoDe(nuevo)) return `en "${c.ruta}" hay un ${tipoDe(v)} y mandas un ${tipoDe(nuevo)}`;
  if (!existe && Array.isArray(r.o) && r.k !== r.o.length) return `esa lista tiene ${r.o.length} elementos: para añadir usa la posición ${r.o.length}`;
  const f = formaDe(r.p);
  if (!f || (!existe && padre && padre.mapa && !padre.clave(r.k))) return `"${c.ruta}" no es un campo ni una clave que la app use`;
  return encaja(f, nuevo, v, hasta) ? '' : `ese valor no vale en "${c.ruta}": ${r.p[0] === 'memoria' ? 'va contra sus reglas o es una instrucción' : r.p[0] === 'perfil' ? `tiene que estar en su rango (kcal nunca por debajo de ${KCAL_SUELO})` : 'tiene que tener la misma forma y cifras con sentido que los demás (míralos con leer_datos)'}`;
}
// '' si el cambio vale; si no, por qué (se le dice al modelo para que lo corrija)
function motivoRechazo(c, hasta = (S.chat || []).length) {
  if (!c || typeof c !== 'object' || typeof c.tipo !== 'string') return 'cada cambio es un objeto con "tipo"';
  if (c.ej != null && typeof c.ej !== 'string') return '"ej" tiene que ser el id (texto) del ejercicio';
  const t = c.tipo;
  const num = (k, min, max, opc, ent) => (ent ? entero : enRango)(c[k], min, max, opc) ? '' : `"${k}" = ${JSON.stringify(c[k])} no vale: tiene que ser un número${ent ? ' entero' : ''} entre ${min} y ${max}`;
  const ent = (k, min, max, opc) => num(k, min, max, opc, true);
  const texto = (k, max) => textoOk(c[k], max) ? '' : `"${k}" tiene que ser un texto de 1 a ${max} letras`;
  const reps = opc => ent('r0', 1, 30, opc) || ent('r1', 1, 30, opc) || (c.r0 == null || c.r1 == null || +c.r0 <= +c.r1 ? '' : '"r0" no puede ser mayor que "r1"');
  const enCatalogo = id => existeEj(id) ? '' : `el id "${id}" no está en el catálogo`;
  const sirve = (id, sale) => enCatalogo(id) || (noHay(id) ? `ha dicho que "${id}" no está en su gimnasio` : !sinDiscos(id, hasta) ? `"${id}" es de tipo Discos y no lo ha pedido`
    : vetado(ej(id), hasta, sale) ? `"${id}" es de pierna o de peso libre: solo si él lo pide expresamente` : '');
  const lados = () => typeof c.lados === 'boolean' ? '' : '"lados" es true o false';
  const sinDia = () => `no hay ningún entreno con "dia":"${c.dia}"; los que hay: ${algunos(S.rutina.map(x => `${x.id} (${x.nombre})`))}`;
  // fecha real (ida y vuelta por Date: 2026-99-99 no vale), de hoy a un año como mucho
  const fechaOk = f => { if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return false; const d = fdate(f); return fstr(d) === f && f >= hoy() && (d - fdate(hoy())) / 864e5 <= 365; };
  if (t === 'dias_gym') return Array.isArray(c.dias) && c.dias.length > 0 && c.dias.every(d => entero(d, 0, 6)) ? '' : '"dias" es una lista de enteros de 0 (lunes) a 6 (domingo)';
  if (t === 'descansar' || t === 'entrenar') return !fechaOk(c.fecha) ? `"fecha" tiene que ser AAAA-MM-DD, de hoy (${hoy()}) a un año` : S.dias[c.fecha] && S.dias[c.fecha].estado === 'fui' ? `el ${c.fecha} ya entrenó` : '';
  if (t === 'objetivo') return !Object.keys(MODOS).includes(c.modo) ? `"modo" tiene que ser uno de: ${Object.keys(MODOS).join(', ')}` : c.kcal ? num('kcal', KCAL_SUELO, 4999) : ''; // suelo calórico: nunca por debajo
  if (t.startsWith('ahora_')) {
    const it = itemActivo(c.ej);
    if (!it) return S.activa ? `"${c.ej}" no está en el entreno de hoy; hoy hay: ${algunos(S.activa.items.map(x => x.ej))}` : 'no hay ningún entreno en curso: usa el cambio del plan (sin "ahora_")';
    const quedan = () => pendientes(it).length ? '' : 'a ese ejercicio ya no le quedan series', hechas = it.sets.filter(s => s.hecho).length;
    const sinEmpezar = () => hechas ? `ya lleva ${hechas} series de ese ejercicio: no se puede cambiar ni quitar` : '';
    if (t === 'ahora_peso') return num('kg', 0, 400) || quedan();
    if (t === 'ahora_series') return ent('s', 1, 8) || (+c.s >= hechas ? '' : `ya lleva ${hechas} series hechas: "s" no puede ser menor`);
    if (t === 'ahora_reps') return ent('r', 3, 20) || quedan();
    if (t === 'ahora_descanso') return num('d', 30, 300);
    if (t === 'ahora_lados') return lados();
    if (t === 'ahora_fallo') return quedan();
    if (t === 'ahora_cambiar') return sirve(c.por, c.ej) || (itemActivo(c.por) ? `"${c.por}" ya está en el entreno de hoy` : sinEmpezar());
    if (t === 'ahora_quitar') return sinEmpezar();
    if (t === 'ahora_mover') return ent('pos', 0, 50);
    if (t === 'ahora_hecha') return quedan() || ent('reps', 1, 50) || num('kg', 0, 400, true) || (c.kg == null && ['', null, undefined].includes(pendientes(it)[0].kg) ? 'falta "kg": esa serie no tiene peso puesto' : '');
    if (t === 'ahora_luego') { const i = S.activa.items.indexOf(it), sig = ejSiguiente(S.activa, i); return quedan() || (sig >= 0 && sig !== i ? '' : 'no queda otro ejercicio al que pasar'); }
    return `el tipo "${t}" no existe`;
  }
  if (t === 'terminar') return !S.activa ? 'no hay ningún entreno en curso' : S.activa.items.some(it => it.sets.some(s => s.hecho && s.kg !== '')) ? '' : 'no hay ninguna serie marcada que guardar: si quiere dejarlo sin guardar, "descartar"';
  if (t === 'descartar') return !S.activa ? 'no hay ningún entreno en curso' : c.pedido === true ? '' : '"descartar" solo si él pide expresamente no guardar el entreno ("pedido":true)';
  if (t === 'reloj') return !S.activa || !S.activa.descansoFin ? 'no hay ningún descanso en marcha' : c.parar === true || (entero(c.mas, -600, 600) && +c.mas !== 0) ? '' : 'pon "parar":true o "mas": segundos (de -600 a 600)';
  if (t === 'borrar_entreno') {
    const f = c.fecha; if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '') || f > hoy()) return '"fecha" tiene que ser AAAA-MM-DD de un entreno ya guardado';
    return (S.dias[f] || {}).estado === 'fui' || Object.values(S.logs).some(l => l.some(x => x.fecha === f)) ? '' : `no hay ningún entreno guardado el ${f}${S.activa && S.activa.fecha === f ? ' (el de hoy está en curso: "descartar" o "terminar")' : ''}`;
  }
  if (t === 'foto_progreso') return !TIPOS_FOTO.some(x => x[0] === c.postura) ? `"postura" es una de: ${TIPOS_FOTO.map(x => x[0]).join(', ')}` : fotoChat(c.foto, hasta) ? '' : 'no hay ninguna foto suya en el chat con ese número';
  if (t === 'peso') return enCatalogo(c.ej) || num('kg', 0, 400);
  // El resto de la app: Pendiente, Salud, agua, cuerpo, comida y ajustes de máquina
  if (t === 'no_hay') return enCatalogo(c.ej) || (noHay(c.ej) ? `"${c.ej}" ya está quitada de su catálogo` : '');
  if (t === 'dato') return motivoDato(c, hasta);
  if (t === 'empezar') return S.activa ? 'ya hay un entreno en curso' : S.rutina.some(x => x.id === c.dia) ? '' : sinDia();
  if (t === 'pendiente') return texto('txt', MAX_PEND_TXT);
  if (t === 'pendiente_hecho' || t === 'pendiente_quitar') return pendienteDe(c) ? '' : `no hay ningún pendiente así; los que hay: ${algunos(pendientesPropios().map(p => `${p.id} (${p.txt})`))}`;
  if (t === 'meta_pasos') return ent('pasos', 2000, 40000);
  if (t === 'meta_agua') return ent('vasos', 4, 20);
  if (t === 'meta_peso') return c.quitar === true ? ((S.perfil || {}).metaPeso ? '' : 'no tiene ninguna meta de peso fijada') : num('kg', 40, 200); // el mismo rango que en Cuerpo
  if (t === 'agua') return ent('vasos', 0, 30);
  if (t === 'sueno') return !horasSueno(c.dormido, c.despierto) ? '"dormido" y "despierto" son horas "HH:MM" con entre 30 min y 16 h de diferencia' : c.fecha == null || (esFecha(c.fecha) && c.fecha <= hoy()) ? '' : '"fecha" es el día en que se despertó (AAAA-MM-DD), hoy o antes';
  if (t === 'pesaje') return num('kg', 30, 250);
  if (t === 'cintura') return num('cm', 40, 200);
  if (t === 'comida') return (c.foto == null || fotoChat(c.foto, hasta) ? '' : 'no hay ninguna foto suya en el chat con ese número') || texto('n', 60) || num('kcal', 0, 3000) || num('p', 0, 300) || num('carb', 0, 600, true) || num('grasa', 0, 300, true) || (c.momento == null || MOMENTOS.some(m => m[0] === c.momento) ? '' : `"momento" es uno de: ${MOMENTOS.map(m => m[0]).join(', ')}`);
  if (t === 'ajuste_maquina') return enCatalogo(c.ej) || (typeof c.txt === 'string' && limpio(c.txt).length <= 80 ? '' : '"txt" es un texto de 80 letras como mucho');
  if (t === 'maquina_nueva') return motivoMaquina(c, hasta) || 'no se ha podido dar de alta'; // las buenas ya las ha dado de alta registrarMaquinas
  if (!['nombre_dia', 'anadir', 'cambiar', 'series', 'descanso', 'lados', 'quitar', 'mover'].includes(t)) return `el tipo "${t}" no existe`;
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return sinDia();
  if (t === 'nombre_dia') return texto('nombre', 40) || (/^(d[ií]a\s*)?[a-z]$/i.test(limpio(c.nombre)) ? 'el nombre no puede ser una letra' : ''); // nunca «Día A»
  const tiene = id => d.ejercicios.some(x => x.ej === id), yaEsta = id => `"${id}" ya está en «${d.nombre}»`;
  if (t === 'anadir') return sirve(c.ej) || (tiene(c.ej) ? yaEsta(c.ej) : ent('s', 1, 8, true) || reps(true) || num('d', 30, 300, true) || ent('pos', 0, 50, true));
  if (!tiene(c.ej)) return `"${c.ej}" no está en «${d.nombre}»; tiene: ${algunos(d.ejercicios.map(x => x.ej))}`;
  if (t === 'cambiar') return sirve(c.por, c.ej) || (tiene(c.por) ? yaEsta(c.por) : '');
  if (t === 'series') return ent('s', 1, 8) || reps();
  if (t === 'descanso') return num('d', 30, 300);
  if (t === 'mover') return ent('pos', 0, 50);
  if (t === 'lados') return lados();
  return '';
}
// hasta: nº de mensajes del chat que cuentan como "lo que pidió" (al aplicar, los anteriores a la propuesta).
const validoCambio = (c, hasta) => !motivoRechazo(c, hasta);
// Las propuestas caducan: las de "ahora" solo valen en el entreno en que se hicieron; el resto, 7 días.
function vigente(m, c) {
  if (deSesion(c.tipo)) return c.sesion == null ? (m.cambios || []).some(d => d.tipo === 'empezar') : !!S.activa && c.sesion === S.activa.inicio;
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
    ahora_mover: () => `Ahora · ${n(c.ej)}: a la posición <b>${num(+c.pos + 1)}</b> de hoy`,
    ahora_hecha: () => `Ahora · ${n(c.ej)}: serie hecha, <b>${c.kg != null ? `${num(c.kg)} kg × ` : ''}${num(c.reps)}${c.kg != null ? '' : ' reps'}</b>`,
    ahora_luego: () => `Ahora · ${n(c.ej)}: <b>para luego</b>`,
    mover: () => `${dia()}: ${n(c.ej)} a la posición <b>${num(+c.pos + 1)}</b>`,
    terminar: () => `Terminar y guardar <b>${c.dia ? dia() : 'el entreno'}</b>`,
    descartar: () => `Descartar <b>${c.dia ? dia() : 'el entreno'}</b> sin guardar`,
    reloj: () => c.parar ? 'Descanso: <b>parado</b>' : `Descanso: <b>${+c.mas > 0 ? '+' : '−'}${num(Math.abs(+c.mas))} s</b>`,
    borrar_entreno: () => `Borrar el entreno del <b>${esc(fbonita(c.fecha))}</b>`,
    foto_progreso: () => `Foto de progreso de hoy: <b>${esc((TIPOS_FOTO.find(x => x[0] === c.postura) || [])[1] || '')}</b>`,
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
    meta_peso: () => c.quitar === true ? 'Quitar la <b>meta de peso</b>' : `Meta de peso: <b>${num(Math.round(+c.kg * 10) / 10)} kg</b>`,
    sueno: () => `Sueño${c.fecha && c.fecha !== hoy() ? ` del ${fcorta(c.fecha)}` : ' de anoche'}: <b>${txtSueno(horasSueno(c.dormido, c.despierto) || 0)}</b> (${esc(c.dormido)} – ${esc(c.despierto)})`,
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
// Lo que se guarda calculado a partir de las series (récords y sugerencias se calculan solos al pintar): totales del día,
// resumen de su semana y el peso propuesto que ya no sale de lo último que hizo. `antes`: S.logs como estaba.
function recalcular(antes) {
  const fechas = new Set();
  new Set([...Object.keys(antes), ...Object.keys(S.logs)]).forEach(id => {
    if (Array.isArray(S.logs[id])) { S.logs[id] = S.logs[id].filter(x => x && (x.sets || []).length).sort((x, y) => String(x.fecha).localeCompare(y.fecha)); if (!S.logs[id].length) delete S.logs[id]; }
    const a = antes[id] || [], b = S.logs[id] || [], ult = [...a, ...b].map(x => x.fecha).sort().pop();
    const tocadas = [...new Set([...a, ...b].map(x => x.fecha))].filter(f => JSON.stringify(a.filter(x => x.fecha === f)) !== JSON.stringify(b.filter(x => x.fecha === f)));
    tocadas.forEach(f => fechas.add(f));
    if (tocadas.includes(ult) && S.proxPeso) delete S.proxPeso[id];
  });
  fechas.forEach(f => {
    const d = S.dias[f]; if (!d || d.estado !== 'fui') return;
    d.series = Object.values(S.logs).flatMap(l => l.filter(x => x.fecha === f).flatMap(x => x.sets)).length; d.volumen = Math.round(volHecho(f));
  });
  new Set([...fechas].map(lunes)).forEach(lun => {
    const r = (S.resumenes || {})[lun]; if (!r) return;
    const c = cifrasSemana(lun);
    if (!c) delete S.resumenes[lun]; else if (JSON.stringify(c) !== JSON.stringify(r.c)) Object.assign(r, { c, txt: '', n: 0 });
  });
}
// Lo que el entrenador ajustó solo a partir del entreno de ese día se deshace (si no lo ha cambiado él después)
function deshacerAjustes(f) {
  (S.ajustesIA || []).filter(a => a.f === f).forEach(a => a.cambios.slice().reverse().forEach(z => {
    if (z.deshecho || deshacerTrozo(z.c, z.antes, z.despues)) return;
    z.deshecho = true;
    const h = (S.cambiosHechos || []).find(x => x.id === z.hid); if (h) h.t += ' (deshecho: ese entreno ya no vale)';
  }));
}
function borrarEntreno(f) {
  const d = S.dias[f], n = S.rutina.length, antes = clone(S.logs);
  deshacerAjustes(f);
  Object.keys(S.logs).forEach(id => { S.logs[id] = S.logs[id].filter(x => x.fecha !== f); });
  // si era el último entreno, la rotación vuelve a ese día
  if (d && d.estado === 'fui' && !Object.keys(S.dias).some(g => g > f && S.dias[g].estado === 'fui')) {
    const i = S.rutina.findIndex(x => x.id === d.rutina), j = S.rutina.findIndex(x => x.id === (d.primera || d.rutina)); // con dos ese día, al primero
    if (i >= 0 && S.siguiente % n === (i + 1) % n) S.siguiente = j >= 0 ? j : i;
  }
  delete S.dias[f];
  S.colaAjustes = (S.colaAjustes || []).filter(x => x.f !== f);
  recalcular(antes);
  const lun = lunes(f), r = (S.resumenes || {})[lun];
  if (r) { const c = cifrasSemana(lun); if (c) Object.assign(r, { c, txt: '', n: 0 }); else delete S.resumenes[lun]; }
}
// El ✓ dictado: la misma serie que marcaría él, con su descanso y su récord
function serieDictada(c) {
  const a = S.activa, i = a.items.indexOf(itemActivo(c.ej)), it = a.items[i], j = it.sets.findIndex(s => !s.hecho), s = it.sets[j];
  if (c.kg != null) s.kg = String(+c.kg);
  s.reps = String(+c.reps);
  marcarSerie(a, i, j);
  const desc = descansoTras(a, i, j);
  if (simulando) { if (desc) a.descansoFin = Date.now() + desc * 1000; return; }
  entrenadorEnDirecto('nada'); // lo que iba a decir de la serie anterior ya no vale: le contesta el chat
  const sig = it.sets.every(x => x.hecho) ? ejSiguiente(a, i) : i; ejAbierto = sig >= 0 ? sig : undefined;
  if (desc === 0) pararTimer(); else if (desc) iniciarTimer(desc);
  if (s.pr) celebrarRecord(it, s);
}
// Comprueba los cambios en orden, cada uno sobre lo que dejan los anteriores, en una copia: S no se toca
function simular(l, hasta) {
  const real = S; S = clone(real); simulando = true;
  try {
    return l.map(c => {
      try {
        const motivo = motivoRechazo(c, hasta), ya = !motivo && yaAplicado(c);
        if (!motivo && !ya) aplicarSeguro(c, antesDe(c), c.tipo === 'dato'); // los demás tipos escriben con la forma de la app
        return { motivo, ya };
      } catch (e) { return { motivo: `no se puede aplicar: ${e.message}`, ya: false }; }
    });
  } finally { S = real; simulando = false; }
}
// Las pantallas, pintadas en un contenedor suelto (mientras, $ y $$ solo ven ese contenedor): ¿alguna revienta?
function pintable() {
  const caja = document.createElement('div'), eje = ejAbierto;
  caja.innerHTML = '<main id="app"></main>'; raizDOM = caja;
  try { contextoIA(); [vInicio, vHoy, vComida, vCal, vPesos, vCuerpo, vAjustes].forEach(v => v()); return true; }
  catch (e) { return false; }
  finally { raizDOM = document; ejAbierto = eje; }
}
// Aplica y comprueba que la app se sigue pudiendo pintar; si revienta o la rompe, lo deja como estaba (`antes`) y lanza
function aplicarSeguro(c, antes, mirar = true) {
  try {
    aplicarCambio(c);
    if (mirar && !pintable()) {
      restaurarTrozo(JSON.parse(antes));
      if (pintable()) throw new Error('la app dejaría de pintarse');
      aplicarCambio(c); // ya fallaba antes: no es cosa de este cambio
    }
  } catch (e) { restaurarTrozo(JSON.parse(antes)); throw e; }
}
function aplicarCambio(c) {
  if (c.tipo === 'peso') { S.proxPeso = S.proxPeso || {}; S.proxPeso[c.ej] = +c.kg; return; }
  if (c.tipo === 'no_hay') { S.noHay = [...new Set((S.noHay || []).concat(c.ej))]; return; }
  if (c.tipo === 'empezar') { const i = S.rutina.findIndex(x => x.id === c.dia); if (S.activa || i < 0) return; if (simulando) crearActiva(i); else { tab = 'hoy'; empezar(i); } return; }
  if (c.tipo === 'terminar') { if (simulando) { guardarSesion(S.activa); S.activa = null; } else terminar(true); return; }
  if (c.tipo === 'descartar') { S.activa = null; if (!simulando) { entrenadorEnDirecto('nada'); ejAbierto = undefined; pararTimer(); refrescar(); } return; }
  if (c.tipo === 'reloj') { if (!simulando) { if (c.parar) pararTimer(); else moverDescanso(+c.mas); } return; }
  if (c.tipo === 'borrar_entreno') { borrarEntreno(c.fecha); refrescar(); return; }
  if (c.tipo === 'dato') {
    const antes = /^logs(\.|$)/.test(c.ruta) ? clone(S.logs) : null, r = rutaDato(c.ruta);
    if (c.borrar) { if (Array.isArray(r.o)) r.o.splice(r.k, 1); else delete r.o[r.k]; } else r.o[r.k] = JSON.parse(JSON.stringify(conOcultos(conFotos(c.valor, r.o[r.k]), r.o[r.k])));
    if (antes) recalcular(antes);
    refrescar(); return;
  }
  if (c.tipo === 'dias_gym') { const d = [...new Set(c.dias.map(Number))].sort((a, b) => a - b); S.perfil = Object.assign(S.perfil || {}, { diasGym: d, objetivoSemanal: d.length }); refrescar(); return; }
  if (c.tipo === 'descansar' || c.tipo === 'entrenar') { S.planDia = S.planDia || {}; S.planDia[c.fecha] = c.tipo === 'descansar' ? 'descanso' : 'entreno'; refrescar(); return; }
  if (c.tipo === 'objetivo') { S.perfil = Object.assign(S.perfil || {}, { modo: c.modo, kcalManual: +c.kcal || 0 }); return; }
  if (CAMPO_CAMBIO[c.tipo] || c.tipo === 'meta_pasos' || c.tipo === 'meta_agua' || c.tipo === 'meta_peso' || c.tipo === 'comida') {
    const f = hoy(), d10 = v => Math.round(+v * 10) / 10;
    if (c.tipo === 'foto_progreso') { const id = 'fp' + Date.now() + c.postura; copiarFoto(fotoChat(c.foto).id, id); S.fotosProgreso = (S.fotosProgreso || []).filter(x => !(x.f === f && x.t === c.postura)).concat({ id, f, t: c.postura }); }
    if (c.tipo === 'pendiente') nuevoPendiente(c.txt, 'ia');
    if (c.tipo === 'pendiente_hecho') pendienteDe(c).hecho = f;
    if (c.tipo === 'pendiente_quitar') { const p = pendienteDe(c); S.pendientes = S.pendientes.filter(x => x !== p); }
    if (c.tipo === 'meta_pasos') S.perfil = Object.assign(S.perfil || {}, { metaPasos: +c.pasos });
    if (c.tipo === 'meta_agua') S.perfil = Object.assign(S.perfil || {}, { metaVasos: +c.vasos });
    if (c.tipo === 'meta_peso') { S.perfil = Object.assign(S.perfil || {}, { metaPeso: d10(c.kg) }); if (c.quitar === true) delete S.perfil.metaPeso; }
    if (c.tipo === 'sueno') ponerSueno(c.fecha || f, c.dormido, c.despierto);
    if (c.tipo === 'agua') S.agua = Object.assign(S.agua || {}, { [f]: +c.vasos });
    if (c.tipo === 'pesaje') S.pesos = (S.pesos || []).filter(x => x.f !== f).concat({ f, kg: d10(c.kg) }).slice(-400);
    if (c.tipo === 'cintura') S.cintura = (S.cintura || []).filter(x => x.f !== f).concat({ f, cm: d10(c.cm) }).slice(-200);
    if (c.tipo === 'comida') {
      const h = new Date().toTimeString().slice(0, 5), o = c.foto != null && fotoChat(c.foto), id = 'cf' + Date.now() + Math.random().toString(36).slice(2, 5);
      if (o) copiarFoto(o.id, id);
      S.comidas = S.comidas || {}; (S.comidas[f] = S.comidas[f] || []).push({ n: limpio(c.n), t: c.momento || momentoPorHora(h), kcal: Math.round(+c.kcal), p: Math.round(+c.p), carb: Math.round(+c.carb || 0), grasa: Math.round(+c.grasa || 0), h, ...(o ? { foto: o.mini, fotosId: [id] } : {}) });
    }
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
    if (c.tipo === 'ahora_mover') recolocar(a.items, c.ej, c.pos);
    if (c.tipo === 'ahora_hecha') serieDictada(c);
    if (c.tipo === 'ahora_luego') { // como «Saltar por ahora»: pasa al siguiente y este queda el último
      const sig = a.items[ejSiguiente(a, a.items.indexOf(it))]; a.items.splice(a.items.indexOf(it), 1); a.items.push(it);
      if (!simulando) ejAbierto = a.items.indexOf(sig);
    }
    if (!simulando && ['ahora_mover', 'ahora_quitar'].includes(c.tipo)) ejAbierto = undefined;
    if (!simulando && tab === 'hoy') setTimeout(() => { if (!$('#chatp')) render(); }, 0);
    return;
  }
  const d = S.rutina.find(x => x.id === c.dia), i = d.ejercicios.findIndex(x => x.ej === c.ej);
  if (c.tipo === 'nombre_dia') { d.nombre = limpio(c.nombre); refrescar(); return; }
  if (c.tipo === 'series') Object.assign(d.ejercicios[i], { s: Math.max(1, +c.s || 3), r: [+c.r0 || 6, +c.r1 || 8] });
  if (c.tipo === 'descanso') d.ejercicios[i].d = Math.max(30, +c.d || 90);
  if (c.tipo === 'lados') { if (c.lados) d.ejercicios[i].lados = true; else delete d.ejercicios[i].lados; if (S.activa && S.activa.rutina === d.id) { const it = itemActivo(c.ej); if (it) it.lados = c.lados; } }
  if (c.tipo === 'cambiar') d.ejercicios[i].ej = c.por;
  if (c.tipo === 'quitar') d.ejercicios.splice(i, 1);
  if (c.tipo === 'anadir') {
    if (c.pedido && c.pos != null && +c.pos < d.ejercicios.length) d.ordenFijo = true; // él ha dicho dónde
    d.ejercicios.splice(Math.min(d.ejercicios.length, Math.max(0, c.pos ?? d.ejercicios.length)), 0, { ej: c.ej, s: +c.s || 3, r: [+c.r0 || 6, +c.r1 || 8], d: +c.d || 90 });
  }
  if (c.tipo === 'mover') {
    recolocar(d.ejercicios, c.ej, c.pos); d.ordenFijo = true;
    if (S.activa && S.activa.rutina === d.id) { recolocar(S.activa.items, c.ej, c.pos); if (!simulando) ejAbierto = undefined; }
    refrescar();
  }
  if (['anadir', 'cambiar', 'quitar'].includes(c.tipo) && !d.ordenFijo) d.ejercicios = alternar(d.ejercicios, S.propios); // alternando grupos, salvo orden puesto por él
}

// ---------- Deshacer ----------
// Cada cambio aplicado guarda cómo estaba lo que tocó (un trozo del estado, como JSON). Deshacer lo restaura, pero solo si
// ese trozo sigue igual que justo después de aplicar: si el usuario lo ha vuelto a tocar, no se pisa su cambio.
// Lo que guarda cada tipo de la app (no del plan) en S: se restaura entero (son listas o mapas pequeños)
const campos = (c, mas) => ({ k: 'campos', c, v: Object.fromEntries(c.map(x => [x, S[x]])), ...mas });
const CAMPO_CAMBIO = { foto_progreso: 'fotosProgreso', pendiente: 'pendientes', pendiente_hecho: 'pendientes', pendiente_quitar: 'pendientes', agua: 'agua', sueno: 'sueno', pesaje: 'pesos', cintura: 'cintura', ajuste_maquina: 'ajustes', no_hay: 'noHay' };
const trozoCambio = c => {
  const t = c.tipo;
  if (t === 'peso') return { k: 'peso', ej: c.ej, v: (S.proxPeso || {})[c.ej] };
  if (t === 'dias_gym' || t === 'objetivo' || t === 'meta_pasos' || t === 'meta_agua' || t === 'meta_peso') return { k: 'perfil', v: S.perfil || {} };
  if (CAMPO_CAMBIO[t]) return { k: 'campo', c: CAMPO_CAMBIO[t], v: S[CAMPO_CAMBIO[t]] };
  if (t === 'empezar' || t === 'descartar') return campos(['activa']);
  if (t === 'terminar') return campos(['activa', 'logs', 'dias', 'siguiente'], { fin: true });
  if (t === 'borrar_entreno') return campos(['logs', 'dias', 'siguiente', 'proxPeso', 'colaAjustes', 'ajustesIA', 'rutina', 'resumenes']);
  if (t === 'mover' || (t === 'lados' && S.activa && S.activa.rutina === c.dia)) return campos(['rutina', 'activa']);
  if (t === 'reloj') return { k: 'reloj', fin: (S.activa && S.activa.descansoFin) || 0, tot: (S.activa && S.activa.descansoTot) || 0 };
  if (t === 'dato') { const top = String(c.ruta || '').split('.')[0]; return top === 'logs' ? campos(['logs', 'dias', 'proxPeso', 'resumenes']) : { k: 'campo', c: top, v: S[top] }; }
  if (t === 'comida') return { k: 'comidas', f: hoy(), v: (S.comidas || {})[hoy()] };
  if (t === 'nombre_dia') { const d = S.rutina.find(x => x.id === c.dia); return { k: 'nombre', dia: c.dia, v: d ? d.nombre : null }; }
  if (t === 'descansar' || t === 'entrenar') return { k: 'plan', f: c.fecha, v: (S.planDia || {})[c.fecha] };
  if (t.startsWith('ahora_')) return { k: 'activa', ini: S.activa ? S.activa.inicio : 0, v: S.activa ? S.activa.items : null, ...(t === 'ahora_hecha' ? { serie: true } : {}) };
  const d = S.rutina.find(x => x.id === c.dia); return { k: 'rutina', dia: c.dia, v: d ? d.ejercicios : null, ...(d && d.ordenFijo ? { fijo: true } : {}) };
};
// El entreno en curso vuelve como estaba: también su reloj de descanso y lo que hay en pantalla
function ponerAlDia() {
  if (simulando) return;
  entrenadorEnDirecto('nada'); ejAbierto = undefined;
  const fin = S.activa && S.activa.descansoFin;
  if (fin > Date.now()) iniciarTimer((fin - Date.now()) / 1000, S.activa.descansoTot); else pararTimer();
}
function restaurarTrozo(z) {
  if (z.k === 'peso') { S.proxPeso = S.proxPeso || {}; if (z.v == null) delete S.proxPeso[z.ej]; else S.proxPeso[z.ej] = z.v; }
  if (z.k === 'perfil') S.perfil = z.v;
  if (z.k === 'plan') { S.planDia = S.planDia || {}; if (z.v == null) delete S.planDia[z.f]; else S.planDia[z.f] = z.v; }
  if (z.k === 'activa' && S.activa && S.activa.inicio === z.ini && z.v) { S.activa.items = z.v; if (!simulando) { ejAbierto = undefined; if (z.serie) pararTimer(); } if (tab === 'hoy') setTimeout(() => { if (!$('#chatp')) render(); }, 0); }
  if (z.k === 'rutina') { const d = S.rutina.find(x => x.id === z.dia); if (d && z.v) { d.ejercicios = z.v; if (z.fijo) d.ordenFijo = true; else delete d.ordenFijo; } }
  if (z.k === 'reloj' && !simulando) { if (z.fin > Date.now()) iniciarTimer((z.fin - Date.now()) / 1000, z.tot); else pararTimer(); }
  if (z.k === 'campos') {
    z.c.forEach(k => { if (k in z.v) S[k] = z.v[k]; else delete S[k]; });
    if (z.fin && z.v.activa) { S.colaAjustes = (S.colaAjustes || []).filter(x => x.ini !== z.v.activa.inicio); deshacerAjustes(z.v.activa.fecha); }
    if (z.pp) Object.entries(z.pp).forEach(([id, k]) => { S.proxPeso = S.proxPeso || {}; if (!(id in S.proxPeso)) S.proxPeso[id] = k; });
    if (z.c.includes('activa')) ponerAlDia();
  }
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
// Lo que hay que reponer al deshacer: el trozo que toca y, al terminar, los pesos propuestos que el entreno gasta
// (aparte: no entran en la comparación de deshacerTrozo, que el ajuste automático los toca)
function antesDe(c) {
  const z = trozoCambio(c);
  if (c.tipo === 'terminar' && S.activa) z.pp = Object.fromEntries(S.activa.items.filter(it => Object.hasOwn(S.proxPeso || {}, it.ej)).map(it => [it.ej, S.proxPeso[it.ej]]));
  return JSON.stringify(z);
}
// Aplica el cambio y devuelve la función que lo deshace (con .antes y .despues por si hay que guardarlo). Lanza si no se puede.
function aplicarReversible(c) {
  const antes = antesDe(c); aplicarSeguro(c, antes); const despues = JSON.stringify(trozoCambio(c));
  return Object.assign(() => deshacerTrozo(c, antes, despues), { antes, despues });
}

// Ajustes de IA (en la pestaña Rutina)
function seccionIA() {
  const k = claveIA(), tipo = k ? (k.startsWith('sk-ant-') ? 'Claude' : 'Gemini') : '';
  return `<div class="sec"><span class="t2">Inteligencia artificial</span></div>
    <div class="card"><div class="t3 row" style="gap:8px">${k ? `<span style="color:var(--ok)">${ic('checkC', 18)}</span>Activada con ${tipo}` : 'Sin activar'}</div>
    <p class="mut sm" style="margin:6px 0 10px">La usan el <b>entrenador</b> y las <b>fotos de comida</b>. Pega tu clave de la API de Claude (empieza por sk-ant-). Se guarda solo en este móvil.</p>
    <div class="row"><input class="campo sp" id="iaClave" type="password" autocomplete="off" placeholder="${k ? 'Nueva clave' : 'sk-ant-...'}"><button class="mini l" id="iaOk" style="height:50px">Guardar</button></div>
    ${k ? '<div class="row" style="margin-top:8px"><button class="mini" id="iaTest">Probar</button><button class="mini" id="iaBorra" style="color:var(--mal)">Quitar clave</button></div>' : ''}${campoVoz()}</div>${k || S.gasto ? seccionGastoIA() : ''}`;
}
function cablearIA() {
  cablearVoz(); cablearGastoIA();
  const ok = $('#iaOk'); if (!ok) return;
  ok.onclick = () => { const v = $('#iaClave').value.trim(); if (!v) return; try { localStorage.setItem('migym.ia', v); } catch (e) {} toast('Clave guardada'); render(); };
  const bo = $('#iaBorra'); if (bo) bo.onclick = async () => { if (await confirmar('¿Quitar la clave de este móvil?', 'El entrenador y las fotos de comida dejarán de funcionar hasta que pongas otra.', 'Quitar')) { try { localStorage.removeItem('migym.ia'); } catch (e) {} render(); } };
  const te = $('#iaTest'); if (te) te.onclick = async () => {
    te.textContent = 'Probando…';
    try {
      const r = claveClaude() ? await pedirClaude({ model: MODELO_RAPIDO, max_tokens: 20, thinking: { type: 'disabled' }, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Responde solo: ok' }] }, 20000, null, USO.entrenador)
        : (await preguntarIA('Responde solo con este JSON: {"ok":true}')).ok;
      if (!r) throw new Error('respuesta rara'); toast('Funciona correctamente');
    } catch (e) { toast('Error: ' + e.message.slice(0, 60)); }
    te.textContent = 'Probar';
  };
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
  if (c.tipo === 'meta_peso') return c.quitar === true ? !(S.perfil || {}).metaPeso : (S.perfil || {}).metaPeso === Math.round(+c.kg * 10) / 10;
  if (c.tipo === 'sueno') { const x = suenoMano(c.fecha || hoy()); return !!x && x.d === c.dormido && x.a === c.despierto; }
  if (c.tipo === 'agua') return vasosHoy() === +c.vasos;
  if (c.tipo === 'pesaje') return (S.pesos || []).some(x => x.f === hoy() && x.kg === Math.round(+c.kg * 10) / 10);
  if (c.tipo === 'cintura') return (S.cintura || []).some(x => x.f === hoy() && x.cm === Math.round(+c.cm * 10) / 10);
  if (c.tipo === 'ajuste_maquina') return (S.ajustes[c.ej] || '') === limpio(c.txt);
  if (c.tipo === 'ahora_mover') return !!itemActivo(c.ej) && S.activa.items.findIndex(x => x.ej === c.ej) === Math.min(+c.pos, S.activa.items.length - 1);
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return false;
  if (c.tipo === 'mover') { const en = l => l.findIndex(x => x.ej === c.ej) === Math.min(+c.pos, l.length - 1); return en(d.ejercicios) && (!S.activa || S.activa.rutina !== d.id || !itemActivo(c.ej) || en(S.activa.items)); }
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
  const ve = a.items[ejAbierto >= 0 && ejAbierto < a.items.length ? ejAbierto : ejActual(a)], quedan = Math.ceil(((a.descansoFin || 0) - Date.now()) / 1000);
  return `ENTRENO EN CURSO AHORA (${nombreDia(a.rutina)}, lleva ${min} min)${ult ? `; última serie hecha: ${ej(ult.it.ej).nombre}` : ''}.${ve ? ` EN PANTALLA: ${ej(ve.ej).nombre} (${ve.ej}).` : ''}${quedan > 0 ? ` Descanso en marcha: quedan ${quedan} s.` : ''}\n${filas}`;
}
