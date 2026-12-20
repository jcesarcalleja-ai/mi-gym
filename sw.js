const SELLO = '20261221002426'; // publicar.sh cambia esta línea en cada publicación: Safari solo instala el service worker nuevo si cambia ESTE archivo (no mira version.js)
// Caché ligada a BUILD (version.js, que publicar.sh sella en cada publicación): cada versión precarga todos sus
// archivos en una caché nueva y borra la vieja. Así los estáticos salen de la caché al momento (rápido aunque en el
// gym no haya cobertura) y siempre son de la misma versión. Solo la página (index.html) va a la red primero, con
// un tiempo máximo corto; version.txt siempre a la red (es lo que avisa de que hay versión nueva).
importScripts('version.js');
const CV = 'migym-' + BUILD;
// splash/*.png no se precargan: iOS las lee al añadir la app a la pantalla de inicio, no desde aquí
const FILES = ['./', 'index.html', 'version.js', 'estilo.css', 'app.js', 'ui.js', 'cuerpo.js', 'ia.js', 'comida.js', 'inicio.js', 'sesion.js', 'chat.js', 'extras.js', 'salud.js', 'avisos.js', 'progreso.js', 'auto.js', 'data.js', 'manifest.webmanifest', 'fuentes/poppins-400.woff2', 'fuentes/poppins-500.woff2', 'fuentes/poppins-600.woff2', 'fuentes/poppins-700.woff2', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon-180.png', 'fotos/abs_egym.jpg','fotos/abs_maq.jpg','fotos/abs_plate.jpg','fotos/abs_polea.jpg','fotos/banca_mp.jpg','fotos/cruce_alta.jpg','fotos/cruce_baja.jpg','fotos/cruce_plate.jpg','fotos/curl_bayesian.jpg','fotos/curl_cristo.jpg','fotos/curl_egym.jpg','fotos/curl_freemo.jpg','fotos/curl_maq.jpg','fotos/curl_martillo.jpg','fotos/curl_plate.jpg','fotos/curl_polea.jpg','fotos/curl_pred_maq.jpg','fotos/declinado_mp.jpg','fotos/dominadas_asist.jpg','fotos/encogim_mp.jpg','fotos/facepull.jpg','fotos/frances_maq.jpg','fotos/frances_polea.jpg','fotos/frontal_polea.jpg','fotos/hombro_egym.jpg','fotos/hombro_mp.jpg','fotos/hombro_plate.jpg','fotos/inclinado_mp.jpg','fotos/jalon.jpg','fotos/jalon_egym.jpg','fotos/jalon_maq.jpg','fotos/jalon_supino.jpg','fotos/jalon_uni.jpg','fotos/jalon_uni_maq.jpg','fotos/lateral_maq.jpg','fotos/lateral_polea.jpg','fotos/mariposa.jpg','fotos/mariposa_egym.jpg','fotos/menton_mp.jpg','fotos/oblicuos_polea.jpg','fotos/pajaro_egym.jpg','fotos/pajaro_maq.jpg','fotos/pajaro_polea.jpg','fotos/pecho_alt.jpg','fotos/pecho_cerrado.jpg','fotos/pecho_egym.jpg','fotos/pecho_inc_maq.jpg','fotos/pecho_maq.jpg','fotos/pecho_martillo.jpg','fotos/pecho_plate.jpg','fotos/press_polea.jpg','fotos/pullover_maq.jpg','fotos/pullover_plate.jpg','fotos/pullover_polea.jpg','fotos/remo_alto_plate.jpg','fotos/remo_egym.jpg','fotos/remo_freemo.jpg','fotos/remo_maq.jpg','fotos/remo_martillo.jpg','fotos/remo_plate.jpg','fotos/remo_polea.jpg','fotos/remo_uni_maq.jpg','fotos/remo_uni_polea.jpg','fotos/rotacion_polea.jpg','fotos/rotador_egym.jpg','fotos/triceps_cuerda.jpg','fotos/triceps_egym.jpg','fotos/triceps_maq.jpg','fotos/triceps_sentado.jpg','fotos/triceps_uni.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CV).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-store' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CV && k !== 'migym-aviso').map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  // De fuera (copia en Drive con la clave, IA, vídeos) va directo a la red y nunca se guarda
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('version.txt')) return;
  const guarda = res => { if (res.ok) { const cp = res.clone(); caches.open(CV).then(c => c.put(r, cp)); } return res; };
  const deCache = () => caches.open(CV).then(c => c.match(r, { ignoreSearch: true }));
  if (r.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname)) {
    const red = fetch(r, { cache: 'no-store' }).then(guarda); red.catch(() => {});
    const tarde = new Promise(ok => setTimeout(ok, 2500)).then(() => deCache().then(c => c || red));
    e.respondWith(Promise.race([red, tarde]).catch(() => deCache().then(c => c || caches.match('index.html', { cacheName: CV }))));
    return;
  }
  e.respondWith(deCache().then(c => c || fetch(r).then(guarda)));
});
// Aviso de fin de descanso (avisos.js): el push llega sin contenido desde el Apps Script; el texto lo dejó la app en
// la caché 'migym-aviso'. Siempre en silencio. Al tocarlo, la app se abre (o vuelve) en Entreno.
self.addEventListener('push', e => e.waitUntil((async () => {
  let a = null;
  try { const r = await (await caches.open('migym-aviso')).match('aviso-descanso'); a = r && await r.json(); } catch (x) {}
  if (!a || Math.abs(Date.now() - a.fin) > 10 * 60e3) a = { titulo: 'Descanso terminado', cuerpo: 'Toca la siguiente serie' };
  await self.registration.showNotification(a.titulo, { body: a.cuerpo, tag: 'descanso', renotify: true, silent: true, icon: 'icon-192.png', badge: 'icon-192.png' });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs[0];
    if (c) { c.postMessage({ ir: 'hoy' }); return c.focus(); }
    return self.clients.openWindow('./#entreno');
  }));
});
