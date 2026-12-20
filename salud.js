'use strict';
// ================= Salud del iPhone =================
// Safari no puede leer la app Salud. Un atajo del iPhone (automatización diaria) manda pasos, kcal activas y km
// (o solo los pasos: el resto se calcula, ver completarSalud) al mismo Apps Script de la copia en Drive, que los guarda por día en "Mi Gym - salud.json".
// La app los lee al abrirse y los guarda en S.salud = {fecha: {pasos, kcal, km}}.

const META_PASOS = () => (S.perfil || {}).metaPasos || 10000;
const ultimaSalud = () => { try { return +localStorage.getItem('migym.salud.ultima') || 0; } catch (e) { return 0; } };
let leyendoSalud = false;

async function leerSalud(avisar) {
  const c = confCopia(); if (!c || leyendoSalud) return false;
  leyendoSalud = true;
  try {
    const r = await fetch(`${c.u}?clave=${encodeURIComponent(c.k)}&salud=1&t=${Date.now()}`, { cache: 'no-store' });
    const d = await r.json();
    if (!d || !d.dias) { if (avisar) toast('Falta actualizar la conexión con tu Drive'); return false; }
    S.salud = S.salud || {};
    let cambia = false;
    Object.entries(d.dias).forEach(([f, x]) => {
      const n = { pasos: Math.round(+x.pasos || 0), kcal: Math.round(+x.kcal || 0), km: Math.round((+x.km || 0) * 10) / 10, t: x.t || '' };
      if (JSON.stringify(S.salud[f]) !== JSON.stringify(n)) { S.salud[f] = n; cambia = true; }
    });
    try { localStorage.setItem('migym.salud.ultima', String(Date.now())); } catch (e) {}
    if (cambia) { guardar(); if (tab === 'inicio' || tab === 'ajustes') render(); }
    if (avisar) toast(Object.keys(d.dias).length ? 'Salud actualizada' : 'Aún no ha llegado nada del iPhone');
    return true;
  } catch (e) { if (avisar) toast('No se pudo leer: ' + e.message); return false; }
  finally { leyendoSalud = false; }
}
// Al abrir la app y al volver a ella (como mucho cada 10 min; enseguida si se acaba de lanzar el atajo)
setTimeout(() => leerSalud(false), 2500);
let pidioPasos = false;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !(pidioPasos || Date.now() - ultimaSalud() > 10 * 60e3)) return;
  const ya = pidioPasos; pidioPasos = false; leerSalud(false);
  if (ya) setTimeout(() => leerSalud(false), 4000); // por si el atajo aún estaba mandando
});
// El iPhone bloquea los datos de Salud con la pantalla bloqueada: el atajo nocturno puede fallar. Desde la app se lanza
// el atajo a mano (se llama así en las instrucciones) y al volver se leen los pasos.
const ATAJO_PASOS = 'Pasos Mi Gym';
function mandarPasosAhora() { pidioPasos = true; location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(ATAJO_PASOS); }
// Cualquier elemento con data-actividad abre el detalle de ese día (o de hoy si va vacío)
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-actividad]'); if (b) { e.stopPropagation(); hojaActividad(b.dataset.actividad || hoy()); } });

