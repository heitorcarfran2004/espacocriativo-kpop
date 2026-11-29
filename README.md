# Calendários K-pop 2027 — app de membros (v2, 29/11/2026)

No ar: https://espacocriativo-kpop.vercel.app (push na main deste repo publica na Vercel).

- **Login** pelo e-mail da compra → função `kpop-acesso` (Supabase `pdsnjmdgvwfomuvbjtiw`), que lê `kpop_compras`.
- **Compras** chegam pelo webhook da Wiapy → `kpop-webhook` (integração "App de membros K-pop (Supabase)").
  Itens: `calendarios` (checkout 6b09b756), `photocards`, `agendas`, `kit-aulas` (order bumps ou checkouts avulsos
  NhAF-SmLFe R$ 12,90 · RfjtEuyP-z R$ 14,90 · Z3K3UhyyEN R$ 12,90, cupom KPOP30 = 30%).
- **Telas** (hash): `#inicio` (banner + 4 cards), `#calendarios` (imprimir e montar + grupos), `#g-<grupo>`,
  `#photocards` / `#agendas` / `#kit-aulas` (arquivos ou bloqueio com "Desbloquear"), `#app`, `#suporte`.
- **Suporte**: `kpop-suporte` grava em `kpop_suporte`; a resposta escrita em `resposta` aparece no app.
- **App + notificações**: `sw.js` + `manifest.json`. Ao entrar, o app oferece "Ative as notificações e ganhe 30% OFF";
  ao permitir, inscreve em `kpop-push` (tabela `kpop_push`) e mostra o cupom KPOP30.
  pg_cron `kpop-push-promo` dispara às 12h e 19h (Brasília) uma promoção de um extra que a pessoa ainda não tem.
- Conteúdo dos extras: CDN da Wiapy (links em `entregaveis/checkout-calendarios-kpop/wiapy/bumps/links-conteudo.json`).
- Teste local: `node servidor.cjs` → http://localhost:4280 com `teste@kpop.com` (só o pack) ou `tudo@kpop.com`.
- Fontes das funções em `supabase/functions/`.
