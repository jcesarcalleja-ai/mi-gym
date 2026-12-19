'use strict';
// ================= Inicio =================
// Lo esencial de un vistazo: nutrición de hoy, entreno, semana y cuerpo. La IA está en el botón flotante.
// Al entrar, render() pone la cascada y llenar() anima lo marcado con data-cuenta / data-pop (ui.js).

// Lo siguiente que toca comer y lo que falta de proteína (una sola línea, sin repetir las kcal del anillo)
function siguienteComida(l, s, o) {
  const h = new Date().getHours(), tiene = k => l.some(c => momentoDe(c) === k);
  const orden = [['desayuno', 'desayunar', 'sol'], ['comida', 'comer', 'comida'], ['cena', 'cenar', 'luna']];
  const toca = orden.slice(h < 11 ? 0 : h < 16 ? 1 : 2).find(([k]) => !tiene(k));
  const fp = Math.round(o.prot - s.p), prot = fp > 0 ? `faltan <b>${fp}&nbsp;g</b> de proteína` : '<b>proteína cumplida</b>';
  return { ic: toca ? toca[2] : 'check', txt: toca ? `Te toca <b>${toca[1]}</b> · ${prot}` : `Día cerrado · ${prot}` };
}
// Cambio de peso de la semana: media de los últimos 7 días frente a la de los 7 anteriores (una sola fuente para toda la app)
function cambioPesoSemana() {
  const ps = pesosTodos(), f0 = fdate(hoy()), dias = f => (f0 - fdate(f)) / 864e5;
  const media = l => l.length ? l.reduce((a, x) => a + x.kg, 0) / l.length : null;
  const a = media(ps.filter(x => dias(x.f) < 7)), b = media(ps.filter(x => dias(x.f) >= 7 && dias(x.f) < 14));
  return a == null || b == null ? null : Math.round((a - b) * 10) / 10;
}
const textoPesoSemana = d => d == null ? '' : d === 0 ? 'igual que la semana pasada' : `${d < 0 ? '−' : '+'}${kg(Math.abs(d))} kg esta semana`;
// Descanso o tiempo del entreno en curso (se actualiza cada segundo mientras se ve)
function textoCurso() {
  const a = S.activa; if (!a) return '';
  const tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
  const r = a.descansoFin ? Math.ceil((a.descansoFin - Date.now()) / 1000) : 0;
  if (r > 0) return `Descanso <span class="desc">${Math.floor(r / 60)}:${pad(r % 60)}</span>`;
  return `${he} de ${tot} series · ${Math.max(1, Math.round((Date.now() - a.inicio) / 60000))} min`;
}
let tIni = null;
// App recién estrenada: bienvenida con el primer entreno y 3 pasos que se tachan (con animación la primera vez que se cumplen)
function bienvenida(sig) {
  const pasos = [['ent', 'Haz tu primer entreno', false], ['com', 'Haz una foto a una comida', Object.values(S.comidas || {}).some(l => (l || []).length)], ['peso', 'Apunta tu peso', (S.pesos || []).length > 0]];
  let vistos = []; try { vistos = JSON.parse(localStorage.getItem('migym.pasos') || '[]'); } catch (e) {}
  const hechos = pasos.filter(p => p[2]).map(p => p[0]);
  try { localStorage.setItem('migym.pasos', JSON.stringify(hechos)); } catch (e) {}
  return `<div class="card hola"><div class="eyebrow">Hola</div><div class="t2">Tu primer entreno es ${esc(sig.nombre.toLowerCase())}</div>
    <div class="mut">Unos ${minutos(sig)} min · ${sig.ejercicios.length} máquinas</div>
    <button class="btn pri" id="iniHola">Empezar el primero ${ic('der', 18)}</button>
    <div class="pasos-ini">${pasos.map(([k, t, ok]) => `<button class="pi ${ok ? 'ok' : ''} ${ok && !vistos.includes(k) ? 'nuevo' : ''}" data-paso="${k}"><span class="pi-c">${ic('check', 14)}</span><span class="pi-t">${t}</span></button>`).join('')}</div></div>`;
}

