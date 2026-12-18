/* Service worker da Dona Bela: deixa o app instalável e abrir rápido.
   Páginas e arquivos do site: rede primeiro, cache se estiver sem internet.
   Chamadas à API (Google) nunca passam por aqui. */
var CACHE = 'donabela-v1';
var ASSETS = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/app.js', 'img/logo.png', 'img/prato.jpg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.indexOf('/admin/') !== -1) return;
  e.respondWith(fetch(req).then(function (res) {
    var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); return res;
  }).catch(function () { return caches.match(req).then(function (r) { return r || caches.match('index.html'); }); }));
});
