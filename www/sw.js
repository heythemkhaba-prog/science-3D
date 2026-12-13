const CACHE = 'sl3d-v1';
const FILES = ['./','index.html','style.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png',
 'lib/three.module.min.js','lib/addons/controls/OrbitControls.js',
 'js/app.js','js/util.js','js/ui.js','js/i18n.js',
 'js/labs/solar.js','js/labs/atoms.js','js/labs/electricity.js','js/labs/magnetism.js','js/labs/mechanics.js','js/labs/chemistry.js','js/labs/optics.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, {ignoreSearch:true}).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return res; }).catch(() => caches.match('index.html'))));
});
