'use strict';
// ================= Inicio =================
// Lo esencial de un vistazo: nutrición de hoy, entreno, semana y cuerpo. La IA está en el botón flotante.

function vInicio() {
  const f = hoy(), o = objetivos(), l = comidasHoy(), s = sumar(l), dia = S.dias[f], sig = proximo();
  const h0 = new Date().getHours(), saludo = h0 < 13 ? 'Buenos días' : h0 < 21 ? 'Buenas tardes' : 'Buenas noches';
  let h = cabecera(fbonita(f), saludo).replace('</div></div>', '</div></div>', 1);

  // Nutrición
  h += `<div class="card"><div class="row" style="margin-bottom:16px"><div class="sp"><div class="t3">Nutrición</div><div class="mut xs">${esc(o.plan.nombre)} · ${o.kcal} kcal</div></div><button class="enlace" data-ir="comida">Ver ${ic('der', 16)}</button></div>
    ${resumenMacros(s, o, 116)}
    <div class="row" style="gap:6px;margin-top:16px">${MOMENTOS.map(([k, n, icono]) => { const hay = l.some(c => momentoDe(c) === k);
      return `<button class="sp" data-mom="${k}" style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 0;border-radius:var(--r-m);background:${hay ? 'var(--acc-tint)' : 'var(--s2)'};color:${hay ? 'var(--acc)' : 'var(--sec)'}">${ic(hay ? 'check' : icono, 18)}<span class="xs" style="font-weight:600">${n}</span></button>`; }).join('')}</div></div>`;

  // Entreno
  if (S.activa) {
    const a = S.activa, tot = a.items.reduce((x, it) => x + it.sets.length, 0), he = a.items.reduce((x, it) => x + it.sets.filter(z => z.hecho).length, 0);
    h += `<div class="sec"><span class="t2">Entreno</span></div><button class="card" data-ir="hoy" style="width:100%;border-color:rgba(198,255,61,.45)"><div class="row"><div class="sp"><div class="t3">En curso · ${esc(nombreDia(a.rutina))}</div><div class="mut sm">${he} de ${tot} series</div></div><span class="enlace">Seguir ${ic('der', 16)}</span></div><div class="prog" style="margin-top:12px"><i style="width:${tot ? he / tot * 100 : 0}%"></i></div></button>`;
  } else if (dia && dia.estado === 'fui') {
    h += `<div class="sec"><span class="t2">Entreno</span></div><button class="card row" id="iniVer" style="width:100%"><span class="icono" style="background:var(--acc-tint);color:var(--acc)">${ic('check', 18)}</span><div class="sp"><div class="t3">Hecho · ${esc(nombreDia(dia.rutina))}</div><div class="mut sm">${dia.series || 0} series${dia.min ? ` · ${dia.min} min` : ''} · Próximo: ${esc(sig.nombre.toLowerCase())}</div></div><span class="enlace">Ver ${ic('der', 16)}</span></button>`;
  } else {
    h += `<div class="sec"><span class="t2">${dia && dia.estado === 'no' ? 'Próximo entreno' : 'Entreno de hoy'}</span></div>
      <div class="hero"><div class="fotos">${sig.ejercicios.slice(0, 3).map(x => `<div>${ej(x.ej).img ? `<img src="fotos/${ej(x.ej).img}" alt="">` : ''}</div>`).join('')}</div>
      <div class="info"><div class="eyebrow">${sig.ejercicios.length} ejercicios · ~${minutos(sig)} min</div><div class="t2" style="margin:2px 0 14px">${esc(sig.nombre)}</div>
      <button class="btn pri" id="iniEmp">${ic('play', 18)}Empezar entreno</button></div></div>`;
  }

  // Semana
  const mes = Object.keys(S.dias).filter(x => S.dias[x].estado === 'fui' && x.slice(0, 7) === f.slice(0, 7)).length, r = racha();
  h += `<div class="sec"><span class="t2">Esta semana</span><span class="mut row" style="gap:4px;color:${r ? 'var(--carb)' : 'var(--ter)'}">${ic('llama', 14)}${r} ${r === 1 ? 'semana' : 'semanas'}</span></div>
    <div class="card">${tiraSemana()}<div class="mut xs" style="margin-top:12px;text-align:center">${mes} ${mes === 1 ? 'entreno' : 'entrenos'} este mes · ${Object.values(S.dias).filter(x => x.estado === 'fui').length} en total</div></div>`;

  // Cuerpo
  const u = ultimaPrueba(), p2 = (S.cuerpo || []).length > 1 ? S.cuerpo[S.cuerpo.length - 2] : null;
  h += `<div class="sec"><span class="t2">Tu cuerpo</span><button class="enlace" data-ir="cuerpo">Ver todo ${ic('der', 16)}</button></div><div class="card">`;
  if (u) {
    const dato = (k, n, ud, menos) => u[k] == null ? '' : `<div><div class="mut xs">${n}</div><div class="row" style="gap:6px;margin-top:2px"><span class="peso" style="text-align:left;font-size:22px">${kg(u[k])}<small>${ud}</small></span>${p2 && p2[k] != null ? (menos === null ? `<span class="delta" style="color:var(--sec);background:var(--s2)">${kg(Math.round((u[k] - p2[k]) * 10) / 10)}</span>` : delta(Math.round((u[k] - p2[k]) * 10) / 10, '', menos)) : ''}</div></div>`;
    h += `<div class="grid-ej" style="gap:16px 12px">${dato('peso', 'Peso', 'kg', null)}${dato('grasa', 'Grasa corporal', '%', true)}${dato('musculo', 'Músculo', 'kg')}${dato('tmb', 'Metabolismo basal', 'kcal')}</div>`;
  }
  h += `<div class="row" style="margin-top:${u ? 16 : 0}px;padding-top:${u ? 14 : 0}px;border-top:${u ? '1px solid var(--sep)' : '0'}"><span class="sp xs ${tocaPrueba() ? '' : 'mut'}" style="${tocaPrueba() ? 'color:var(--acc);font-weight:600' : ''}">${tocaPrueba() ? (u ? `Toca repetir la prueba (hace ${diasDesdePrueba()} días)` : 'Hazte la prueba de composición en el gym') : `Próxima prueba en ${perfil().cadaSemanas * 7 - diasDesdePrueba()} días`}</span>${tocaPrueba() ? `<button class="mini l" id="iniPrueba">${ic('mas', 16)}Apuntar</button>` : ''}</div></div>`;

  $('#app').innerHTML = h;
  { const hd = $('#app .head'); const g = document.createElement('button'); g.className = 'icono'; g.setAttribute('aria-label', 'Ajustes'); g.innerHTML = ic('ajustes', 18); g.onclick = () => { tab = 'ajustes'; render(); scrollTo(0, 0); }; hd.appendChild(g); }
  $$('[data-ir]').forEach(b => b.onclick = () => { tab = b.dataset.ir; render(); scrollTo(0, 0); });
  $$('[data-mom]').forEach(b => b.onclick = () => anadirComida(vInicio, b.dataset.mom));
  const e = $('#iniEmp'); if (e) e.onclick = () => { tab = 'hoy'; empezar(S.siguiente % S.rutina.length); };
  const v = $('#iniVer'); if (v) v.onclick = () => abrirSesion(f, 'inicio');
  const p = $('#iniPrueba'); if (p) p.onclick = () => nuevaPrueba(vInicio);
}
