'use strict';
// ================= Entrenador IA =================
// Chat dentro de la app con Claude (o Gemini si la clave es de Google). Ve rutina, series, comentarios,
// composición corporal y comida, y propone cambios concretos que se aplican con un botón.
// Historial: S.chat = [{rol: 'yo'|'ia', txt, cambios?, aplicados?}]. Pesos propuestos: S.proxPeso = {ejId: kg}.

function contextoIA() {
  const o = objetivos(), p = perfil();
  const rutina = S.rutina.map(d => `Día ${d.id} "${d.nombre}": ` + d.ejercicios.map(x => `${x.ej} (${ej(x.ej).nombre}) ${x.s}x${x.r[0]}-${x.r[1]}, descanso ${x.d}s`).join('; ')).join('\n');
  const hist = Object.entries(S.logs).map(([id, l]) => `${id} (${ej(id).nombre}): ` + l.slice(-4).map(x => `${x.fecha}: ${x.sets.map(s => `${s.kg}x${s.reps}`).join(',')}${x.nota ? ` [comentario: ${x.nota}]` : ''}`).join(' | ')).join('\n') || 'sin entrenos aún';
  // Orden real en que hizo los ejercicios cada día (importa: llega cansado a lo que hace después)
  const fechas = [...new Set(Object.values(S.logs).flatMap(l => l.map(x => x.fecha)))].sort().slice(-6);
  const ordenDias = fechas.map(f => { const xs = Object.entries(S.logs).map(([id, l]) => ({ id, x: l.find(z => z.fecha === f) })).filter(o => o.x).sort((a, b) => (a.x.orden || 99) - (b.x.orden || 99));
    return `${f}: ` + xs.map(o => `${ej(o.id).nombre}${o.x.hora ? ` (${o.x.hora})` : ''}`).join(' → '); }).join(String.fromCharCode(10)) || 'sin datos';
  const cuerpo = (S.cuerpo || []).map(x => `${x.fecha}: ` + CAMPOS.filter(([k]) => x[k] != null).map(([k, n, u]) => `${n} ${x[k]} ${u}`).join(', ')).join('\n') || 'sin pruebas';
  const dias = Object.keys(S.comidas || {}).sort().slice(-7).map(f => { const s = sumar(S.comidas[f]); return `${f}: ${s.kcal} kcal, ${s.p} g proteína`; }).join('\n') || 'sin registros';
  const cat = catalogo().map(e => `${e.id}=${e.nombre} [${e.grupo}, ${e.tipo}]`).join('; ');
  const asist = Object.entries(S.dias).filter(([, x]) => x.estado === 'fui').map(([f]) => f).sort().slice(-12).join(', ') || 'ninguno';
  return `PERFIL: hombre, ${p.edad} años, ${p.altura} cm, ${kg(pesoActual())} kg. Entrena fuerza, objetivo 6-8 reps (top 8), SOLO máquinas, poleas y multipower, NADA de peso libre, NADA de pierna. Prefiere máquinas guiadas SIN discos (tipo Máquina/EGYM/Polea/Multipower): no propongas ejercicios de tipo "Discos" salvo que él lo pida. Sesiones de 1 h - 1 h 15. Le gusta alternar grupos (pecho, tríceps, pecho, tríceps...); la app reordena sola los días de dos grupos para alternarlos. En discos y multipower los kg son solo discos, sin la barra.
OBJETIVO NUTRICIÓN: ${o.plan.nombre}, ${o.kcal} kcal y ${o.prot} g proteína al día (gasto estimado ${Math.round(o.tmb.v * 1.55)} kcal; metabolismo basal ${o.tmb.v}).
RUTINA (rota A, B, C, D; próximo: día ${proximo().id}):
${rutina}
ÚLTIMAS SESIONES POR EJERCICIO:
${hist}
ORDEN REAL EN QUE HIZO LOS EJERCICIOS CADA DÍA (lo de después se hace con más fatiga; tenlo en cuenta al valorar pesos y reps):
${ordenDias}
DÍAS ENTRENADOS RECIENTES: ${asist}
COMPOSICIÓN CORPORAL:
${cuerpo}
HOY: ${hoy()} (${DIAS[new Date().getDay()]}).
CAMBIOS SUELTOS DE CALENDARIO: ${Object.entries(S.planDia || {}).filter(([f]) => f >= hoy()).map(([f, v]) => `${f} ${v}`).join('; ') || 'ninguno'}.
OBJETIVO SEMANAL: ${objetivoSemana()} entrenos; esta semana lleva ${entrenosSemana(lunes(hoy()))}. Días de gym: ${diasGym().map(i => DIAS[(i + 1) % 7]).join(', ')}. Próximos (calendario): ${Object.entries(planFuturo(fstr(new Date(Date.now() + 9 * 864e5)))).sort().slice(0, 6).map(([f, id]) => `${f} ${nombreDia(id)}`).join('; ') || 'ninguno'}.
PESAJES RECIENTES: ${pesosTodos().slice(-10).map(x => `${x.f} ${x.kg} kg`).join(', ') || 'ninguno'}
GASTO REAL (comida apuntada + pesajes + pasos): ${iaGasto()}
RITMO DE PESO: ${iaRitmo()}
CINTURA (cm): ${iaCintura()}
¿MANTIENE LA FUERZA? (mejor 1RM estimado, últimas 2 semanas vs hace 4-6): ${iaFuerza()}
RÉCORDS: ${records().slice(0, 10).map(r => `${ej(r.id).nombre} ${r.s.kg}x${r.s.reps} (${r.fecha})`).join('; ') || 'ninguno'}
${entrenoEnCurso()}
${contextoSalud()}
COMIDA ÚLTIMOS DÍAS:
${dias}
AJUSTES DE MÁQUINAS: ${JSON.stringify(S.ajustes || {})}
YA APLICADO Y PENDIENTE (no lo vuelvas a proponer): ${pendientesIA()}
CATÁLOGO DE MÁQUINAS DE SU GIMNASIO (usa SOLO estos ids): ${cat}`;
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
  if (/\b(sin|no|nada de|nunca|evita\w*)\b[^.!?\n]{0,25}\bdiscos?\b/.test(t)) return false;
  const nombre = sinAcentos(ej(id).nombre).replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  return /\bdiscos?\b/.test(t) || (!!nombre && t.includes(nombre)) || t.split(/[^a-z0-9_]+/).includes(id.toLowerCase());
}
const sinDiscos = (id, hasta) => existeEj(id) && (ej(id).tipo !== 'Discos' || pideDiscos(id, hasta));
const repsOk = (c, opcional) => entero(c.r0, 1, 30, opcional) && entero(c.r1, 1, 30, opcional) && (c.r0 == null || c.r1 == null || +c.r0 <= +c.r1);
// hasta: nº de mensajes del chat que cuentan como "lo que pidió" (al aplicar, los anteriores a la propuesta).
function validoCambio(c, hasta = (S.chat || []).length) {
  if (!c || typeof c !== 'object' || typeof c.tipo !== 'string') return false;
  if (c.ej != null && typeof c.ej !== 'string') return false;
  const sd = id => sinDiscos(id, hasta);
  // fecha real (ida y vuelta por Date: 2026-99-99 no vale), de hoy a un año como mucho
  const fechaOk = f => { if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return false; const d = fdate(f); return fstr(d) === f && f >= hoy() && (d - fdate(hoy())) / 864e5 <= 365; };
  if (c.tipo === 'dias_gym') return Array.isArray(c.dias) && c.dias.length > 0 && c.dias.every(d => entero(d, 0, 6));
  if (c.tipo === 'descansar' || c.tipo === 'entrenar') return fechaOk(c.fecha) && !(S.dias[c.fecha] && S.dias[c.fecha].estado === 'fui');
  if (c.tipo === 'objetivo') return Object.keys(MODOS).includes(c.modo) && (!c.kcal || enRango(c.kcal, 1201, 4999));
  if (c.tipo.startsWith('ahora_')) {
    const it = itemActivo(c.ej); if (!it) return false;
    if (c.tipo === 'ahora_peso') return enRango(c.kg, 0, 400) && pendientes(it).length > 0;
    if (c.tipo === 'ahora_series') return entero(c.s, 1, 8) && +c.s >= it.sets.filter(s => s.hecho).length;
    if (c.tipo === 'ahora_cambiar') return sd(c.por) && !itemActivo(c.por) && !it.sets.some(s => s.hecho);
    if (c.tipo === 'ahora_quitar') return !it.sets.some(s => s.hecho);
    return false;
  }
  if (c.tipo === 'peso') return existeEj(c.ej) && enRango(c.kg, 0, 400);
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return false;
  const tiene = id => d.ejercicios.some(x => x.ej === id);
  if (c.tipo === 'anadir') return sd(c.ej) && !tiene(c.ej) && entero(c.s, 1, 8, true) && repsOk(c, true) && enRango(c.d, 30, 300, true) && entero(c.pos, 0, 50, true);
  if (!tiene(c.ej)) return false;
  if (c.tipo === 'cambiar') return sd(c.por) && !tiene(c.por);
  if (c.tipo === 'series') return entero(c.s, 1, 8) && repsOk(c);
  if (c.tipo === 'descanso') return enRango(c.d, 30, 300);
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
    ahora_cambiar: () => `Ahora · ${n(c.ej)} → <b>${n(c.por)}</b>`,
    ahora_quitar: () => `Ahora · quitar <b>${n(c.ej)}</b> de hoy`,
  })[c.tipo];
  return f ? f() : '';
}
// Lo mismo en texto plano (sin etiquetas ni entidades) para el historial y el prompt; esc() se aplica al pintarlo.
const planoCambio = c => textoCambio(c).replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|#39|amp);/g, (m, e) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' })[e]);
function aplicarCambio(c) {
  if (c.tipo === 'peso') { S.proxPeso = S.proxPeso || {}; S.proxPeso[c.ej] = +c.kg; return; }
  if (c.tipo === 'dias_gym') { const d = [...new Set(c.dias.map(Number))].sort((a, b) => a - b); S.perfil = Object.assign(S.perfil || {}, { diasGym: d, objetivoSemanal: d.length }); refrescar(); return; }
  if (c.tipo === 'descansar' || c.tipo === 'entrenar') { S.planDia = S.planDia || {}; S.planDia[c.fecha] = c.tipo === 'descansar' ? 'descanso' : 'entreno'; refrescar(); return; }
  if (c.tipo === 'objetivo') { S.perfil = Object.assign(S.perfil || {}, { modo: c.modo, kcalManual: +c.kcal || 0 }); return; }
  if (c.tipo.startsWith('ahora_')) { // solo el entreno de hoy; el plan no se toca
    const a = S.activa, it = itemActivo(c.ej);
    if (c.tipo === 'ahora_peso') pendientes(it).forEach(s => { s.kg = +c.kg; });
    if (c.tipo === 'ahora_series') { const n = Math.max(1, +c.s); while (it.sets.length < n) { const l = it.sets[it.sets.length - 1]; it.sets.push({ kg: l ? l.kg : '', reps: '', hecho: false, ant: '—', ph: it.r[1] }); } while (it.sets.length > n && !it.sets[it.sets.length - 1].hecho) it.sets.pop(); }
    if (c.tipo === 'ahora_cambiar') { it.ej = c.por; const o = ej(c.por).ori; it.sets.forEach(s => { s.kg = o ?? ''; s.ant = '—'; }); }
    if (c.tipo === 'ahora_quitar') a.items.splice(a.items.indexOf(it), 1);
    if (tab === 'hoy') setTimeout(() => { if (!$('#chatp')) render(); }, 0);
    return;
  }
  const d = S.rutina.find(x => x.id === c.dia), i = d.ejercicios.findIndex(x => x.ej === c.ej);
  if (c.tipo === 'series') Object.assign(d.ejercicios[i], { s: Math.max(1, +c.s || 3), r: [+c.r0 || 6, +c.r1 || 8] });
  if (c.tipo === 'descanso') d.ejercicios[i].d = Math.max(30, +c.d || 90);
  if (c.tipo === 'cambiar') d.ejercicios[i].ej = c.por;
  if (c.tipo === 'quitar') d.ejercicios.splice(i, 1);
  if (c.tipo === 'anadir') d.ejercicios.splice(Math.min(d.ejercicios.length, Math.max(0, c.pos ?? d.ejercicios.length)), 0, { ej: c.ej, s: +c.s || 3, r: [+c.r0 || 6, +c.r1 || 8], d: +c.d || 90 });
  if (['anadir', 'cambiar', 'quitar'].includes(c.tipo)) d.ejercicios = alternar(d.ejercicios, S.propios); // siempre alternando grupos
}

