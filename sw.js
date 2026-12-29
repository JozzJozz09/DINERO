// Permite abrir la app sin internet
const CACHE = "alcancia-v2";
const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const ARCHIVOS = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  SDK + "firebase-app.js", SDK + "firebase-auth.js", SDK + "firebase-firestore.js"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(ARCHIVOS.map(a => c.add(a)))));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim()));
});

const guardarCopia = async (req, res) => {
  if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
};
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (req.url.startsWith(SDK)) {
    // El SDK tiene versión fija: primero la copia guardada
    e.respondWith(caches.match(req).then(c => c || fetch(req).then(r => guardarCopia(req, r))));
  } else if (new URL(req.url).origin === location.origin) {
    // La app: primero internet (para ver cambios), y si falla la copia
    e.respondWith((async () => {
      const copia = await caches.match(req, { ignoreSearch: true });
      const red = fetch(req).then(r => guardarCopia(req, r));
      if (!copia) return red;
      const espera = new Promise(ok => setTimeout(ok, 3000, copia));
      return Promise.race([red.catch(() => copia), espera]);
    })());
  }
});
