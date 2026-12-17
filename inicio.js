'use strict';
// ================= Inicio =================
// Resumen de todo: comida de hoy, entreno que toca, cuerpo, entrenador IA y constancia.

function vInicio() {
  const f = hoy(), o = objetivos(), s = sumar(comidasHoy()), dia = S.dias[f], sig = proximo();
  const h0 = new Date().getHours(), saludo = h0 < 13 ? 'Buenos días' : h0 < 21 ? 'Buenas tardes' : 'Buenas noches';
  let h = cabecera(fbonita(f), saludo);

  // Comida de hoy
  const quedan = Math.max(0, o.kcal - s.kcal);
  h += `<div class="hero" style="padding:18px"><div class="row" style="align-items:flex-start"><div class="sp"><div class="eyebrow">Comida de hoy · ${esc(o.plan.nombre)}</div>
      <div class="titulo" style="font-size:46px;margin-top:6px">${quedan}<span style="font-size:20px;color:var(--mut)"> kcal</span></div><div class="mut sm">te quedan de ${o.kcal}</div></div>
      <button class="mini l" id="iniFoto" style="height:44px">📷 Comida</button></div>
    <div style="margin-top:14px">${barrasMacros(s, o)}</div><div class="sm" style="margin-top:12px">${consejoComida(s, o)}</div></div>`;

  // Entreno
  if (S.activa) {
    const a = S.activa, tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
    h += `<button class="card row" id="iniEnt" style="width:100%;text-align:left;margin-top:12px;box-shadow:inset 0 0 0 1.5px var(--lima)"><span style="font-size:26px">🏋️</span><div class="sp"><div class="t3">Entreno en curso · Día ${esc(a.rutina)}</div><div class="mut sm">${he} de ${tot} series · toca para seguir</div>${barra(he, tot)}</div></button>`;
  } else if (dia && dia.estado === 'fui') {
    h += `<button class="card row" id="iniEnt" style="width:100%;text-align:left;margin-top:12px"><span style="font-size:26px">✅</span><div class="sp"><div class="t3">Entreno hecho · Día ${esc(dia.rutina || '')}</div><div class="mut sm">${dia.series || 0} series · ${kg(dia.volumen || 0)} kg movidos${dia.min ? ` · ${dia.min} min` : ''}. Próximo: día ${esc(sig.id)}.</div></div></button>`;
  } else {
    h += `<div class="card" style="margin-top:12px"><div class="row"><span style="font-size:26px">🏋️</span><div class="sp"><div class="mut xs">${dia && dia.estado === 'no' ? 'HOY DESCANSAS · PRÓXIMO' : 'HOY TOCA'}</div><div class="t3">Día ${esc(sig.id)} · ${esc(sig.nombre)}</div><div class="mut sm">${sig.ejercicios.length} ejercicios · ~${minutos(sig)} min</div></div></div>
      <button class="btn pri" id="iniEmp" style="margin-top:12px;height:50px">Empezar entreno</button></div>`;
  }

  // Semana
  h += `<div class="sec" style="margin-top:22px"><span class="t2">Esta semana</span><span class="mut sm">🔥 ${racha()} sem. seguidas</span></div>${tiraSemana()}`;

  // Cuerpo
  const u = ultimaPrueba(), p2 = (S.cuerpo || []).slice(-2)[0];
  const dato = (k, n, ud, menosEsMejor) => {
    if (!u || u[k] == null) return '';
    const d = p2 && p2 !== u && p2[k] != null ? Math.round((u[k] - p2[k]) * 10) / 10 : 0;
    return `<div class="stat"><span>${n}</span><b style="font-size:26px;margin-top:4px">${kg(u[k])}<small class="mut" style="font-size:12px;font-family:Inter"> ${ud}</small></b>${d ? `<div class="${(d < 0) === !!menosEsMejor ? 'sube' : 'baja'}">${d > 0 ? '+' : ''}${kg(d)}</div>` : ''}</div>`;
  };
  h += `<div class="sec"><span class="t2">Tu cuerpo</span><button class="mini" id="iniCuerpo">Ver todo</button></div>`;
  if (u) h += `<div class="grid-ej" style="grid-template-columns:repeat(2,1fr)">${dato('peso', 'Peso', 'kg')}${dato('grasa', 'Grasa', '%', true)}${dato('musculo', 'Músculo', 'kg')}${dato('tmb', 'Metabolismo basal', 'kcal')}</div>`;
  h += tocaPrueba() ? `<button class="card row" id="iniPrueba" style="width:100%;text-align:left;margin-top:10px;box-shadow:inset 0 0 0 1.5px var(--lima)"><span style="font-size:22px">📊</span><div class="sp"><div class="t3">${u ? 'Toca repetir la prueba de composición' : 'Hazte la prueba de composición'}</div><div class="mut sm">${u ? `La última fue hace ${diasDesdePrueba()} días` : 'Báscula de bioimpedancia del gym'}</div></div></button>`
    : `<div class="mut xs" style="margin-top:8px">Próxima prueba de composición en ${perfil().cadaSemanas * 7 - diasDesdePrueba()} días.</div>`;

  // Entrenador IA
  h += `<button class="card row" id="iniIA" style="width:100%;text-align:left;margin-top:22px"><span style="font-size:26px">🤖</span><div class="sp"><div class="t3">Pregunta a tu entrenador</div><div class="mut sm">${S.chat && S.chat.length ? esc(S.chat[S.chat.length - 1].txt.slice(0, 80)) + '…' : 'Revisa tus entrenos y tu comida y te propone cambios'}</div></div>${SVG.der.replace('<svg', '<svg width="18"')}</button>`;

  // Números
  const total = Object.values(S.dias).filter(x => x.estado === 'fui').length;
  const mes = Object.keys(S.dias).filter(x => S.dias[x].estado === 'fui' && x.slice(0, 7) === f.slice(0, 7)).length;
  h += `<div class="sec"><span class="t2">Constancia</span></div><div class="stats"><div class="stat"><b>${mes}</b><span>este mes</span></div><div class="stat"><b class="lima">${racha()}</b><span>semanas seguidas</span></div><div class="stat"><b>${total}</b><span>entrenos</span></div></div>`;

  $('#app').innerHTML = h;
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('iniFoto', () => anadirComida(vInicio));
  on('iniEnt', () => { tab = 'hoy'; render(); scrollTo(0, 0); });
  on('iniEmp', () => { tab = 'hoy'; empezar(S.siguiente % S.rutina.length); });
  on('iniCuerpo', () => { tab = 'cuerpo'; render(); scrollTo(0, 0); });
  on('iniPrueba', () => nuevaPrueba(vInicio));
  on('iniIA', () => abrirEntrenador());
}
