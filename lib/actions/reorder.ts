"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { requirePortalEmail } from "@/lib/portalAuth";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { notifyNewQuoteRequest } from "@/lib/notify";
import { getPortalQuoteRequests } from "@/lib/actions/portal";

/** The same request again, as a new one. The old price is not carried over: the team quotes afresh. */
export async function orderAgain(quoteId: string): Promise<{ ok: boolean; message: string }> {
  const email = await requirePortalEmail();
  const old = (await getPortalQuoteRequests(email)).find((q) => q.id === quoteId);
  if (!old || old.status !== "closed") return { ok: false, message: "This order cannot be repeated here." };
  if (!(await checkRateLimit(`reorder:${email}`)).allowed) return { ok: false, message: "You already asked. Our team will write to you." };
  await recordFailedAttempt(`reorder:${email}`, { maxAttempts: 5, windowMs: 24 * 60 * 60_000 });
  const row = { name: old.name, email: old.email, whatsapp: old.whatsapp, product: old.product, quantity: old.quantity, timeline: null, message: `Order again: the same as the request of ${old.created_at.slice(0, 10)}.` };
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("quote_requests").insert({ ...row, items: old.items });
  if (error) return { ok: false, message: "Something went wrong. Please try again." };
  await supabase.from("tasks").insert({ title: `${old.name} wants to order again`, person: old.email, link: "/admin/deals", source: "reorder", due_on: new Date().toISOString().slice(0, 10) });
  await notifyNewQuoteRequest(row);
  revalidatePath("/portal");
  return { ok: true, message: "Thank you. We will send you a new quote." };
}
