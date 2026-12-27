"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";
import { source, writeDraft, type ReplyKind } from "@/lib/ai/replySource";

export type { ReplyKind };

export async function draftReply(kind: ReplyKind, id: string): Promise<{ to: string; subject: string; body: string; writtenBy: string } | { error: string }> {
  await requireAdminAction();
  const request = await source(kind, id);
  if (!request?.email) return { error: "This request has no email address." };
  return writeDraft(request);
}

export async function sendReply(kind: ReplyKind, id: string, subject: string, body: string): Promise<{ ok: boolean; message: string }> {
  await requireAdminAction();
  const request = await source(kind, id);
  if (!request?.email) return { ok: false, message: "This request has no email address." };
  if (!subject.trim() || !body.trim()) return { ok: false, message: "Write a subject and a message." };
  const sent = await sendEmail({ to: request.email, subject: subject.trim().slice(0, 150), html: replyHtml(body), text: body.trim() });
  if (!sent.ok) return { ok: false, message: sent.message };
  if (kind === "quote") {
    await getSupabaseAdminClient().from("quote_requests").update({ status: "contacted" }).eq("id", id).eq("status", "new");
    revalidatePath("/admin/quote-requests");
  }
  return { ok: true, message: `Sent to ${request.email}.` };
}
