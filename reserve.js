// Met le jeu en réserve sur l'appareil : la dernière version publiée si la connexion répond, sinon celle gardée ici.
// Les parties ne sont pas ici (elles sont dans localStorage) : une mise à jour n'y touche jamais.
const CACHE = 'ambria-reserve', PATIENCE = 5000, FILES = ['./', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-large-512.png', 'icone-180.png'];
/** télécharge en entier avant de ranger : une page coupée en route ne remplace jamais la bonne */
async function fetchWhole(key, wait) {
  const stop = new AbortController(), t = wait ? setTimeout(() => stop.abort(), wait) : 0;
  try {
    const r = await fetch(key, { cache: 'no-cache', signal: stop.signal }); if (!r.ok) throw new Error('réponse ' + r.status);
    const body = await r.arrayBuffer(), size = Number(r.headers.get('content-length')); if (!body.byteLength || (size && !r.headers.get('content-encoding') && size !== body.byteLength)) throw new Error('fichier incomplet');
    const make = () => new Response(body.slice(0), { status: 200, headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } });
    await (await caches.open(CACHE)).put(key, make()); return make();
  } finally { clearTimeout(t); }
}
self.addEventListener('install', e => { e.waitUntil(Promise.all(FILES.map(f => fetchWhole(new URL(f, self.registration.scope).href))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), home = self.registration.scope; if (e.request.method !== 'GET' || !url.href.startsWith(home)) return;
  const page = url.pathname === new URL(home).pathname || url.pathname.endsWith('/index.html'), key = page ? home : url.origin + url.pathname; if (!page && !FILES.some(f => new URL(f, home).href === key)) return;
  e.respondWith((async () => {
    const kept = await (await caches.open(CACHE)).match(key); if (!kept) return fetchWhole(key);
    try { return await fetchWhole(key, PATIENCE); } catch { return kept; }
  })());
});
