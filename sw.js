// Saldo: funciona sem internet com a última versão guardada.
// Estratégia: rede primeiro (para receber sempre as atualizações), cache se não houver rede.
const CACHE = 'saldo-v2';
const BASE = ['./', 'index.html', 'app.js', 'vendor/d3-7.9.2.min.js', 'favicon.svg', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // só ficheiros da própria app; nunca pedidos ao Dropbox
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // no-cache: confirma sempre com o servidor, para nunca ficar presa uma cópia velha ou estragada
      const res = await fetch(req, { cache: 'no-cache' });
      // durante uma publicação o GitHub pode servir um ficheiro vazio: nesse caso usa a última cópia boa
      if (res.ok && /(\.js|\.html|\/)$/.test(url.pathname) && !(await res.clone().arrayBuffer()).byteLength) throw new Error('ficheiro vazio');
      // guarda sem o ?v=… para a cache não crescer a cada versão
      if (res && res.ok) cache.put(url.origin + url.pathname, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit && (await hit.clone().arrayBuffer()).byteLength) return hit;
      // sem cópia boa: pede outra vez diretamente ao servidor, sem nenhuma cache pelo meio
      if (err && err.message === 'ficheiro vazio') { try { const r2 = await fetch(req, { cache: 'reload' }); if (r2.ok) return r2; } catch (e) {} }
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});

// tocar numa notificação abre a app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
