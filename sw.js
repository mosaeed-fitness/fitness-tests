// Network-first with a cache fallback: the app works offline, and a new version lands as soon as
// the phone is online instead of being pinned to the first copy it ever saw.
const CACHE = 'fitness-app-v10';
const SHELL = [
    './', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
    './kit.css', './style.css', './main.js', './bg.jpg?v=71', './hero.jpg?v=71',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE)
            .then((cache) => cache.addAll(SHELL).catch(() => {}))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
            .then(() => {
                // خلّي أي نسخة قديمة من الصفحة تعيد التحميل مرة واحدة على النسخة الجديدة
                return self.clients.matchAll({ type: 'window' }).then((list) => {
                    for (const client of list) {
                        try { client.postMessage({ type: 'fit-new-version', cache: CACHE }); } catch (error) { /* ignore */ }
                    }
                });
            })
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        fetch(request, { cache: 'no-store' })
            .then((response) => {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
                }
                return response;
            })
            .catch(() => caches.match(request).then((hit) => {
                if (hit) return hit;
                // تنقّل: رجّع الصفحة الأساسية من الكاش لو موجودة
                if (request.mode === 'navigate') {
                    return caches.match('./index.html').then((page) => page || Response.error());
                }
                // ملف مش في الكاش والنت واقف: رجّع خطأ نت واضح بدل ما الصفحة تفصل
                return Response.error();
            }))
    );
});