// Ajustes de IA (en la pestaña Rutina)
function seccionIA() {
  const k = claveIA(), tipo = k ? (k.startsWith('sk-ant-') ? 'Claude' : 'Gemini') : '';
  return `<div class="sec"><span class="t2">Inteligencia artificial</span></div>
    <div class="card"><div class="t3 row" style="gap:8px">${k ? `<span style="color:var(--ok)">${ic('checkC', 18)}</span>Activada con ${tipo}` : 'Sin activar'}</div>
    <p class="mut sm" style="margin:6px 0 10px">La usan el <b>entrenador</b> y las <b>fotos de comida</b>. Pega tu clave de la API de Claude (empieza por sk-ant-). Se guarda solo en este móvil.</p>
    <div class="row"><input class="campo sp" id="iaClave" type="password" autocomplete="off" placeholder="${k ? 'Nueva clave' : 'sk-ant-...'}"><button class="mini l" id="iaOk" style="height:50px">Guardar</button></div>
    ${k ? '<div class="row" style="margin-top:8px"><button class="mini" id="iaTest">Probar</button><button class="mini" id="iaBorra" style="color:var(--mal)">Quitar clave</button></div>' : ''}</div>`;
}
function cablearIA() {
  const ok = $('#iaOk'); if (!ok) return;
  ok.onclick = () => { const v = $('#iaClave').value.trim(); if (!v) return; try { localStorage.setItem('migym.ia', v); } catch (e) {} toast('Clave guardada'); render(); };
  const bo = $('#iaBorra'); if (bo) bo.onclick = async () => { if (await confirmar('¿Quitar la clave de este móvil?', 'El entrenador y las fotos de comida dejarán de funcionar hasta que pongas otra.', 'Quitar')) { try { localStorage.removeItem('migym.ia'); } catch (e) {} render(); } };
  const te = $('#iaTest'); if (te) te.onclick = async () => { te.textContent = 'Probando…'; try { const r = await preguntarIA('Responde solo con este JSON: {"ok":true}'); if (!r || r.ok !== true) throw new Error('respuesta rara'); toast('Funciona correctamente'); } catch (e) { toast('Error: ' + e.message.slice(0, 60)); } te.textContent = 'Probar'; };
}

