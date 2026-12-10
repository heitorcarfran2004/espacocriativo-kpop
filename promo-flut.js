/* Aviso flutuante de desconto para os apps antigos (index escrito à mão), 10/12/2026. Cópia igual em kpop-membros, kpop-members-us e guias-membros.
   Mesma regra do modelo novo (apps/membros-base): aparece aos 15 s, 1,5 min e 5 min no app, no canto inferior direito, sem travar a tela,
   e some sozinho. Saiu do app e voltou = o relógio zera. Quem já deu permissão de notificação recebe o 1º também como notificação do celular.
   Config antes deste script:
   window.PROMO_FLUT = { app: 'kpop', tempos: [15, 90, 300], cor: '#e6007e', logado: function () {...},
     itens: function () { return [{ id, titulo, capa, de, por, selo, botao, link (checkout) ou acao (função) }]; } } */
(function () {
  var C = window.PROMO_FLUT; if (!C) return;
  var T = [], css = false;
  function reais(v) { return v == null ? '' : 'R$ ' + Number(v).toFixed(2).replace('.', ','); }
  function ev(t, item, d) { try { if (window.RASTREIO && RASTREIO.ev) RASTREIO.ev(t, item, d); } catch (e) {} }
  function estilo() {
    if (css) return; css = true;
    var s = document.createElement('style'), cor = C.cor || '#1C64B4';
    s.textContent = '.pf{position:fixed;right:12px;bottom:calc(' + (C.base || 90) + 'px + env(safe-area-inset-bottom,0px));z-index:9000;width:min(290px,calc(100vw - 24px));background:#fff;color:#1b1a17;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.05);font-family:inherit;animation:pfin .35s cubic-bezier(.2,.9,.3,1.2)}'
      + '.pf.sai{transition:transform .35s,opacity .35s;transform:translateX(120%);opacity:0}'
      + '.pf a,.pf button.pfc{display:flex;gap:11px;align-items:center;padding:10px 30px 10px 10px;color:inherit;text-decoration:none;background:none;border:0;width:100%;text-align:left;font:inherit;cursor:pointer}'
      + '.pf img{width:52px;height:72px;object-fit:cover;border-radius:8px;flex:none}'
      + '.pf .t{display:flex;flex-direction:column;gap:2px;min-width:0}'
      + '.pf small{font-size:11px;font-weight:800;color:' + cor + ';text-transform:uppercase;letter-spacing:.03em}'
      + '.pf b.n{font-size:13.5px;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
      + '.pf .p{display:flex;gap:6px;align-items:baseline;font-size:12px}.pf .p s{color:#777}.pf .p b{font-size:15px;color:#1f9d55}'
      + '.pf .bt{font-size:12.5px;font-weight:800;color:' + cor + '}'
      + '.pf .x{position:absolute;top:4px;right:6px;width:26px;height:26px;border:0;background:none;font-size:20px;line-height:1;color:#777;cursor:pointer}'
      + '@keyframes pfin{from{transform:translateX(120%);opacity:0}to{transform:none;opacity:1}}';
    document.head.appendChild(s);
  }
  function parar() { T.forEach(clearTimeout); T = []; var c = document.querySelector('.pf'); if (c) c.remove(); }
  function agendar() {
    parar();
    try { if (!C.logado()) return; } catch (e) { return; }
    (C.tempos || [15, 90, 300]).forEach(function (seg, i) { T.push(setTimeout(function () { mostra(i); }, seg * 1000)); });
  }
  function mostra(i) {
    if (document.visibilityState !== 'visible') return;
    var fila; try { if (!C.logado()) return; fila = C.itens() || []; } catch (e) { return; }
    if (!fila.length) return;
    if (C.ocupado && C.ocupado()) { T.push(setTimeout(function () { mostra(i); }, 6000)); return; } // janela aberta: espera fechar
    estilo();
    var it = fila[i % fila.length], velho = document.querySelector('.pf'); if (velho) velho.remove();
    var c = document.createElement('div'); c.className = 'pf';
    var a;
    if (it.link) { a = document.createElement('a'); a.href = it.link; a.target = '_blank'; a.rel = 'noopener'; }
    else { a = document.createElement('button'); a.type = 'button'; a.className = 'pfc'; }
    if (it.capa) { var im = document.createElement('img'); im.src = it.capa; im.alt = ''; a.appendChild(im); }
    var t = document.createElement('div'); t.className = 't';
    var sm = document.createElement('small'); sm.textContent = it.selo || '🎁 Desconto pra você'; t.appendChild(sm);
    var n = document.createElement('b'); n.className = 'n'; n.textContent = it.titulo; t.appendChild(n);
    if (it.por != null) {
      var p = document.createElement('span'); p.className = 'p';
      if (it.de != null && it.de !== it.por) { var s = document.createElement('s'); s.textContent = reais(it.de); p.appendChild(s); }
      var b = document.createElement('b'); b.textContent = reais(it.por); p.appendChild(b); t.appendChild(p);
    }
    var bt = document.createElement('span'); bt.className = 'bt'; bt.textContent = it.botao || 'Aproveitar →'; t.appendChild(bt);
    a.appendChild(t);
    a.onclick = function () { ev('promo_clicou', it.id, { n: i + 1, preco: it.por }); c.remove(); if (it.acao) it.acao(); };
    var x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.setAttribute('aria-label', 'Fechar'); x.textContent = '×';
    x.onclick = function () { ev('promo_fechou', it.id, { n: i + 1 }); c.remove(); };
    c.appendChild(a); c.appendChild(x); document.body.appendChild(c);
    ev('promo_viu', it.id, { n: i + 1, preco: it.por });
    setTimeout(function () { if (c.isConnected) { c.classList.add('sai'); setTimeout(function () { c.remove(); }, 400); } }, 15000);
    if (i === 0 && it.link && 'serviceWorker' in navigator && 'Notification' in window && Notification.permission === 'granted') {
      navigator.serviceWorker.ready.then(function (reg) {
        return reg.showNotification('🎁 ' + it.titulo + (it.por != null ? ' por ' + reais(it.por) : ''), { body: (it.de != null && it.de !== it.por ? 'De ' + reais(it.de) + ' por ' + reais(it.por) + '. ' : '') + 'Toque para aproveitar.',
          icon: C.icone || 'icones/icon-192.png', tag: 'promo-' + C.app, data: { url: it.link } });
      }).catch(function () {});
    }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') agendar(); else parar(); });
  window.PROMO_FLUT.iniciar = agendar; // o app chama depois do login
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', agendar); else agendar();
})();
