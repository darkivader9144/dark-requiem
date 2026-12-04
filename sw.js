/* DARK REQUIEM · service worker: permite instalar el juego y jugar sin conexión.
   Estrategias (2026-11-30):
     · código y datos (html, js, css, json, manifest): RED PRIMERO, pero si la red no contesta en 3 s se sirve la copia
       guardada (antes se esperaba a la red sin límite: con mala cobertura, el juego tardaba mucho en arrancar)
     · recursos que no cambian (audio, iconos, decorado SVG, fuentes): CACHÉ PRIMERO
     · las piezas pintadas (assets/parts/*.webp): red primero con tiempo límite (cambian al regenerarlas)
     · peticiones con «Range» (la música, que el navegador pide por trozos): no se tocan
   Una versión nueva se instala en segundo plano y ESPERA: el juego avisa («Hay una versión nueva») y se activa al
   aceptarlo o en el siguiente arranque (antes se activaba a mitad de partida, mezclando archivos de dos versiones).
   tools/publicar.ps1 sustituye el nombre de CACHE por la versión y la huella de los archivos publicados. */
const CACHE = 'dark-requiem-2.1.0-af75979903', NET_WAIT = 3000;   // (v70: las fuentes van en assets/fonts; la caché aparte de Google Fonts se borra al activar)
const CORE = ['./', './assets/art/manifest.json', './assets/fonts/cormorant-garamond-latin.woff2', './assets/fonts/cormorant-garamond-latin-ext.woff2', './assets/fonts/fonts.css', './assets/fonts/grenze-gotisch-latin.woff2', './assets/fonts/grenze-gotisch-latin-ext.woff2', './assets/fonts/OFL-CormorantGaramond.txt', './assets/fonts/OFL-GrenzeGotisch.txt', './assets/icon.svg', './assets/icons/apple-touch-icon.png', './assets/icons/favicon-32.png', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/icon-maskable.svg', './assets/icons/icon-maskable-192.png', './assets/icons/icon-maskable-512.png', './assets/parts/acolyte.webp', './assets/parts/archer.webp', './assets/parts/bArcher.webp', './assets/parts/bat.webp', './assets/parts/bBat.webp', './assets/parts/bCountess.webp', './assets/parts/bGargoyle.webp', './assets/parts/bGhoul.webp', './assets/parts/bGolem.webp', './assets/parts/bGuardian.webp', './assets/parts/bHunter.webp', './assets/parts/bInferno.webp', './assets/parts/bLich.webp', './assets/parts/bookBat.webp', './assets/parts/boss.webp', './assets/parts/bRequiem.webp', './assets/parts/bRevenant.webp', './assets/parts/bSerpent.webp', './assets/parts/bSkeleton.webp', './assets/parts/bSpider.webp', './assets/parts/bWitch.webp', './assets/parts/bWraith.webp', './assets/parts/bZombie.webp', './assets/parts/courtier.webp', './assets/parts/crow.webp', './assets/parts/drowned.webp', './assets/parts/gargoyleS.webp', './assets/parts/ghoul.webp', './assets/parts/gravedigger.webp', './assets/parts/hanged.webp', './assets/parts/knight.webp', './assets/parts/knight_colmillo.webp', './assets/parts/knight_lunar.webp', './assets/parts/knight_noche.webp', './assets/parts/knight_verdugo.webp', './assets/parts/lancer.webp', './assets/parts/manifest.json', './assets/parts/npcPilgrim.webp', './assets/parts/npcSmith.webp', './assets/parts/plagued.webp', './assets/parts/poacher.webp', './assets/parts/revenant.webp', './assets/parts/serpling.webp', './assets/parts/skeleton.webp', './assets/parts/smelter.webp', './assets/parts/spiderling.webp', './assets/parts/wraith.webp', './assets/parts/zombie.webp', './assets/svg/knight/axe.svg', './assets/svg/props/arch.svg', './assets/svg/props/checkpoint.svg', './assets/svg/props/chest.svg', './assets/svg/props/chest_open.svg', './assets/svg/props/cross.svg', './assets/svg/props/fence.svg', './assets/svg/props/platform.svg', './assets/svg/props/potion.svg', './assets/svg/props/sarcophagus.svg', './assets/svg/props/tomb1.svg', './assets/svg/props/tomb2.svg', './assets/svg/props/tree.svg', './assets/svg/scenery/castle.svg', './assets/svg/scenery/church.svg', './index.html', './js/artpack.js', './js/bosses.js', './js/characters.js', './js/forge.js', './js/juego-af75979903.js', './js/npcs.js', './js/paint.js', './manifest.webmanifest', './style.css'];
self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(CACHE).then(c => c.addAll(CORE)),
    // efectos grabados (los que lista assets/audio/manifest.json): así suenan también sin conexión desde la primera vez
    caches.open(CACHE).then(c => fetch('./assets/audio/manifest.json').then(r => r.json()).then(m =>
      c.addAll(['./assets/audio/manifest.json', ...[...new Set(Object.values(m.sfx || {}).flatMap(d => d.files || []))].flatMap(f => [f, f.replace(/\.ogg$/, '.m4a')]).map(f => './assets/audio/' + f)]))).catch(() => null)   // (+ las copias .m4a para iPhone)
  ]));
});
// el juego pide activar la versión nueva cuando el jugador acepta el aviso
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'skipWaiting') e.waitUntil(self.skipWaiting());
  else if (e.data && e.data.type === 'ping' && e.source) e.source.postMessage({ type: 'pong', cache: CACHE });
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const keep = (req, res) => { if (res && res.ok && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); } return res; };
const cached = req => caches.match(req, { ignoreSearch: true });
// red primero con tiempo límite: si la red tarda, se sirve la copia (y la respuesta de la red, cuando llegue, la renueva)
function netFirst(req) {
  const net = fetch(req).then(res => keep(req, res));
  const late = new Promise(res => setTimeout(res, NET_WAIT)).then(() => cached(req)).then(hit => hit || net);
  return Promise.race([net.catch(() => cached(req)), late])   // (sin conexión, la copia se sirve al momento)
    .then(r => r || cached(req)).catch(() => cached(req))
    .then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
}
function cacheFirst(req) { return cached(req).then(hit => hit || fetch(req).then(res => keep(req, res))); }
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const p = url.pathname;
  if (/\/assets\/(audio|icons|svg|fonts)\//.test(p) && !/\.(json|css)$/.test(p)) e.respondWith(cacheFirst(req));
  else e.respondWith(netFirst(req));
});
