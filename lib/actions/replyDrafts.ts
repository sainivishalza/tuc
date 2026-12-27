"use server";

import { revalidatePath } from "next/cache";
import { requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";
import { saveMessages } from "@/lib/inbox/store";
import { source, writeDraft, type ReplyKind } from "@/lib/ai/replySource";

export type { ReplyKind };

export async function draftReply(kind: ReplyKind, id: string): Promise<{ to: string; name: string; subject: string; body: string; writtenBy: string } | { error: string }> {
  await requireStaffAction();
  const request = await source(kind, id);
  if (!request?.email) return { error: "This request has no email address." };
  return writeDraft(request);
}

export async function sendReply(kind: ReplyKind, id: string, subject: string, body: string): Promise<{ ok: boolean; message: string }> {
  await requireStaffAction();
  const request = await source(kind, id);
  if (!request?.email) return { ok: false, message: "This request has no email address." };
  if (!subject.trim() || !body.trim()) return { ok: false, message: "Write a subject and a message." };
  const sent = await sendEmail({ to: request.email, subject: subject.trim().slice(0, 150), html: replyHtml(body), text: body.trim() });
  if (!sent.ok) return { ok: false, message: sent.message };
  // Kept with the conversation, so the team sees who was already answered. The email is out, so a failure here changes nothing.
  await saveMessages([{ channel: "email", thread: request.email.toLowerCase(), sender_name: request.name, direction: "out", subject: subject.trim().slice(0, 200), body: body.trim().slice(0, 4000), external_id: `out:${crypto.randomUUID()}`, created_at: new Date().toISOString() }]).catch(() => 0);
  if (kind === "quote") {
    await getSupabaseAdminClient().from("quote_requests").update({ status: "contacted" }).eq("id", id).eq("status", "new");
    revalidatePath("/admin/quote-requests");
  }
  return { ok: true, message: `Sent to ${request.email}.` };
}
