"use server";

import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";
import { createUnsubscribeToken } from "@/lib/unsubscribeAuth";
import { INQUIRIES_PER_DAY } from "@/lib/finder/inquiry";

/** One email, on the owner's press, to an address not written to before and not unsubscribed. */
export async function sendInquiry(to: string, subject: string, body: string): Promise<{ ok: boolean; message: string }> {
  await requireAdminAction();
  const email = to.trim().toLowerCase();
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) return { ok: false, message: "That is not an email address." };
  if (!subject.trim() || !body.trim()) return { ok: false, message: "Write a subject and a message." };

  const supabase = getSupabaseAdminClient();
  const { data: stopped } = await supabase.from("email_unsubscribes").select("email").eq("email", email).maybeSingle();
  if (stopped) return { ok: false, message: "This address asked not to be emailed." };
  const { data: today } = await supabase.from("company_inquiries").select("email").gte("sent_at", new Date(Date.now() - 86_400_000).toISOString());
  if ((today?.length ?? 0) >= INQUIRIES_PER_DAY) return { ok: false, message: `The limit of ${INQUIRIES_PER_DAY} a day is reached. More can go tomorrow.` };

  // Written down first: a second press, or two at once, cannot send twice.
  const { error } = await supabase.from("company_inquiries").insert({ email, subject: subject.trim().slice(0, 200) });
  if (error) return { ok: false, message: error.code === "23505" ? "Already written to this address." : error.message };

  const token = createUnsubscribeToken(email);
  const url = token ? `https://theuniquechoice.com/unsubscribe?token=${encodeURIComponent(token)}` : null;
  const text = url ? `${body.trim()}\n\nNot interested? ${url}` : `${body.trim()}\n\nNot interested? Just reply and say so.`;
  const sent = await sendEmail({ to: email, subject: subject.trim().slice(0, 200), html: replyHtml(text), text, headers: url ? { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined });
  if (!sent.ok) {
    await supabase.from("company_inquiries").delete().eq("email", email);
    return { ok: false, message: sent.message };
  }
  return { ok: true, message: `Sent to ${email}.` };
}
