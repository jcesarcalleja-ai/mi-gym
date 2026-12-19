'use strict';
// ================= Inicio =================
// Lo esencial de un vistazo: nutrición de hoy, entreno, semana y cuerpo. La IA está en el botón flotante.

function vInicio() {
  const f = hoy(), o = objetivos(), l = comidasHoy(), s = sumar(l), dia = S.dias[f], sig = proximo();
  const h0 = new Date().getHours(), saludo = h0 < 13 ? 'Buenos días' : h0 < 21 ? 'Buenas tardes' : 'Buenas noches';
  let h = cabecera(fbonita(f), saludo).replace('</div></div>', '</div></div>', 1);

  // Nutrición
  h += `<div class="card lima-card"><div class="row" style="margin-bottom:16px"><div class="sp"><div class="t3">Nutrición</div><div class="mut xs">${esc(o.plan.nombre)} · ${o.kcal} kcal</div></div><button class="enlace" data-ir="comida">Ver ${ic('der', 16)}</button></div>
    <div class="row" style="gap:18px;align-items:center">${anillo(s.kcal, o.kcal, 112, 11, '#0b0b0c', `<b>${Math.max(0, o.kcal - s.kcal)}</b><span>kcal quedan</span>`)}
      <div class="sp"><div class="kc-n">${s.kcal}<small> / ${o.kcal}</small></div><div class="kc-t">kcal consumidas hoy</div></div></div>
    <div class="macros-osc">${[['Proteína', s.p, o.prot, '#5ac8fa'], ['Carbohidratos', s.c, o.carb, '#ffb340'], ['Grasa', s.g, o.grasa, '#ff6fa8']].map(([n, v, m, col]) =>
      `<div class="mo"><div class="mo-n" style="color:${col}">${n}</div><div class="mo-v">${Math.round(v)}<small>/${m} g</small></div><div class="mo-b"><i style="width:${Math.min(100, m ? v / m * 100 : 0)}%;background:${col}"></i></div></div>`).join('')}</div>
    <div class="momentos-ini">${MOMENTOS.map(([k, n]) => { const it = l.filter(c => momentoDe(c) === k), kc = it.reduce((a, c) => a + (+c.kcal || 0), 0);
      return `<button class="mi ${it.length ? 'hecho' : ''}" data-mom="${k}"><span class="mi-ic">${ic(it.length ? 'check' : 'mas', 14)}</span><span class="mi-n">${n}</span><span class="mi-k">${it.length ? `${kc} kcal` : 'Añadir'}</span></button>`; }).join('')}</div></div>`;

  // Entreno
  if (S.activa) {
    const a = S.activa, tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
    h += `<div class="sec"><span class="t2">Entreno</span></div><button class="card" data-ir="hoy" style="width:100%;border-color:rgba(198,255,61,.45)"><div class="row"><div class="sp"><div class="t3">En curso · ${esc(nombreDia(a.rutina))}</div><div class="mut sm">${he} de ${tot} series</div></div><span class="enlace">Seguir ${ic('der', 16)}</span></div><div class="prog" style="margin-top:12px"><i style="width:${tot ? he / tot * 100 : 0}%"></i></div></button>`;
  } else if (dia && dia.estado === 'fui') {
    h += `<div class="sec"><span class="t2">Entreno</span></div><button class="card row" id="iniVer" style="width:100%"><span class="icono" style="background:var(--acc-tint);color:var(--acc)">${ic('check', 18)}</span><div class="sp"><div class="t3">Hecho · ${esc(nombreDia(dia.rutina))}</div><div class="mut sm">${dia.series || 0} ${dia.series === 1 ? 'serie' : 'series'}${dia.min ? ` · ${dia.min} min` : ''} · Próximo: ${esc(sig.nombre.toLowerCase())}</div></div><span class="enlace">Ver ${ic('der', 16)}</span></button>`;
  } else {
    h += `<div class="sec"><span class="t2">${tocaHoy(dia) ? 'Entreno de hoy' : 'Próximo entreno'}</span></div>
      ${foco(sig, 'iniEmp', etiquetaHoy(dia))}`;
  }

  h += tarjetaActividad();

  // Semana
  const mes = Object.keys(S.dias).filter(x => S.dias[x].estado === 'fui' && x.slice(0, 7) === f.slice(0, 7)).length, r = racha();
  const hechosSem = entrenosSemana(lunes(f)), objS = objetivoSemana();
  h += `<div class="sec"><span class="t2">Esta semana</span><span class="mut row" style="gap:4px;color:${r ? 'var(--carb)' : 'var(--ter)'}">${ic('llama', 14)}${r} ${r === 1 ? 'semana' : 'semanas'} cumpliendo</span></div>
    <div class="card"><div class="row" style="margin-bottom:12px"><span class="t3 sp">${hechosSem >= objS ? '¡Objetivo cumplido!' : `Llevas ${hechosSem} de ${objS} entrenos`}</span><b class="peso" style="font-size:18px">${hechosSem}<small>/${objS}</small></b></div><div class="prog" style="margin-bottom:14px"><i style="width:${Math.min(100, hechosSem / objS * 100)}%"></i></div>${tiraSemana()}<div class="mut xs" style="margin-top:12px;text-align:center">${mes} ${mes === 1 ? 'entreno' : 'entrenos'} este mes · ${Object.values(S.dias).filter(x => x.estado === 'fui').length} en total</div></div>`;

  // Cuerpo
  const u = ultimaPrueba(), p2 = (S.cuerpo || []).length > 1 ? S.cuerpo[S.cuerpo.length - 2] : null;
  const ps = pesosTodos(), pu = ps[ps.length - 1], hace = pu ? Math.floor((fdate(f) - fdate(pu.f)) / 864e5) : null;
  h += `<div class="sec"><span class="t2">Tu cuerpo</span><button class="enlace" data-ir="cuerpo">Ver todo ${ic('der', 16)}</button></div><div class="card">`;
  if (u) {
    const dato = (k, n, ud, menos) => u[k] == null ? '' : `<div><div class="mut xs">${n}</div><div class="row" style="gap:6px;margin-top:2px"><span class="peso" style="text-align:left;font-size:22px">${kg(u[k])}<small>${ud}</small></span>${p2 && p2[k] != null ? (menos === null ? `<span class="delta" style="color:var(--sec);background:var(--s2)">${kg(Math.round((u[k] - p2[k]) * 10) / 10)}</span>` : delta(Math.round((u[k] - p2[k]) * 10) / 10, '', menos)) : ''}</div></div>`;
    const ps0 = ps[ps.length - 2]; // peso: el último pesaje (más reciente que la prueba); la diferencia, con el pesaje anterior
    const datoPeso = `<div><div class="mut xs">Peso</div><div class="row" style="gap:6px;margin-top:2px"><span class="peso" style="text-align:left;font-size:22px">${kg(pesoActual())}<small>kg</small></span>${ps0 ? `<span class="delta" style="color:var(--sec);background:var(--s2)">${kg(Math.round((pesoActual() - ps0.kg) * 10) / 10)}</span>` : ''}</div></div>`;
    h += `<div class="grid-ej" style="gap:16px 12px">${datoPeso}${dato('grasa', 'Grasa corporal', '%', true)}${dato('musculo', 'Músculo', 'kg')}${dato('tmb', 'Metabolismo basal', 'kcal')}</div>`;
  }
  h += `<div class="row" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--sep)"><div class="sp"><div class="t3" style="font-size:14px">Peso${pu ? `: ${kg(pu.kg)} kg` : ''}</div><div class="mut xs">${pu ? (hace === 0 ? 'Apuntado hoy' : `Último hace ${hace} ${hace === 1 ? 'día' : 'días'}`) : 'Apúntalo 2-3 veces por semana'}</div></div><button class="mini ${hace === null || hace >= 3 ? 'l' : ''}" id="iniPeso">${ic('mas', 14)}Peso</button></div>${filaRitmoInicio()}
    <div class="row" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--sep)"><span class="sp xs ${tocaPrueba() ? '' : 'mut'}" style="${tocaPrueba() ? 'color:var(--acc);font-weight:600' : ''}">${tocaPrueba() ? (u ? `Toca repetir la prueba (hace ${diasDesdePrueba()} días)` : 'Hazte la prueba de composición en el gym') : `Próxima prueba en ${perfil().cadaSemanas * 7 - diasDesdePrueba()} días`}</span>${tocaPrueba() ? `<button class="mini l" id="iniPrueba">${ic('mas', 16)}Apuntar</button>` : ''}</div></div>`;

  h += tarjetaPendientes(); // los avisos van al final de Inicio
  $('#app').innerHTML = h;
  cablearPendientes();
  $$('[data-ir]').forEach(b => b.onclick = () => { tab = b.dataset.ir; render(); scrollTo(0, 0); });
  $$('[data-mom]').forEach(b => b.onclick = () => anadirComida(vInicio, b.dataset.mom));
  const e = $('#iniEmp'); if (e) e.onclick = () => { tab = 'hoy'; empezar(S.siguiente % S.rutina.length); };
  const v = $('#iniVer'); if (v) v.onclick = () => abrirSesion(f, 'inicio');
  { const b = $('#iniPeso'); if (b) b.onclick = () => apuntarPeso(vInicio); }
  const p = $('#iniPrueba'); if (p) p.onclick = () => nuevaPrueba(vInicio);
}
