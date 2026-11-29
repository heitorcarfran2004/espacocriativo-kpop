# Calendários K-pop 2027 — área de acesso (app de membros)

Login pelo e-mail da compra. A Edge Function `kpop-acesso` (Supabase `pdsnjmdgvwfomuvbjtiw`) lê `kpop_compras`,
gravada pelo webhook da Wiapy `kpop-webhook` (integração "App de membros K-pop (Supabase)", só no checkout 6b09b756…).
Itens: `calendarios` (pack + bônus), `photocards`, `agendas`, `kit-aulas` (order bumps; WhatsApp não libera nada).

- `pdf/<grupo>-<estilo>.pdf`: os 55 PDFs (10 grupos + Guerreiras × 5 estilos) + `como-imprimir-e-cavalete.pdf`.
- `img/`: miniaturas da 1ª página (pdftoppm 45 dpi → webp 360 px) e capas dos bumps.
- Login de teste só em localhost: `teste@kpop.com` (só o pack) e `tudo@kpop.com` (pack + 3 extras).
- Deploy: push na main do repo heitorcarfran2004/espacocriativo-kpop (a Vercel publica em https://espacocriativo-kpop.vercel.app).
