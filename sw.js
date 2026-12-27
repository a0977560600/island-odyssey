// Service Worker：快取遊戲殼層，更新程式不覆蓋 localStorage 存檔
const CACHE = 'island-odyssey-v5';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './public/vendor/three.module.js', './src/main.js', './src/ui/style.css',
  './src/core/save.js', './src/characters/player.js', './src/pets/mohu.js', './src/scenes/base.js', './src/scenes/interior.js', './src/ui/joystick.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    return res;
  }).catch(() => caches.match(e.request)));
});
