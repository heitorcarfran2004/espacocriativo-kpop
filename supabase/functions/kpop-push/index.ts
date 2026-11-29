// Notificações (web push) do app de membros K-pop (29/11/2026).
//   POST {"acao":"chave"}                               -> {publica} (applicationServerKey, base64url)
//   POST {"acao":"inscrever","email","sub":{endpoint,keys:{p256dh,auth}}} -> {ok, cupom} (cupom de 30% de uso único, um por e-mail: kpop_cupom_para)
//   POST {"acao":"cancelar","endpoint"}                 -> {ok}
//   POST {"acao":"disparar","token"}                    -> promoção do dia para cada inscrito (pg_cron, 2x por dia)
//   POST {"acao":"teste","token","endpoint"?}           -> manda uma notificação de teste
// As chaves VAPID são geradas na 1ª chamada e ficam em kpop_config (só a service role lê).
import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.3.0";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey",
};
const resp = (b: unknown, s = 200) => Response.json(b, { status: s, headers: CORS });
const APP = "https://espacocriativo-kpop.vercel.app/";

// promoções dos itens que a pessoa ainda não tem (o app abre na área do item, com o botão de desbloquear)
const PROMOS: Record<string, { title: string; body: string }[]> = {
  photocards: [
    { title: "📸 Photocards com 30% OFF", body: "Seu bias em photocard no tamanho oficial. Use o seu cupom de 30% (aba App) e desbloqueie hoje." },
    { title: "💜 Coleção de photocards liberada", body: "58 folhas prontas para imprimir e montar o seu binder. Seu cupom de 30% está na aba App." },
  ],
  agendas: [
    { title: "📒 Agendas K-pop 2027 com 30% OFF", body: "Agenda do BTS, Stray Kids e Guerreiras do K-pop para imprimir. Seu cupom de 30% está na aba App." },
    { title: "🗓️ Organize 2027 com o seu grupo", body: "Agendas e planner prontos para imprimir. Use o seu cupom e pague 30% menos." },
  ],
  "kit-aulas": [
    { title: "🎒 Volta às aulas com o seu bias", body: "Capas de caderno, etiquetas e marca-páginas K-pop. Seu cupom de 30% está na aba App." },
    { title: "✏️ Kit escolar K-pop com 30% OFF", body: "Deixe o material da escola com a cara do seu grupo. Use o seu cupom de 30% (aba App)." },
  ],
};

async function config(chave: string) {
  const { data } = await db.from("kpop_config").select("valor").eq("chave", chave).maybeSingle();
  return data?.valor as string | undefined;
}
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let servidor: webpush.ApplicationServer | null = null;
let publica = "";
async function appServer() {
  if (servidor) return servidor;
  let salvo = await config("vapid");
  if (!salvo) {
    const novas = await webpush.generateVapidKeys({ extractable: true });
    salvo = JSON.stringify(await webpush.exportVapidKeys(novas));
    await db.from("kpop_config").upsert({ chave: "vapid", valor: salvo });
  }
  const chaves = await webpush.importVapidKeys(JSON.parse(salvo), { extractable: false });
  publica = b64url(await crypto.subtle.exportKey("raw", chaves.publicKey));
  servidor = await webpush.ApplicationServer.new({ contactInformation: "mailto:suportedigitalht@gmail.com", vapidKeys: chaves });
  return servidor;
}

async function enviar(linha: any, msg: { title: string; body: string; url: string }) {
  const srv = await appServer();
  try {
    await srv.subscribe({ endpoint: linha.endpoint, keys: { p256dh: linha.p256dh, auth: linha.auth } })
      .pushTextMessage(JSON.stringify(msg), { ttl: 86400 });
    await db.from("kpop_push").update({ ultimo_envio: new Date().toISOString() }).eq("endpoint", linha.endpoint);
    return "ok";
  } catch (e: any) {
    const st = e?.response?.status;
    if (st === 404 || st === 410) await db.from("kpop_push").update({ ativo: false }).eq("endpoint", linha.endpoint);
    return "erro " + (st || String(e).slice(0, 80));
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  let c: any = {};
  try { c = await req.json(); } catch { /* vazio */ }

  if (c.acao === "chave") { await appServer(); return resp({ publica }); }

  if (c.acao === "inscrever") {
    const s = c.sub || {};
    if (!s.endpoint || !s.keys?.p256dh || !s.keys?.auth || !/^https:\/\//.test(s.endpoint)) return resp({ erro: "inscricao invalida" }, 400);
    const email = String(c.email || "").trim().toLowerCase() || null;
    const { error } = await db.from("kpop_push").upsert({ endpoint: s.endpoint, email, p256dh: s.keys.p256dh, auth: s.keys.auth, ativo: true });
    if (error) return resp({ erro: "falha" }, 500);
    // cupom de uso único: só para quem comprou (o e-mail do login); o mesmo e-mail recebe sempre o mesmo código
    let cupom: string | null = null;
    if (email) {
      const { data: compra } = await db.from("kpop_compras").select("item").eq("email", email).eq("status", "paid").limit(1);
      if (compra && compra.length) { const { data } = await db.rpc("kpop_cupom_para", { p_email: email }); cupom = (data as string) || null; }
    }
    return resp({ ok: true, cupom });
  }

  if (c.acao === "cancelar") {
    if (c.endpoint) await db.from("kpop_push").update({ ativo: false }).eq("endpoint", String(c.endpoint));
    return resp({ ok: true });
  }

  // daqui para baixo só com o token do cron
  if (!c.token || c.token !== await config("cron_token")) return resp({ erro: "token" }, 401);

  if (c.acao === "teste") {
    let q = db.from("kpop_push").select("*").eq("ativo", true);
    if (c.endpoint) q = q.eq("endpoint", c.endpoint);
    const { data } = await q.limit(5);
    const r = [];
    for (const l of data || []) r.push(await enviar(l, { title: "💜 Teste do app K-pop", body: "As notificações estão funcionando.", url: APP }));
    return resp({ enviados: r });
  }

  if (c.acao === "disparar") {
    const { data: inscritos } = await db.from("kpop_push").select("*").eq("ativo", true);
    const agora = new Date();
    const giro = agora.getUTCDate() * 2 + (agora.getUTCHours() >= 18 ? 1 : 0); // muda a cada disparo
    const res: Record<string, number> = { ok: 0, erro: 0, pulado: 0 };
    for (const l of inscritos || []) {
      let tem: string[] = [];
      if (l.email) {
        const { data } = await db.from("kpop_compras").select("item").eq("email", l.email).eq("status", "paid");
        tem = (data || []).map((x: any) => x.item);
      }
      const falta = Object.keys(PROMOS).filter((i) => !tem.includes(i));
      if (!falta.length) { res.pulado++; continue; }
      const item = falta[giro % falta.length];
      const lista = PROMOS[item];
      const p = lista[Math.floor(giro / falta.length) % lista.length];
      const r = await enviar(l, { title: p.title, body: p.body, url: APP + "#" + item });
      await db.from("kpop_push_envios").insert({ endpoint: l.endpoint, item, resultado: r });
      res[r === "ok" ? "ok" : "erro"]++;
    }
    return resp(res);
  }
  return resp({ erro: "acao" }, 400);
});