const saludDias = () => Object.keys(S.salud || {}).sort();
// El atajo sencillo solo manda los pasos: los km y las kcal se calculan (zancada ≈ 0,415 × altura; andar gasta ≈ 0,5 kcal por kg y km).
function completarSalud(x) {
  if (!x || !x.pasos || (x.km && x.kcal)) return x;
  const km = x.km || Math.round(x.pasos * (perfil().altura || 175) * 0.415 / 10000) / 10;
  return { ...x, km, kcal: x.kcal || Math.round(km * (pesoActual() || 75) * 0.5), est: true };
}
function saludHoy() {
  const f = hoy(), l = saludDias();
  if ((S.salud || {})[f]) return { f, ...completarSalud(S.salud[f]) };
  const u = l[l.length - 1]; return u ? { f: u, ...completarSalud(S.salud[u]), viejo: true } : null;
}
const miles = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Widget de Inicio: media de pasos de la semana y barras L-D; sin datos, invita a conectar Salud
function tarjetaActividad() {
  const x = saludHoy(), meta = META_PASOS(), f0 = hoy(), l0 = fdate(lunes(f0));
  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(l0); d.setDate(l0.getDate() + i); const f = fstr(d); return { f, i, p: x ? ((S.salud || {})[f] || {}).pasos || 0 : 0, fut: f > f0 }; });
  const max = Math.max(meta, ...dias.map(d => d.p)), H = 40, bar = d => `<div class="ps-d${d.f === f0 ? ' hoy' : ''}${d.p >= meta ? ' ok' : ''}${d.fut || !d.p ? ' fut' : ''}"><i style="height:${d.fut || !d.p ? 4 : Math.max(4, Math.round(d.p / max * H))}px"></i><span>${'LMXJVSD'[d.i]}</span></div>`;
  if (!x) return `<button class="card ini-w peq ini-pasos sin" id="iniSalud"><div class="ini-et lila">${ic('pasos', 16)}Pasos</div><div class="ini-sub">Conecta Salud del iPhone y verás aquí tus pasos.</div>
    <span class="ini-conectar">Conectar ${ic('der', 14)}</span><div class="pasos-sem">${dias.map(bar).join('')}</div></button>`;
  const con = dias.filter(d => !d.fut && d.p), media = con.length ? Math.round(con.reduce((a, d) => a + d.p, 0) / con.length) : 0;
  // Tocar el widget abre el detalle por días (hojaActividad); si hoy aún no han llegado, se pueden mandar ya
  const pie = `<span>Hoy</span><b>${kg(x.km)} km · ${x.est ? '~' : ''}${x.kcal} kcal</b>`;
  return `<section class="card ini-w peq ini-pasos" data-actividad="${x.f}" role="button" aria-label="Ver la actividad por días"><div class="ini-et lila">${ic('pasos', 16)}Pasos</div>
    <div class="ini-big ini-big-s">${media ? `<span data-cuenta>${miles(media)}</span>` : '–'}</div><div class="ini-sub">Media diaria · semana</div>
    <div class="pasos-sem" style="--meta:${Math.round(meta / max * H)}px">${dias.map(bar).join('')}</div>${x.viejo ? `<button class="ini-mandar" id="iniMandar" aria-label="Mandar mis pasos ahora">${ic('reinicio', 14)}Mandar mis pasos</button>` : `<div class="ini-pie">${pie}</div>`}</section>`;
}

// Detalle de un día de actividad: ‹ › para ir a otros días, la semana tocable y, hoy, mandar los pasos ahora
function hojaActividad(f0 = hoy()) {
  let f = f0;
  const pinta = sh => {
    const meta = META_PASOS(), raw = (S.salud || {})[f], x = completarSalud(raw), primero = saludDias()[0] || hoy();
    const atras = f > primero, alante = f < hoy(), l0 = fdate(lunes(f)), dias = [];
    for (let i = 0; i < 7; i++) { const d = new Date(l0); d.setDate(l0.getDate() + i); const k = fstr(d); dias.push({ k, i, p: ((S.salud || {})[k] || {}).pasos || 0, fut: k > hoy() }); }
    const max = Math.max(meta, ...dias.map(d => d.p)), esHoy = f === hoy();
    const ayer = fstr(new Date(fdate(hoy()).getTime() - 864e5));
    const titulo = esHoy ? 'Hoy' : f === ayer ? 'Ayer' : fbonita(f);
    $('#actH', sh).innerHTML = `<div class="row act-nav"><button class="icono" data-ad="-1" aria-label="Día anterior" ${atras ? '' : 'disabled'}><span style="transform:scaleX(-1);display:grid">${ic('der', 18)}</span></button>
        <div class="sp" style="text-align:center"><div class="eyebrow">Actividad</div><div class="t2">${titulo}</div></div>
        <button class="icono" data-ad="1" aria-label="Día siguiente" ${alante ? '' : 'disabled'}>${ic('der', 18)}</button></div>
      ${x && x.pasos ? `<div class="row" style="gap:18px;margin-top:18px">${anillo(x.pasos, meta, 112, 11, 'var(--lila)', `<b>${Math.min(999, Math.round(x.pasos / meta * 100))}%</b><span>de ${miles(meta / 1000)}k</span>`)}
        <div class="sp"><div class="n-xl">${miles(x.pasos)}</div><div class="mut xs">pasos${x.t && esHoy ? ` · hasta las ${x.t}` : ''}</div>
          <div class="row" style="gap:18px;margin-top:10px"><div><div class="t3">${x.kcal}<small class="mut xs"> kcal</small></div><div class="mut xs">${x.est ? 'aprox.' : 'activas'}</div></div><div><div class="t3">${String(x.km).replace('.', ',')}<small class="mut xs"> km</small></div><div class="mut xs">andados</div></div></div></div></div>`
      : `<div class="vacio" style="padding:28px 12px 8px"><div class="t3">Sin pasos de este día</div><div class="mut sm">${esHoy ? 'Toca «Mandar mis pasos ahora» y vuelve a la app.' : 'Ese día el iPhone no llegó a mandarlos.'}</div></div>`}
      <div class="pasos-sem">${dias.map(d => `<button class="ps-d${d.k === f ? ' hoy' : ''}${d.p >= meta ? ' ok' : ''}${d.fut ? ' fut' : ''}" ${d.fut ? 'disabled' : `data-adf="${d.k}"`} aria-label="${fbonita(d.k)}: ${miles(d.p)} pasos"><i style="height:${d.fut ? 4 : Math.max(4, Math.round(d.p / max * 44))}px"></i><span>${'LMXJVSD'[d.i]}</span></button>`).join('')}</div>
      ${esHoy ? `<button class="btn pri" id="actYa" style="margin-top:18px">${ic('reinicio', 18)}Mandar mis pasos ahora</button>
        <div class="mut xs" style="margin-top:8px;text-align:center">Abre el atajo «${ATAJO_PASOS}» del iPhone; después vuelve aquí.</div>` : ''}`;
    $$('[data-ad]', sh).forEach(b => b.onclick = () => { const d = fdate(f); d.setDate(d.getDate() + +b.dataset.ad); f = fstr(d); pinta(sh); });
    $$('[data-adf]', sh).forEach(b => b.onclick = () => { f = b.dataset.adf; pinta(sh); });
    const ya = $('#actYa', sh); if (ya) ya.onclick = mandarPasosAhora;
  };
  hoja('<div id="actH"></div>', null, pinta);
}

