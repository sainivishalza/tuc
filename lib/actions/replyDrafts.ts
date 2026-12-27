"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { askAi } from "@/lib/ai/store";
import { PLAIN_REPLY, frameReply, replyHtml, replyMessages } from "@/lib/ai/replyDraft";

export type ReplyKind = "quote" | "sourcing";

interface Source {
  name: string;
  email: string;
  subject: string;
  asked: string[];
}

/** The address and facts are always read here from the saved request, never taken from the browser. */
async function source(kind: ReplyKind, id: string): Promise<Source | null> {
  const supabase = getSupabaseAdminClient();
  const line = (label: string, value: unknown) => (value ? [`${label}: ${String(value)}`] : []);
  if (kind === "quote") {
    const { data } = await supabase.from("quote_requests").select("*").eq("id", id).maybeSingle();
    if (!data) return null;
    const items = (data.items ?? []) as { product?: string; quantity?: string; notes?: string }[];
    return {
      name: data.name,
      email: data.email,
      subject: "Your quote request",
      asked: [...line("Product", data.product), ...line("Quantity", data.quantity), ...line("Timeline", data.timeline), ...line("Message", data.message), ...items.map((i) => `Item: ${[i.product, i.quantity, i.notes].filter(Boolean).join(", ")}`)],
    };
  }
  const { data } = await supabase.from("sourcing_requests").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return {
    name: data.customer_name,
    email: data.customer_email,
    subject: `Your sourcing request: ${data.title}`,
    asked: [...line("Title", data.title), ...line("Description", data.description), ...line("Quantity", data.quantity), ...line("Budget", data.budget_range), ...line("Timeline", data.timeline), ...line("Destination", data.destination_country)],
  };
}

export async function draftReply(kind: ReplyKind, id: string): Promise<{ to: string; subject: string; body: string; writtenBy: string } | { error: string }> {
  await requireAdminAction();
  const request = await source(kind, id);
  if (!request?.email) return { error: "This request has no email address." };
  const answer = await askAi(replyMessages({ customer: request.name, asked: request.asked }));
  return { to: request.email, subject: request.subject, body: frameReply(request.name, answer?.text ?? PLAIN_REPLY), writtenBy: answer?.provider ?? "No AI service answered: this is the standard text." };
}

export async function sendReply(kind: ReplyKind, id: string, subject: string, body: string): Promise<{ ok: boolean; message: string }> {
  await requireAdminAction();
  const request = await source(kind, id);
  if (!request?.email) return { ok: false, message: "This request has no email address." };
  if (!subject.trim() || !body.trim()) return { ok: false, message: "Write a subject and a message." };
  const sent = await sendEmail({ to: request.email, subject: subject.trim().slice(0, 150), html: replyHtml(body), text: body.trim(), replyTo: process.env.LEAD_NOTIFICATION_EMAIL });
  if (!sent.ok) return { ok: false, message: sent.message };
  if (kind === "quote") {
    await getSupabaseAdminClient().from("quote_requests").update({ status: "contacted" }).eq("id", id).eq("status", "new");
    revalidatePath("/admin/quote-requests");
  }
  return { ok: true, message: `Sent to ${request.email}.` };
}
