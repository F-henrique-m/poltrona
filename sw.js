// Service worker: um ajudante que deixa o app abrir mesmo sem internet.
const APP = 'poltrona-app-17';
const CAPAS = 'poltrona-capas-1';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'app.js', 'temas.js', 'story.js', 'titulo.woff2', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('poltrona-') && n !== APP && n !== CAPAS).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin) {
    // Arquivos do app: tenta a internet primeiro, para pegar atualizações; sem ela, usa a cópia.
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(APP).then((c) => c.put(e.request, copia))); }
      return r;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
  } else if (['image.tmdb.org', 'media.themoviedb.org', 'wsrv.nl', 's4.anilist.co', 'static.tvmaze.com', 'cdn.jsdelivr.net'].includes(url.hostname) && e.request.mode === 'cors') {
    // Capas: se já foi baixada, usa a cópia. Guarda no máximo 600.
    e.respondWith(caches.open(CAPAS).then(async (c) => {
      const guardada = await c.match(e.request);
      if (guardada) return guardada;
      const r = await fetch(e.request);
      if (r.ok) {
        const copia = r.clone();
        e.waitUntil(c.put(e.request, copia).then(async () => {
          const chaves = await c.keys();
          await Promise.all(chaves.slice(0, Math.max(0, chaves.length - 600)).map((k) => c.delete(k)));
        }).catch(() => {}));
      }
      return r;
    }));
  }
  // Pedidos à API do TMDB não são guardados, porque levam a sua chave no endereço.
});
