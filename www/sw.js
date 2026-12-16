// Doorman Console's service worker. It keeps the web app's own files so the
// installed app opens at once; the router's API is never cached, so what the
// app shows is always live. Registered only over HTTPS (the tailnet address);
// on http://doorman.lan browsers don't allow service workers.
// The build fills in FILES and VERSION (vite.config.ts).
const VERSION = "faf9b1a6f297";
const FILES = ["apple-touch-icon.png","assets/ArrowCircleUp.es-CsR00_Av.js","assets/Devices-Ch93Linf.js","assets/DownloadSimple.es-Da_Gpy7u.js","assets/Internet-wgSuxB03.js","assets/MagnifyingGlass.es-CFbNrZW5.js","assets/MapPage-yHCwlIoJ.js","assets/PencilSimple.es-Cb8Da8Lx.js","assets/People-ccXI5FnS.js","assets/Power.es-B9m92t_l.js","assets/Prohibit.es-S9mHYIqm.js","assets/Protection-CmAx5vvW.js","assets/Qr-BdTDSme3.js","assets/RouterPage-CVNGAiI2.js","assets/Store-B38icHgt.js","assets/Switch-CfKCh6St.js","assets/Traffic-CcVjU6y9.js","assets/Trash.es-DnK0HGis.js","assets/UploadSimple.es-BwfH_cxK.js","assets/UsageChart-BD1MDgj4.js","assets/Vpn-BzBiMBCh.js","assets/Wifi-mD7Vuxml.js","assets/geist-latin-wght-normal-BgDaEnEv.woff2","assets/geist-mono-latin-wght-normal-XN7g48iV.woff2","assets/index-D70fI3Qg.js","assets/index-DYy3tEgR.css","favicon.svg","icon-192.png","index.html","manifest.json","maskable-192.png"];
const CACHE = 'doorman-' + VERSION;
const BASE = '/doorman/';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => BASE + f))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('doorman-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  // The page itself: the router's copy when it answers, so a new version
  // shows up straight away; the kept copy when it doesn't.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match(BASE + 'index.html')));
    return;
  }
  // Built files have the content's hash in their names: kept ones never change.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