// Lo que ya está hecho/pendiente, para que la IA no lo repita
function pendientesIA() {
  const l = [];
  Object.entries(S.proxPeso || {}).forEach(([id, k]) => l.push(`${ej(id).nombre}: próxima vez ${k} kg (pendiente)`));
  (S.cambiosHechos || []).forEach(c => l.push(c.t + ' (aplicado)'));
  return l.slice(-25).join('; ') || 'nada';
}
// ¿El cambio ya coincide con lo que tiene? (entonces no se muestra)
function yaAplicado(c) {
  if (c.tipo === 'dias_gym') return JSON.stringify([...new Set(c.dias.map(Number))].sort((a, b) => a - b)) === JSON.stringify(diasGym());
  if (c.tipo === 'descansar') return (S.planDia || {})[c.fecha] === 'descanso';
  if (c.tipo === 'entrenar') return (S.planDia || {})[c.fecha] === 'entreno';
  if (c.tipo === 'peso') return (S.proxPeso || {})[c.ej] === +c.kg;
  const d = S.rutina.find(x => x.id === c.dia); if (!d) return false;
  const x = d.ejercicios.find(e => e.ej === c.ej);
  if (c.tipo === 'series') return !!x && x.s === +c.s && x.r[0] === +c.r0 && x.r[1] === +c.r1;
  if (c.tipo === 'descanso') return !!x && x.d === +c.d;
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
    return `- ${it.ej} (${ej(it.ej).nombre}) objetivo ${it.sets.length}x${it.r[1]}: hechas ${h.length ? h.map(s => `${s.kg}x${s.reps}`).join(', ') : 'ninguna'}; quedan ${p.length}${p.length ? ` a ${p[0].kg || '?'} kg` : ''}${it.nota ? ` [nota: ${it.nota}]` : ''}`;
  }).join('\n');
  const ult = a.items.flatMap(it => it.sets.filter(s => s.hecho && s.t).map(s => ({ it, t: s.t }))).sort((x, y) => y.t - x.t)[0];
  return `ENTRENO EN CURSO AHORA (${nombreDia(a.rutina)}, lleva ${min} min)${ult ? `; está con: ${ej(ult.it.ej).nombre}` : ''}:\n${filas}`;
}
