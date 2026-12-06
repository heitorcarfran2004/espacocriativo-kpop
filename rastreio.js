/* Rastreio de uso para a aba Apps do LowSpy Tracker (06/12/2026). Cópia igual em kpop-membros, micanga-membros e guias-membros.
   Manda eventos para a função "membros" do Supabase (tabela tracker.app_eventos) e põe as UTMs de venda de dentro do app
   (utm_source=app&utm_medium=<app>&utm_campaign=<item>&utm_term=<aparelho>) em todo link de checkout clicado no app.
   Não muda nada do que o app faz: login, notificações, suporte e ofertas continuam como estão.
   Config antes deste script: window.RASTREIO = { app: 'kpop', email: function () {...}, item: function (href, link) {...} }
   Chamadas do app: RASTREIO.ev('login') · RASTREIO.ev('viu_bloqueado', 'photocards') */
(function () {
  var C = window.RASTREIO = window.RASTREIO || {};
  C.ev = function () {};
  if (!C.app) return;
  var FN = 'https://pdsnjmdgvwfomuvbjtiw.supabase.co/functions/v1/membros';
  var PRE = 'trk-' + C.app + '-';
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(PRE + k); localStorage.setItem(PRE + k, v); } catch (e) { return null; }
  }
  var disp = ls('disp');
  if (!disp) { disp = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); ls('disp', disp); }
  C.disp = disp;
  var STANDALONE = !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true);
  function email() { try { var e = C.email && C.email(); return e ? String(e).trim().toLowerCase() : null; } catch (e) { return null; } }

  var vistos = {};
  C.ev = function (tipo, item, dados) {
    // viu_bloqueado conta 1x por item a cada abertura do app (re-render não duplica)
    if (tipo === 'viu_bloqueado') { if (vistos[item]) return; vistos[item] = 1; }
    try {
      fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ acao: 'evento', app: C.app, disp: disp, email: email(), tipo: tipo, item: item || null, dados: dados || null, standalone: STANDALONE }) })
        .catch(function () {});
    } catch (e) {}
  };

  // abertura e instalação
  C.ev('abriu');
  function instalou(via) { if (ls('instalou')) return; ls('instalou', '1'); C.ev('instalou', null, { via: via }); }
  if (STANDALONE) instalou('standalone');
  window.addEventListener('appinstalled', function () { instalou('appinstalled'); });
  window.addEventListener('beforeinstallprompt', function (e) {
    try { var p = e.prompt.bind(e); e.prompt = function () { C.ev('clicou_instalar'); return p(); }; } catch (x) {}
  });

  // notificações: só registra o resultado do pedido que o próprio app faz (a inscrição de push do app não muda)
  function resultadoPush(r) {
    if (r !== 'granted' && r !== 'denied') return;
    if (ls('push') !== r) C.ev(r === 'granted' ? 'push_on' : 'push_negou');
    ls('push', r);
  }
  if (window.Notification) {
    // quem já tinha ligado antes deste rastreio conta 1x
    if (Notification.permission === 'granted' && !ls('push')) resultadoPush('granted');
    try {
      var orig = Notification.requestPermission.bind(Notification);
      Notification.requestPermission = function (cb) {
        var p = orig();
        if (p && p.then) p.then(function (r) { resultadoPush(r); if (typeof cb === 'function') try { cb(r); } catch (e) {} });
        return p;
      };
    } catch (e) {}
  }

  // links de checkout: UTMs de venda de dentro do app + evento clicou_comprar
  var CHECKOUT = /(^|\.)(wiapy\.com|cakto\.com\.br|hotmart\.com|kiwify\.app|kiwify\.com\.br)$/;
  function itemDe(href, a) {
    try { var i = C.item && C.item(href, a); if (i) return String(i); } catch (e) {}
    var d = a && a.closest && a.closest('[data-item]');
    if (d) return d.getAttribute('data-item');
    try { var p = new URL(href).pathname.split('/').filter(Boolean); return 'checkout-' + (p[p.length - 1] || ''); } catch (e) { return 'checkout'; }
  }
  C.utm = function (href, item) {
    try {
      var u = new URL(href, location.href);
      if (!CHECKOUT.test(u.hostname)) return href;
      u.searchParams.set('utm_source', 'app');
      u.searchParams.set('utm_medium', C.app);
      u.searchParams.set('utm_campaign', item || itemDe(href));
      u.searchParams.set('utm_term', disp);
      var e = email(); if (e && !u.searchParams.get('email')) u.searchParams.set('email', e);
      return u.toString();
    } catch (e) { return href; }
  };
  function noClique(ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    var u; try { u = new URL(href, location.href); } catch (e) { return; }
    if (!CHECKOUT.test(u.hostname)) return;
    var item = itemDe(u.toString(), a);
    a.setAttribute('href', C.utm(u.toString(), item));
    C.ev('clicou_comprar', item);
  }
  document.addEventListener('click', noClique, true);
  document.addEventListener('auxclick', noClique, true);
  var abrir = window.open;
  window.open = function (url) {
    try { if (url) { var it = itemDe(String(url)); var novo = C.utm(String(url), it); if (novo !== String(url)) { C.ev('clicou_comprar', it); arguments[0] = novo; } } } catch (e) {}
    return abrir.apply(window, arguments);
  };
})();
