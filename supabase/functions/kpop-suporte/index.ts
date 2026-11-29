// Suporte do app de membros K-pop (29/11/2026). Só quem comprou abre chamado.
//   POST {"acao":"enviar","email","assunto","mensagem"} -> {ok:true}
//   POST {"acao":"listar","email"} -> {chamados:[{id, assunto, mensagem, resposta, criado_em, respondido_em}]}
// A resposta é escrita em kpop_suporte.resposta (e respondido_em) e aparece no app.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey",
};
const resp = (b: unknown, s = 200) => Response.json(b, { status: s, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  let c: any = {};
  try { c = await req.json(); } catch { /* vazio */ }
  const email = String(c.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return resp({ erro: "email invalido" }, 400);
  const { data: compra } = await db.from("kpop_compras").select("item").eq("email", email).eq("status", "paid").limit(1);
  if (!compra || !compra.length) return resp({ erro: "sem compra" }, 403);

  if (c.acao === "enviar") {
    const assunto = String(c.assunto || "").trim().slice(0, 120);
    const mensagem = String(c.mensagem || "").trim().slice(0, 3000);
    if (!assunto || mensagem.length < 3) return resp({ erro: "preencha o assunto e a mensagem" }, 400);
    // freio: no máximo 5 chamados por e-mail em 24 h
    const desde = new Date(Date.now() - 864e5).toISOString();
    const { count } = await db.from("kpop_suporte").select("id", { count: "exact", head: true }).eq("email", email).gte("criado_em", desde);
    if ((count || 0) >= 5) return resp({ erro: "limite de chamados por hoje" }, 429);
    const { error } = await db.from("kpop_suporte").insert({ email, assunto, mensagem });
    return error ? resp({ erro: "falha" }, 500) : resp({ ok: true });
  }
  const { data, error } = await db.from("kpop_suporte")
    .select("id, assunto, mensagem, resposta, criado_em, respondido_em").eq("email", email).order("criado_em", { ascending: false }).limit(30);
  return error ? resp({ erro: "falha" }, 500) : resp({ chamados: data || [] });
});