// Para el entrenador IA
function contextoSalud() {
  const l = saludDias().slice(-10);
  return l.length ? 'ACTIVIDAD DIARIA (app Salud del iPhone; el día de hoy puede estar a medias): ' + l.map(f => { const x = completarSalud(S.salud[f]); return `${f} ${x.pasos} pasos, ${x.kcal} kcal activas${x.est ? ' (estimadas)' : ''}, ${x.km} km`; }).join('; ') : 'ACTIVIDAD DIARIA: aún sin datos de la app Salud.';
}

// ---------- Ajustes ----------
function seccionSalud() {
  const c = confCopia(), x = saludHoy();
  let h = `<div class="sec"><span class="t2">Salud del iPhone</span></div><div class="card">`;
  if (!c) return h + `<div class="mut sm">Primero activa la copia en Drive: los pasos llegan por esa misma conexión.</div><button class="btn" id="slIrCopia" style="margin-top:12px">${ic('nube', 18)}Activar la copia en Drive</button></div>`;
  h += x ? `<div class="row"><span style="color:var(--ok)">${ic('checkC', 20)}</span><div class="sp"><div class="t3">Conectada</div><div class="mut xs">Último dato: ${x.viejo ? fcorta(x.f) : 'hoy'}${x.t ? ` a las ${x.t}` : ''} · ${miles(x.pasos)} pasos</div></div></div>`
    : `<div class="t3">Sin datos todavía</div><div class="mut xs" style="margin-top:4px">Crea el atajo en tu iPhone (2 minutos) y los pasos aparecerán en Inicio.</div>`;
  h += `<div class="row" style="margin-top:12px;gap:8px"><button class="btn sp" id="slComo">${x ? 'Instrucciones' : 'Cómo conectarlo'}</button><button class="btn sp" id="slAhora" style="margin:0">Actualizar</button></div>
    <div class="row" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--sep)"><div class="sp"><div class="t4">Meta de pasos</div><div class="mut xs">Para el anillo de Inicio</div></div>
      <div class="tabs meta-p" style="margin:0">${[8000, 10000, 12000].map(m => `<button class="${META_PASOS() === m ? 'on' : ''}" data-meta="${m}">${m / 1000}k</button>`).join('')}</div></div></div>`;
  return h;
}
function cablearSalud() {
  const a = $('#slAhora'); if (a) a.onclick = () => leerSalud(true);
  const b = $('#slComo'); if (b) b.onclick = comoConectarSalud;
  const ir = $('#slIrCopia'); if (ir) ir.onclick = () => hojaAjuste('copia');
  $$('[data-meta]').forEach(m => m.onclick = () => { S.perfil = Object.assign(S.perfil || {}, { metaPasos: +m.dataset.meta }); guardar(); render(); });
}
function urlAtajo() {
  const c = confCopia(); return c ? `${c.u}?clave=${encodeURIComponent(c.k)}&tipo=salud` : '';
}
function comoConectarSalud() {
  const paso = (n, t) => `<div class="row" style="align-items:flex-start;gap:12px;margin-top:14px"><span class="num-c">${n}</span><div class="sp sm" style="line-height:1.45">${t}</div></div>`;
  const ac = t => `<b style="color:var(--acc)">${t}</b>`;
  hoja(`<div class="eyebrow">Salud del iPhone</div><div class="t2" style="margin:4px 0 6px">Conectar los pasos</div>
    <div class="mut sm">Se hace una sola vez, en la app ${ac('Atajos')} del iPhone (icono morado; si no la tienes, es gratis en la App Store: «Shortcuts»). Son 3 minutos.</div>
    ${paso(1, `Abre ${ac('Atajos')} y toca ${ac('+')} arriba. Sale un atajo vacío: está bien así.`)}
    ${paso(2, `En ${ac('Buscar acciones')} escribe <b>salud</b> y toca ${ac('Buscar muestras médicas')}. En la tarjeta toca ${ac('Añadir filtro')}, luego ${ac('Permitir acceso')} y activa ${ac('Pasos')}.`)}
    ${paso(3, `En esa tarjeta, en ${ac('Fecha de inicio')}, toca lo azul y elige ${ac('es hoy')}.`)}
    ${paso(4, `En ${ac('Buscar acciones')} escribe <b>estadísticas</b> y toca ${ac('Calcular estadísticas')}. Toca la palabra ${ac('Media')} y elige ${ac('Suma')}.`)}
    ${paso(5, `Copia la dirección con este botón:`)}
    <button class="btn pri" id="slCopiar" style="margin-top:12px">${ic('lista', 18)}Copiar dirección</button>
    ${paso(6, `En Atajos, busca <b>URL</b> y toca ${ac('Obtener contenido de URL')}. Toca la palabra gris ${ac('URL')}, pega la dirección y, sin escribir nada más, toca ${ac('Suma')} en la barra de encima del teclado.`)}
    ${paso(7, `Pulsa ${ac('▶︎')} abajo y elige ${ac('Permitir siempre')}. Vuelve aquí y toca ${ac('Actualizar')}: tienen que salir tus pasos.`)}
    ${paso(8, `Ponle nombre: toca el nombre del atajo arriba → ${ac('Renombrar')} → escribe ${ac(ATAJO_PASOS)}. Así el botón «Mandar mis pasos ahora» de Actividad lo encuentra.`)}
    ${paso(9, `Para que vaya solo: pestaña ${ac('Automatización')} → ${ac('+')} → ${ac('App')} → elige la app que más abres (WhatsApp, Instagram…) → ${ac('Se abre')} → ${ac('Ejecutar inmediatamente')} → ${ac('Siguiente')} → elige tu atajo. Con el iPhone bloqueado Salud no deja leer los pasos, por eso es mejor al abrir una app que a una hora fija.`)}
    <div class="mut xs" style="margin-top:16px">La dirección lleva tu clave privada: no la compartas.</div>`, null, () => {
    $('#slCopiar').onclick = async () => { try { await navigator.clipboard.writeText(urlAtajo() + '&pasos='); toast('Dirección copiada'); } catch (e) { dialogo({ titulo: 'Copia esta dirección', texto: 'Mantén pulsado el texto y elige Copiar.', campo: urlAtajo() + '&pasos=', si: 'Listo', no: null }); } };
  });
}

// ---------- Correcciones puntuales de comidas ya guardadas (se aplican una sola vez) ----------
// 2026-12-19: escalopes del 17 recalculados (≈250 g empanados fritos + vasito de arroz cocido).
const CORRECCIONES_COMIDA = [
  { id: 'esc1712', f: '2026-12-17', n: /escalopes de pollo empanados/i, kcal: 648, nuevo: { kcal: 760, p: 49, carb: 72, grasa: 31 } },
];
setTimeout(() => {
  try {
    S.correcciones = S.correcciones || [];
    let cambia = false;
    CORRECCIONES_COMIDA.forEach(c => {
      if (S.correcciones.includes(c.id)) return;
      const x = ((S.comidas || {})[c.f] || []).find(m => c.n.test(m.n || '') && +m.kcal === c.kcal);
      if (x) { Object.assign(x, c.nuevo); cambia = true; }
      S.correcciones.push(c.id); cambia = true;
    });
    if (cambia) { guardar(); if (tab === 'inicio' || tab === 'comida') render(); }
  } catch (e) {}
}, 1500);
