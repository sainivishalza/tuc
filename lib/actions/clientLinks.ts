"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { verifyClientToken } from "@/lib/clientLinks";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";

async function slowDown(key: string): Promise<boolean> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  if (!(await checkRateLimit(`${key}:${ip}`)).allowed) return true;
  await recordFailedAttempt(`${key}:${ip}`, { maxAttempts: 10, windowMs: 15 * 60_000 });
  return false;
}

export async function answerQuote(token: string, answer: "accepted" | "changes", note: string): Promise<{ ok: boolean; message: string }> {
  const id = verifyClientToken("quote", token);
  if (!id || (answer !== "accepted" && answer !== "changes")) return { ok: false, message: "This link is no longer valid." };
  if (answer === "changes" && !note.trim()) return { ok: false, message: "Tell us what to change." };
  if (await slowDown("quote-answer")) return { ok: false, message: "Too many tries. Please wait a few minutes." };

  const supabase = getSupabaseAdminClient();
  const { data: quote } = await supabase.from("quote_requests").select("name, email, product").eq("id", id).maybeSingle();
  if (!quote) return { ok: false, message: "This link is no longer valid." };
  const { error } = await supabase.from("quote_responses").upsert({ quote_request_id: id, answer, note: note.trim().slice(0, 1000), answered_at: new Date().toISOString() });
  if (error) return { ok: false, message: "Something went wrong. Please try again." };

  // Tell the owner; a failed notice must not lose the customer's answer.
  if (process.env.LEAD_NOTIFICATION_EMAIL) {
    const text = `${quote.name} (${quote.email}) ${answer === "accepted" ? "accepted the quote" : "asked for a change to the quote"} for ${quote.product ?? "their request"}.\n\n${note.trim()}`;
    await sendEmail({ to: process.env.LEAD_NOTIFICATION_EMAIL, subject: answer === "accepted" ? "Quote accepted" : "Quote change requested", html: replyHtml(text), text, replyTo: quote.email }).catch(() => undefined);
  }
  revalidatePath("/admin/deals");
  return { ok: true, message: answer === "accepted" ? "Thank you. We will contact you about the next step." : "Thank you. We will send you a new quote." };
}

export async function submitReview(token: string, input: { quote: string; rating: number; company: string }): Promise<{ ok: boolean; message: string }> {
  const id = verifyClientToken("review", token);
  if (!id) return { ok: false, message: "This link is no longer valid." };
  const text = input.quote.trim().slice(0, 600);
  const rating = Math.trunc(Number(input.rating));
  if (text.length < 10 || !(rating >= 1 && rating <= 5)) return { ok: false, message: "Choose a rating and write a sentence or two." };
  if (await slowDown("review")) return { ok: false, message: "Too many tries. Please wait a few minutes." };

  const supabase = getSupabaseAdminClient();
  const { data: deal } = await supabase.from("quote_requests").select("name").eq("id", id).maybeSingle();
  if (!deal) return { ok: false, message: "This link is no longer valid." };
  // Waits for the owner's approval before it appears on the site.
  const { error } = await supabase.from("testimonials").insert({ quote_request_id: id, name: deal.name, company: input.company.trim().slice(0, 100) || null, quote: text, rating, locale: "en", status: "pending" });
  if (error) return { ok: false, message: error.code === "23505" ? "You have already sent a review. Thank you." : "Something went wrong. Please try again." };
  revalidatePath("/admin/testimonials");
  return { ok: true, message: "Thank you for your review." };
}
