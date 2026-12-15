// Nuestra casa: red primero, caché de respaldo.
// Sube la versión de CACHE en cada publicación para que la tableta reciba la nueva.
const CACHE = 'nuestra-casa-v16';
const FILES = ['./', 'index.html', 'movil.html', 'voz.json', 'voz-nueva.json', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  // Sin skipWaiting: la versión nueva espera a que la familia toque
  // «Actualizar» en el aviso, para no cambiar la app a mitad de uso.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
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
  e.respondWith(fetch(e.request).then(r => {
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
