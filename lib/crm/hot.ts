/** Telling the owner about a buyer who looks ready. A task always; an email only when that switch is on. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { flagOn } from "@/lib/flagStore";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";

export async function hotBuyer(buyer: { name: string; email: string }, what: string): Promise<void> {
  try {
    const title = `Hot buyer: ${buyer.name} ${what}`.slice(0, 200);
    await getSupabaseAdminClient().from("tasks").insert({ title, person: buyer.email, link: "/admin/deals", source: "hot", due_on: new Date().toISOString().slice(0, 10) });
    const to = process.env.LEAD_NOTIFICATION_EMAIL;
    if (!to || !(await flagOn("hotBuyers"))) return;
    const text = `${buyer.name} (${buyer.email}) ${what}.\n\nOpen Admin, Deals to answer.`;
    await sendEmail({ to, subject: title, html: replyHtml(text), text, replyTo: buyer.email });
  } catch (err) {
    console.error("[hot-buyer]", err instanceof Error ? err.message : err);
  }
}

/** Notes the first time a customer opens their quote. */
export async function quoteOpened(id: string): Promise<void> {
  const { data } = await getSupabaseAdminClient().from("quote_requests").update({ quote_opened_at: new Date().toISOString() }).eq("id", id).is("quote_opened_at", null).select("name, email").maybeSingle();
  if (data) await hotBuyer({ name: data.name, email: data.email }, "opened the quote");
}
