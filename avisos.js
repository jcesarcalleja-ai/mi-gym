'use strict';
// ================= Aviso al acabar el descanso (con el móvil bloqueado) =================
// Con la pantalla bloqueada la app no corre: el aviso lo manda el Apps Script de la copia en Drive por Web Push
// (iPhone con iOS 16.4+ y la app añadida a la pantalla de inicio). Al empezar cada descanso se le dice cuándo acaba
// (?tipo=descanso&fin=…); él espera y manda un push sin contenido. El texto ("Toca: …") lo deja la app antes en una
// caché que lee sw.js. −15/+15 lo reprograman (el nuevo sustituye al anterior); "Ya", terminar el entreno o tener la
// app a la vista al acabar lo cancelan (?tipo=descanso_no). Sin sonido: la notificación va en silencio.
const VAPID_PUB = 'BBI5aFfj6mKdtAwpLrfxErDlMXNuvPwsbLJsjkRRuXWFqHi12BDu8oV4OqqrgwSCJSBlufnJ_Ua-KmQtgRXaYS4';
const CACHE_AVISO = 'migym-aviso', URL_AVISO = 'aviso-descanso'; // sw.js lee lo mismo
const lsAv = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
// Solo si hay copia en Drive (es el servidor) y el navegador admite push (en iPhone, solo la app de la pantalla de inicio)
const pushPosible = () => !!(confCopia() && window.PushManager && window.Notification && navigator.serviceWorker);
const avisosListos = () => pushPosible() && Notification.permission === 'granted' && !!lsAv('migym.avisos');
const urlAviso = (tipo, extra = '') => { const c = confCopia(); return `${c.u}?clave=${encodeURIComponent(c.k)}&tipo=${tipo}${extra}`; };
// El service worker puede tardar en estar listo (o no estarlo nunca, p. ej. en pruebas): como mucho 8 s
const regAvisos = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sin service worker')), 8000))]);
const claveBytes = b => { const s = atob(b.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };

// Suscribe este móvil y se lo dice al servidor (solo si cambió). Devuelve true si el servidor la guardó.
async function suscribirAvisos(forzar) {
  try {
    const reg = await regAvisos();
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(VAPID_PUB) });
    if (!forzar && lsAv('migym.avisos') === sub.endpoint) return true;
    const r = await fetch(urlAviso('push_sub', '&sub=' + encodeURIComponent(JSON.stringify({ endpoint: sub.endpoint }))), { cache: 'no-store' });
    const d = await r.json();
    if (!d || d.ok !== true) throw new Error('servidor sin actualizar');
    lsAv('migym.avisos', sub.endpoint);
    return true;
  } catch (e) { return false; }
}
// Necesita un toque del usuario (Notification.requestPermission)
async function activarAvisos() {
  lsAv('migym.avisos.oferta', '1');
  const p = await Notification.requestPermission();
  if (p !== 'granted') { toast(p === 'denied' ? 'Avisos bloqueados: actívalos en los ajustes del iPhone' : 'Sin avisos por ahora'); return false; }
  lsAv('migym.avisos.quiere', '1'); // si ahora falla el servidor, se reintenta solo al abrir la app
  const ok = await suscribirAvisos(true);
  toast(ok ? 'Te avisaré al acabar cada descanso' : 'No se pudieron activar: falta actualizar la conexión con tu Drive');
  if (ok && tEnd > Date.now() + 3000) avisoDescanso(tEnd); // el descanso que ya iba en marcha también avisa
  return ok;
}
async function desactivarAvisos() {
  avisoDescanso(0); lsAv('migym.avisos', null); lsAv('migym.avisos.quiere', null);
  try { const s = await (await regAvisos()).pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) {}
  toast('Avisos desactivados');
}

