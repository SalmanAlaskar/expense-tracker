// Offline support. App files: network first (so updates arrive), cached copy when offline.
// Sign-in redirects (Cloudflare Access) and /api calls are never cached.
const CACHE = 'expense-tracker-v6';
const SHELL = ['./', 'index.html', 'app.js', 'i18n.js', 'parser.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => fetch(u, { redirect: 'manual' }).then(r => r.ok && r.type === 'basic' ? c.put(u, r) : null).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.includes('/api/') || url.pathname.startsWith('/cdn-cgi/')) return;
    const key = req.mode === 'navigate' ? './' : req;
    e.respondWith(fetch(req).then(res => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      return res; // includes sign-in redirects, which the browser follows
    }).catch(() => caches.match(key).then(r => r || caches.match('./'))));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })));
  }
});
