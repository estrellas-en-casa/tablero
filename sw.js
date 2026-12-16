// Nuestra casa: red primero revalidando, caché de respaldo.
// Sube la versión de CACHE en cada publicación para que la tableta reciba la nueva.
const CACHE = 'nuestra-casa-v24';
const FILES = ['./', 'index.html', 'movil.html', 'voz.json?v=24', 'voz-nueva.json?v=24', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  // Sin skipWaiting: la versión nueva espera a que la familia toque
  // «Actualizar». cache:'reload' salta la caché HTTP (Pages manda
  // max-age=600): sin esto la precache podía guardar el index/voz
  // viejos dentro de la caché nueva y mezclar versiones.
  e.waitUntil(caches.open(CACHE).then(c =>
    Promise.all(FILES.map(u => fetch(u, { cache: 'reload' }).then(r => {
      if (!r.ok) throw new Error(u + ' ' + r.status);
      return c.put(u, r);
    })))));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(k => (k.startsWith('calendario-') || k.startsWith('nuestra-casa-')) && k !== CACHE)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // no-cache = revalidar siempre: nunca servir index/voz viejos de la
  // caché HTTP tras aceptar una actualización.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })
    .then(hit => hit || (e.request.mode === 'navigate'
      ? caches.match('index.html', { ignoreSearch: true })
      : Response.error()))));
});
