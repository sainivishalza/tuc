/** Once a day: write to people whose alert has news. Does nothing while the switch is off. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { flagOn } from "@/lib/flagStore";
import { getPublicProducts } from "@/lib/actions/supplierProducts";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";
import { createClientToken } from "@/lib/clientLinks";
import { droppedPrice, lowest, newMatches, type ProductAlert } from "@/lib/alerts/match";
import { alertText } from "@/lib/alerts/text";

const SITE = "https://theuniquechoice.com";
/** The stop link must keep working for as long as the emails do. */
export const alertLink = (id: string) => `${SITE}/alerts?token=${createClientToken("alert", id, Date.now(), 3650) ?? ""}`;

export async function runAlerts(): Promise<number> {
  if (!(await flagOn("alerts"))) return 0;
  const supabase = getSupabaseAdminClient();
  const [{ data }, products] = await Promise.all([supabase.from("product_alerts").select("*").not("confirmed_at", "is", null).limit(2000), getPublicProducts()]);
  let sent = 0;
  for (const alert of (data ?? []) as ProductAlert[]) {
    const t = alertText(alert.locale);
    const now = new Date().toISOString();
    const product = products.find((p) => p.id === alert.product_id);
    const found = alert.kind === "search" ? newMatches(alert, products).slice(0, 10) : [];
    const price = alert.kind === "price" ? droppedPrice(alert, product) : null;
    const lines = found.length ? found.map((p) => `${p.title}\n${SITE}/${alert.locale}/products/${p.id}`) : price !== null && product ? [`${product.title}: $${alert.last_price} → $${price}\n${SITE}/${alert.locale}/products/${product.id}`] : [];
    if (lines.length) {
      const text = `${found.length ? t.search : t.price}\n\n${lines.join("\n\n")}\n\n${t.stop} ${alertLink(alert.id)}`;
      const result = await sendEmail({ to: alert.email, subject: found.length ? t.searchSubject : t.priceSubject, html: replyHtml(text), text });
      // Not sent: leave the alert as it was, so tomorrow tries again.
      if (!result.ok) continue;
      sent++;
    }
    await supabase.from("product_alerts").update({ checked_at: now, ...(product ? { last_price: lowest(product) } : {}) }).eq("id", alert.id);
  }
  return sent;
}
