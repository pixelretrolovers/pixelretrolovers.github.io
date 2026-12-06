/* Service worker de micartuchadAPP: que se pueda instalar y usar sin conexión.
   - La app (micartuchadapp.html) va "primero la red": con internet siempre se abre la última versión
     subida a GitHub; sin internet se abre la última copia guardada.
   - Fuente, logo e iconos van "primero la copia guardada" (casi nunca cambian).
   - Las peticiones a otros dominios (contador, Google Fonts) no se tocan.
   Si algún día cambian los archivos fijos (fuente, logo, iconos), sube el número de CACHE. */
const CACHE = 'micartuchadapp-v1';
const APP_URL = '/micartuchadapp';
const STATIC = ['/PressStart2P-Regular.ttf', '/logo-estudio.webp', '/icon192.png', '/icon512.png', '/micartuchadapp.webmanifest'];

self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => Promise.all([
        c.add(new Request(APP_URL, { cache: 'reload' })),
        ...STATIC.map(u => c.add(u).catch(() => {}))   // si falta uno, la app se instala igual
    ])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
    e.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k.startsWith('micartuchadapp-') && k !== CACHE).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

const isApp = url => url.pathname === APP_URL || url.pathname === APP_URL + '.html';

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== location.origin) return;

    if (req.mode === 'navigate' && isApp(url)) {
        // Primero la red (revalidando con GitHub), y si no hay conexión, la copia guardada
        e.respondWith(
            fetch(req, { cache: 'no-cache' })
                .then(res => {
                    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(APP_URL, copy)); }
                    return res;
                })
                .catch(() => caches.match(APP_URL))
        );
        return;
    }
    if (STATIC.includes(url.pathname)) {
        e.respondWith(caches.match(url.pathname).then(hit => hit || fetch(req).then(res => {
            if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.pathname, copy)); }
            return res;
        })));
    }
});
