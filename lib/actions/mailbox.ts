"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { logChange } from "@/lib/adminLog";
import * as mailbox from "@/lib/inbox/mailbox";
import type { Edits, Folder, MailDetail, MailSummary, SendResult } from "@/lib/inbox/mailbox";

const folderName = (folder: Folder): Folder => (folder === "sent" ? "sent" : "drafts");
const why = (err: unknown) => (err instanceof Error ? err.message : "The mailbox could not be read.");

export async function listMail(folder: Folder): Promise<{ mail?: MailSummary[]; error?: string }> {
  await requireAdminAction();
  try {
    return { mail: await mailbox.listMail(folderName(folder)) };
  } catch (err) {
    return { error: why(err) };
  }
}

export async function openMail(folder: Folder, uid: number): Promise<{ mail?: MailDetail; error?: string }> {
  await requireAdminAction();
  try {
    const mail = await mailbox.readMail(folderName(folder), Math.trunc(uid));
    return mail ? { mail } : { error: "That message is no longer there." };
  } catch (err) {
    return { error: why(err) };
  }
}

export async function sendDraft(uid: number, edits: Edits): Promise<SendResult> {
  await requireAdminAction();
  try {
    const result = await mailbox.sendDraft(Math.trunc(uid), { to: String(edits.to), subject: String(edits.subject), body: String(edits.body) });
    if (result.ok) await logChange("Sent an email from Drafts", String(edits.to));
    revalidatePath("/admin/inbox/mail");
    return result;
  } catch (err) {
    return { ok: false, message: why(err) };
  }
}