// Programa (fin en ms) o cancela (0) el aviso en el servidor. Lo llama guardarFinDescanso/pararTimer.
let avisoProg = 0, tAvisoNo = null;
function pedirAviso(tipo, extra) {
  // keepalive: la petición sale aunque la pantalla se bloquee justo después de marcar la serie
  try { fetch(urlAviso(tipo, extra), { mode: 'no-cors', keepalive: true, cache: 'no-store' }).catch(() => {}); } catch (e) {}
}
function avisoDescanso(fin) {
  if (fin === avisoProg || !avisosListos()) return;
  clearTimeout(tAvisoNo);
  const aLaVista = () => document.visibilityState === 'visible';
  const cancelar = () => { if (avisoProg > Date.now()) pedirAviso('descanso_no'); avisoProg = 0; };
  // Si acaba ya mismo con la app delante, lo ve en pantalla: no hace falta aviso
  if (!fin || (aLaVista() && fin - Date.now() < 3000)) return cancelar();
  avisoProg = fin;
  const s = siguienteSerie(), a = S.activa;
  const cuerpo = s && a ? `Toca: ${ej(a.items[s.i].ej).nombre} · serie ${s.n}` : 'Toca la siguiente serie';
  try { caches.open(CACHE_AVISO).then(c => c.put(URL_AVISO, new Response(JSON.stringify({ titulo: 'Descanso terminado', cuerpo, fin })))).catch(() => {}); } catch (e) {}
  pedirAviso('descanso', '&fin=' + fin);
  // Con la app a la vista al acabar, ya lo ve en pantalla: se cancela justo antes (con el móvil bloqueado este reloj no corre)
  tAvisoNo = setTimeout(() => { if (avisoProg === fin && aLaVista()) cancelar(); }, fin - Date.now() - 2500);
}

// Propuesta en la tarjeta del descanso, la primera vez (luego queda en Ajustes)
function ofertaAvisos() {
  if (!pushPosible() || Notification.permission !== 'default' || lsAv('migym.avisos.oferta')) return '';
  return `<div class="avd-oferta" role="group" aria-labelledby="avdT"><span class="avd-ic">${ic('campana', 20)}</span>
    <div class="sp"><div class="avd-t" id="avdT">¿Te aviso cuando acabe el descanso?</div><div class="avd-x">Aunque bloquees el móvil. Sin sonido.</div>
    <div class="avd-bs"><button class="mini l" id="avdSi">Activar</button><button class="mini" id="avdNo">Ahora no</button></div></div></div>`;
}
function cablearOfertaAvisos(R) {
  const si = $('#avdSi', R), no = $('#avdNo', R); if (!si) return;
  const quitar = () => {
    const o = $('.avd-oferta', R); if (!o) return;
    const an = animar(o, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.97)' }], { duration: 180, easing: E_OUT, fill: 'forwards' });
    if (an) an.finished.then(() => o.remove(), () => o.remove()); else o.remove();
  };
  si.onclick = () => { quitar(); activarAvisos(); };
  no.onclick = () => { lsAv('migym.avisos.oferta', '1'); quitar(); };
}

// Ajustes → Aviso de descanso
const estadoAvisos = () => avisosListos() ? 'Activado' : window.Notification && Notification.permission === 'denied' ? 'Bloqueado' : 'Sin activar';
function seccionAvisos() {
  const e = estadoAvisos();
  if (e === 'Bloqueado') return `<p class="hoja-x">El iPhone tiene bloqueados los avisos de Mi Gym. Actívalos en <b>Ajustes del iPhone → Notificaciones → Mi Gym</b> y vuelve aquí.</p>`;
  if (e === 'Activado') return `<div class="card"><div class="row"><span class="aj-ok">${ic('checkC', 20)}</span><div class="sp"><div class="t3">Activado</div>
    <div class="mut xs">Al acabar cada descanso te dice lo que toca, sin sonido, aunque tengas el móvil bloqueado.</div></div></div></div>
    <button class="btn sec2" id="avdOff" style="margin-top:12px">Desactivar</button>`;
  return `<p class="hoja-x">Cuando acabe el descanso te llega un aviso con lo que toca, aunque bloquees el móvil o estés en otra app. Sin sonido.</p>
    <button class="btn pri" id="avdOn">${ic('campana', 18)}Activar avisos</button>`;
}
function cablearAvisos() {
  const on = $('#avdOn'), off = $('#avdOff');
  if (on) on.onclick = async () => { on.disabled = true; await activarAvisos(); render(); };
  if (off) off.onclick = async () => { await desactivarAvisos(); render(); };
}

// Al tocar el aviso: la app se abre (o vuelve) en Entreno
function irAlEntrenoDesdeAviso() { if (S.activa) { cerrarHoja(); tab = 'hoy'; render(); scrollTo(0, 0); } }
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.ir === 'hoy') irAlEntrenoDesdeAviso(); });
// (en DOMContentLoaded: ya han corrido todos los scripts, también app.js)
if (/[#&]entreno\b/.test(location.hash)) document.addEventListener('DOMContentLoaded', () => { history.replaceState(null, '', location.pathname + location.search); irAlEntrenoDesdeAviso(); });
// Al abrir la app: renueva la suscripción si el iPhone la ha cambiado, o la manda si al activar no llegó al servidor
setTimeout(() => { if (pushPosible() && Notification.permission === 'granted' && lsAv('migym.avisos.quiere')) suscribirAvisos(false); }, 3000);
