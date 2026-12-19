// Red primero y sin caché HTTP (así las mejoras llegan al momento); caché propia si no hay cobertura en el gym.
// BUILD viene de version.js, que publicar.sh sella en cada publicación: cambia el SW y renueva la caché.
importScripts('version.js');
const CV = 'migym-' + BUILD;
const FILES = ['./', 'index.html', 'version.js', 'estilo.css', 'app.js', 'ui.js', 'cuerpo.js', 'ia.js', 'comida.js', 'inicio.js', 'sesion.js', 'chat.js', 'extras.js', 'salud.js', 'data.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png', 'fotos/abs_egym.jpg','fotos/abs_maq.jpg','fotos/abs_plate.jpg','fotos/abs_polea.jpg','fotos/banca_mp.jpg','fotos/cruce_alta.jpg','fotos/cruce_baja.jpg','fotos/cruce_plate.jpg','fotos/curl_bayesian.jpg','fotos/curl_cristo.jpg','fotos/curl_egym.jpg','fotos/curl_freemo.jpg','fotos/curl_maq.jpg','fotos/curl_martillo.jpg','fotos/curl_plate.jpg','fotos/curl_polea.jpg','fotos/curl_pred_maq.jpg','fotos/declinado_mp.jpg','fotos/dominadas_asist.jpg','fotos/encogim_mp.jpg','fotos/facepull.jpg','fotos/frances_maq.jpg','fotos/frances_polea.jpg','fotos/frontal_polea.jpg','fotos/hombro_egym.jpg','fotos/hombro_mp.jpg','fotos/hombro_plate.jpg','fotos/inclinado_mp.jpg','fotos/jalon.jpg','fotos/jalon_egym.jpg','fotos/jalon_maq.jpg','fotos/jalon_supino.jpg','fotos/jalon_uni.jpg','fotos/jalon_uni_maq.jpg','fotos/lateral_maq.jpg','fotos/lateral_polea.jpg','fotos/mariposa.jpg','fotos/mariposa_egym.jpg','fotos/menton_mp.jpg','fotos/oblicuos_polea.jpg','fotos/pajaro_egym.jpg','fotos/pajaro_maq.jpg','fotos/pajaro_polea.jpg','fotos/pecho_alt.jpg','fotos/pecho_cerrado.jpg','fotos/pecho_egym.jpg','fotos/pecho_inc_maq.jpg','fotos/pecho_maq.jpg','fotos/pecho_martillo.jpg','fotos/pecho_plate.jpg','fotos/press_polea.jpg','fotos/pullover_maq.jpg','fotos/pullover_plate.jpg','fotos/pullover_polea.jpg','fotos/remo_alto_plate.jpg','fotos/remo_egym.jpg','fotos/remo_freemo.jpg','fotos/remo_maq.jpg','fotos/remo_martillo.jpg','fotos/remo_plate.jpg','fotos/remo_polea.jpg','fotos/remo_uni_maq.jpg','fotos/remo_uni_polea.jpg','fotos/rotacion_polea.jpg','fotos/rotador_egym.jpg','fotos/triceps_cuerda.jpg','fotos/triceps_egym.jpg','fotos/triceps_maq.jpg','fotos/triceps_sentado.jpg','fotos/triceps_uni.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CV).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-store' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CV).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const propio = new URL(e.request.url).origin === location.origin;
  if (propio && e.request.url.includes('version.txt')) return; // siempre a la red
  // De fuera solo las fuentes; lo demás (copia en Drive con la clave, IA, vídeos) va directo a la red y nunca se guarda
  if (!propio && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(e.request.url)) return;
  e.respondWith(fetch(e.request, propio ? { cache: 'no-store' } : {})
    .then(r => { if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(CV).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
