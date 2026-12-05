// Webhook da Wiapy do Pack de Calendários K-pop 2027 (29/11/2026).
// Grava em kpop_compras o que cada e-mail comprou. Formato: help.wiapy.com/pt-br/article/webhook-jtggmu/
//   payment.status  paid | unpaid | credit_card_declined | refunded | chargedback
//   customer.email, checkout.id, checkout.orderbump[] (só os order bumps comprados)
// O token cadastrado na Wiapy chega no header Authorization e é conferido contra kpop_config.wiapy_token.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// checkout do pack: as duas ofertas (R$ 17,90 Obq5S5FvEqD_ e back R$ 9,90 G6awZ-xeS) liberam o pack
const CHECKOUT = "6b09b756f3f790ea29d82ba3";
// checkout próprio do Super Kit Dorama 2027 (05/12): R$ 17,90 4hx--U0V6rT e back R$ 9,90 JvHdrDStB1 liberam o kit
const DORAMA = "6b149159fb6a0fc44c7770f4";
// checkout principal -> item que ele libera (os bumps de cada um saem do mapa BUMPS)
const PRINCIPAIS: Record<string, string> = { [CHECKOUT]: "calendarios", [DORAMA]: "dorama" };
// order bump (id do bump e, por garantia, id do conteúdo entregável) -> item
const BUMPS: Record<string, string> = {
  "6b0bb0d3e49aece262402ddd": "photocards", "6b0bb0cd2dd5c3d217417ea2": "photocards",
  "6b0bb0d7a5252771b0010c1a": "agendas", "6b0bb0cd2dd5c3d217417eb7": "agendas",
  "6b0bb0dda5252771b0010de6": "kit-aulas", "6b0bb0cd7913384a3720a699": "kit-aulas",
  // bump do checkout do Dorama (05/12): +50 Calendários K-pop 2027 (entregável = o pack K-pop)
  "6b149153fb6a0fc44c776f61": "calendarios",
  // 6b0bb2117913384a3720b615 e 6b1491531d5a3298cc412d86 = Entrega Imediata no WhatsApp: não liberam nada
};
// checkouts avulsos do botão "Desbloquear" do app (29/11, cupom KPOP30)
const AVULSOS: Record<string, string> = {
  "6b0c6371e49aece26259f7f5": "photocards", // pay.wiapy.com/NhAF-SmLFe  R$ 12,90
  "6b0c63722dd5c3d21759a100": "agendas",    // pay.wiapy.com/RfjtEuyP-z  R$ 14,90
  "6b0c63727913384a3739dbf9": "kit-aulas",  // pay.wiapy.com/Z3K3UhyyEN  R$ 12,90
  // upsell externo do pack (30/11): espacocriativo-kpopupsell.vercel.app -> /dows
  "6b0d1d3e2dd5c3d21773f385": "dorama",     // Super Kit Dorama R$ 19,90 (upsell)
  "6b0d1d3fe49aece262753ca3": "dorama",     // Super Kit Dorama R$ 9,90 (downsell)
};
const STATUS: Record<string, string> = {
  paid: "paid", approved: "paid", refunded: "refunded", chargedback: "chargeback", chargeback: "chargeback",
};

export function itensDoPagamento(corpo: any): { item: string; origem: string }[] {
  const ck = corpo?.checkout?.id || corpo?.checkout?._id;
  if (AVULSOS[ck]) return [{ item: AVULSOS[ck], origem: ck }];
  if (!PRINCIPAIS[ck]) {
    // upsell: por garantia, se o id do upsell aparecer em outro campo do corpo (produto, oferta), também libera
    const txt = JSON.stringify(corpo || {});
    const up = ["6b0d1d3e2dd5c3d21773f385", "6b0d1d3fe49aece262753ca3"].find((id) => txt.includes(id));
    return up ? [{ item: "dorama", origem: up }] : [];
  }
  const out = [{ item: PRINCIPAIS[ck], origem: ck }];
  const vistos = new Set<string>([PRINCIPAIS[ck]]);
  for (const b of corpo?.checkout?.orderbump || []) {
    const id = b?.id || b?._id || b;
    const item = BUMPS[id];
    if (!item || vistos.has(item)) continue;
    vistos.add(item);
    out.push({ item, origem: String(id) });
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const { data: cfg } = await db.from("kpop_config").select("valor").eq("chave", "wiapy_token").single();
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!cfg || token !== cfg.valor) return new Response("token invalido", { status: 401 });

  let corpo: any = null;
  try { corpo = await req.json(); } catch { return new Response("json invalido", { status: 400 }); }
  const itens = itensDoPagamento(corpo);
  const { data: ev } = await db.from("kpop_eventos").insert({ corpo: itens.length ? corpo : null }).select("id").single();
  const marcar = (r: string) => ev && db.from("kpop_eventos").update({ resultado: r }).eq("id", ev.id);

  const statusWiapy = corpo?.payment?.status || corpo?.status;
  const status = STATUS[statusWiapy];
  if (!status) { await marcar("ignorado: " + statusWiapy); return new Response("ok"); }
  const email = String(corpo?.customer?.email || "").trim().toLowerCase();
  const pagamento = corpo?.payment?.id || corpo?.payment?._id;
  if (!email || !pagamento) { await marcar("sem email ou pagamento"); return new Response("ok"); }
  if (!itens.length) { await marcar("outro checkout: " + (corpo?.checkout?.id || "?")); return new Response("ok"); }

  const linhas = itens.map((it) => ({
    email, nome: corpo?.customer?.name || null, item: it.item, origem: it.origem,
    telefone: corpo?.customer?.mobile_phone || corpo?.customer?.phone || null,
    pagamento_id: String(pagamento), status, valor: corpo?.payment?.amount ?? null,
    fonte: "webhook", atualizado_em: new Date().toISOString(),
  }));
  const { error } = await db.from("kpop_compras").upsert(linhas, { onConflict: "pagamento_id,item" });
  await marcar(error ? "erro: " + error.message : status + ": " + itens.map((i) => i.item).join(","));
  return new Response(error ? "erro" : "ok", { status: error ? 500 : 200 });
});
