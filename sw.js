// Service worker do app dos Calendários K-pop 2027 (29/11/2026):
// deixa o app instalável, guarda a casca para abrir rápido e mostra as notificações (web push da função kpop-push).
var CACHE = "kpop-v2";
var CASCA = ["/", "/manifest.json", "/icones/icone-192.png", "/icones/icone-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CASCA); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// página: rede primeiro (conteúdo sempre novo), cache se estiver sem internet; imagens: cache primeiro
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.indexOf("/pdf/") === 0) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(function (r) {
      var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put("/", copia); }); return r;
    }).catch(function () { return caches.match("/"); }));
    return;
  }
  if (u.pathname.indexOf("/img/") === 0 || u.pathname.indexOf("/icones/") === 0) {
    e.respondWith(caches.match(e.request).then(function (c) {
      return c || fetch(e.request).then(function (r) { var copia = r.clone(); caches.open(CACHE).then(function (k) { k.put(e.request, copia); }); return r; });
    }));
  }
});

self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: "Calendários K-pop 2027", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Calendários K-pop 2027", {
    body: d.body || "", icon: "/icones/icone-192.png", badge: "/icones/icone-192.png", data: { url: d.url || "/" }
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "/";
  if (/^https?:/.test(url) && new URL(url).origin !== self.location.origin) { e.waitUntil(self.clients.openWindow(url)); return; } // oferta: abre o checkout
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (ws) {
    for (var i = 0; i < ws.length; i++) { if ("focus" in ws[i]) { ws[i].navigate(url); return ws[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