function vInicio() {
  const f = hoy(), o = objetivos(), l = comidasHoy(), s = sumar(l), dia = S.dias[f], sig = proximo();
  const h0 = new Date().getHours(), saludo = h0 < 13 ? 'Buenos días' : h0 < 21 ? 'Buenas tardes' : 'Buenas noches';
  const nuevo = !S.activa && !Object.values(S.dias).some(x => x.estado === 'fui');
  let h = cabecera(fbonita(f), saludo);
  if (nuevo) h += bienvenida(sig);

  // Nutrición: en el anillo, lo que queda; al lado, lo comido y lo siguiente que toca
  const pasa = s.kcal > o.kcal, sc = siguienteComida(l, s, o);
  h += `<div class="card lima-card"><div class="row" style="margin-bottom:16px"><div class="sp"><div class="t3">Nutrición</div><div class="mut xs">${esc(o.plan.nombre)} · ${o.kcal} kcal</div></div><button class="enlace" data-ir="comida">Ver ${ic('der', 16)}</button></div>
    <div class="row" style="gap:18px;align-items:center">${anillo(s.kcal, o.kcal, 124, 11, 'var(--negro)', `<b data-cuenta>${pasa ? s.kcal - o.kcal : o.kcal - s.kcal}</b><span>${pasa ? 'de más' : 'quedan'}</span>`)}
      <div class="sp"><div class="kc-com">Has comido<br><b data-cuenta>${s.kcal}</b> kcal</div><div class="kc-sig">${ic(sc.ic, 14)}<span>${sc.txt}</span></div></div></div>
    <div class="macros-osc">${[['Proteína', s.p, o.prot, 'var(--azul)'], ['Carbohidratos', s.c, o.carb, 'var(--ambar)'], ['Grasa', s.g, o.grasa, 'var(--rosa)']].map(([n, v, m, col]) =>
      `<div class="mo"><div class="mo-n" style="color:${col}">${n}</div><div class="mo-v"><span data-cuenta>${Math.round(v)}</span><small>/${m} g</small></div><div class="mo-b"><i style="width:${Math.min(100, m ? v / m * 100 : 0)}%;background:${col}"></i></div></div>`).join('')}</div>
    <div class="momentos-ini">${MOMENTOS.map(([k, n]) => { const it = l.filter(c => momentoDe(c) === k), kc = it.reduce((a, c) => a + (+c.kcal || 0), 0);
      return `<button class="mi ${it.length ? 'hecho' : ''}" data-mom="${k}"><span class="mi-ic"${it.length ? ' data-pop' : ''}>${ic(it.length ? 'check' : 'mas', 14)}</span><span class="mi-n">${n}</span><span class="mi-k">${it.length ? `${kc} kcal` : 'Añadir'}</span></button>`; }).join('')}</div></div>`;

  // Entreno (con la app recién estrenada ya lo enseña la bienvenida)
  if (S.activa) {
    const a = S.activa, tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
    h += `<div class="sec"><span class="t2">Entreno</span></div><button class="card ini-curso" data-ir="hoy">${anillo(he, tot, 60, 6, 'var(--acc)', `<b>${he}</b>`)}
      <div class="sp"><div class="t3">${esc(nombreDia(a.rutina))}</div><div class="mut sm" id="iniDesc">${textoCurso()}</div></div><span class="enlace">Seguir ${ic('der', 16)}</span></button>`;
  } else if (dia && dia.estado === 'fui') {
    h += `<div class="sec"><span class="t2">Entreno</span></div><button class="card row" id="iniVer" style="width:100%"><span class="icono" style="background:var(--acc-tint);color:var(--acc)" data-pop>${ic('check', 18)}</span><div class="sp"><div class="t3">Hecho · ${esc(nombreDia(dia.rutina))}</div><div class="mut sm">${dia.series || 0} ${dia.series === 1 ? 'serie' : 'series'}${dia.min != null ? ` · ${Math.max(1, dia.min)} min` : ''} · Próximo: ${esc(sig.nombre.toLowerCase())}</div></div><span class="enlace">Ver ${ic('der', 16)}</span></button>`;
  } else if (!nuevo) {
    h += `<div class="sec"><span class="t2">${tocaHoy(dia) ? 'Entreno de hoy' : 'Próximo entreno'}</span></div>
      ${foco(sig, 'iniEmp', etiquetaHoy(dia))}`;
  }

  h += tarjetaActividad();

  // Semana: la racha en positivo (sin "0 semanas"); la llama, en ámbar y con un parpadeo cuando sube
  const mes = Object.keys(S.dias).filter(x => S.dias[x].estado === 'fui' && x.slice(0, 7) === f.slice(0, 7)).length, r = racha();
  const hechosSem = entrenosSemana(lunes(f)), objS = objetivoSemana();
  let rVista = 0; try { rVista = +localStorage.getItem('migym.racha') || 0; localStorage.setItem('migym.racha', String(r)); } catch (e) {}
  const rTxt = r ? `<span class="racha"><span class="${r > rVista ? 'llama-on' : ''}">${ic('llama', 14)}</span>${r} ${r === 1 ? 'semana seguida' : 'semanas seguidas'}</span>` : '<span class="racha cero">Empieza tu racha</span>';
  const tSem = hechosSem >= objS ? '¡Objetivo cumplido!' : hechosSem ? `Llevas ${hechosSem} de ${objS} entrenos` : `Objetivo: ${objS} entrenos`;
  h += `<div class="sec"><span class="t2">Esta semana</span>${rTxt}</div>
    <div class="card"><div class="row" style="margin-bottom:12px"><span class="t3 sp">${tSem}</span><b class="peso"><span data-cuenta>${hechosSem}</span><small>/${objS}</small></b></div><div class="prog" style="margin-bottom:14px"><i style="width:${Math.min(100, hechosSem / objS * 100)}%"></i></div>${tiraSemana()}<div class="mut xs" style="margin-top:12px;text-align:center">${mes} ${mes === 1 ? 'entreno' : 'entrenos'} este mes · ${Object.values(S.dias).filter(x => x.estado === 'fui').length} en total</div></div>`;

  // Cuerpo
  const u = ultimaPrueba(), p2 = (S.cuerpo || []).length > 1 ? S.cuerpo[S.cuerpo.length - 2] : null;
  const ps = pesosTodos(), pu = ps[ps.length - 1], hace = pu ? Math.floor((fdate(f) - fdate(pu.f)) / 864e5) : null;
  const dSem = cambioPesoSemana(), modo = (S.perfil || {}).modo;
  h += `<div class="sec"><span class="t2">Tu cuerpo</span><button class="enlace" data-ir="cuerpo">Ver todo ${ic('der', 16)}</button></div><div class="card">`;
  if (u) {
    const dato = (k, n, ud, menos) => u[k] == null ? '' : `<div><div class="mut xs">${n}</div><div class="row" style="gap:6px;margin-top:2px"><span class="peso" style="text-align:left">${kg(u[k])}<small>${ud}</small></span>${p2 && p2[k] != null ? (menos === null ? `<span class="delta" style="color:var(--sec);background:var(--s2)">${kg(Math.round((u[k] - p2[k]) * 10) / 10)}</span>` : delta(Math.round((u[k] - p2[k]) * 10) / 10, '', menos)) : ''}</div></div>`;
    // Peso: el último pesaje; el cambio, el de la media semanal (el mismo dato que en Cuerpo). Bajar es bueno si quieres perder grasa.
    const chip = !dSem ? '' : modo === 'recomposicion' ? `<span class="delta" style="color:var(--sec);background:var(--s2)">${dSem > 0 ? '+' : '−'}${kg(Math.abs(dSem))}</span>` : delta(dSem, '', modo !== 'volumen');
    const datoPeso = `<div><div class="mut xs">Peso</div><div class="row" style="gap:6px;margin-top:2px"><span class="peso" style="text-align:left">${kg(pesoActual())}<small>kg</small></span>${chip}</div></div>`;
    h += `<div class="grid-ej" style="gap:16px 12px">${datoPeso}${dato('grasa', 'Grasa corporal', '%', true)}${dato('musculo', 'Músculo', 'kg')}${dato('tmb', 'Metabolismo basal', 'kcal')}</div>`;
  }
  const subPeso = pu ? (hace === 0 ? 'Apuntado hoy' : `Último hace ${hace} ${hace === 1 ? 'día' : 'días'}`) + (dSem != null ? ` · ${textoPesoSemana(dSem)}` : '') : 'Apúntalo 2-3 veces por semana';
  h += `<div class="row" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--sep)"><div class="sp"><div class="t4">Peso${pu ? `: ${kg(pu.kg)} kg` : ''}</div><div class="mut xs">${subPeso}</div></div><button class="mini" id="iniPeso">${ic('mas', 14)}Peso</button></div>${filaRitmoInicio()}
    <div class="row" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--sep)"><span class="sp xs ${tocaPrueba() ? '' : 'mut'}" style="${tocaPrueba() ? 'color:var(--txt);font-weight:600' : ''}">${tocaPrueba() ? (u ? `Toca repetir la prueba (hace ${diasDesdePrueba()} días)` : 'Hazte la prueba de composición en el gym') : `Próxima prueba en ${perfil().cadaSemanas * 7 - diasDesdePrueba()} días`}</span>${tocaPrueba() ? `<button class="mini" id="iniPrueba">${ic('mas', 16)}Apuntar</button>` : ''}</div></div>`;

  h += tarjetaPendientes(); // los avisos van al final de Inicio
  $('#app').innerHTML = h;
  cablearPendientes();
  $$('[data-ir]').forEach(b => b.onclick = () => { tab = b.dataset.ir; render(); scrollTo(0, 0); });
  $$('[data-mom]').forEach(b => b.onclick = () => anadirComida(vInicio, b.dataset.mom));
  const e = $('#iniEmp'); if (e) e.onclick = () => { tab = 'hoy'; empezar(S.siguiente % S.rutina.length); };
  const hl = $('#iniHola'); if (hl) hl.onclick = () => { tab = 'hoy'; empezar(S.siguiente % S.rutina.length); };
  $$('[data-paso]').forEach(b => b.onclick = () => ({ ent: () => { tab = 'hoy'; empezar(S.siguiente % S.rutina.length); }, com: () => anadirComida(vInicio), peso: () => apuntarPeso(vInicio) })[b.dataset.paso]());
  const v = $('#iniVer'); if (v) v.onclick = () => abrirSesion(f, 'inicio');
  { const b = $('#iniPeso'); if (b) b.onclick = () => apuntarPeso(vInicio); }
  const p = $('#iniPrueba'); if (p) p.onclick = () => nuevaPrueba(vInicio);
  // Descanso en directo en la tarjeta del entreno en curso
  clearInterval(tIni);
  if (S.activa) tIni = setInterval(() => { const el = $('#iniDesc'); if (!el || !S.activa) { clearInterval(tIni); return; } el.innerHTML = textoCurso(); }, 1000);
}
