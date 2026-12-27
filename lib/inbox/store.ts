/** The inbox tables, and reading the mailbox. Server only, and not a server action. */
import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { unseal } from "@/lib/secretBox";
import type { InboxSettings, NewMessage } from "@/lib/inbox/types";

export async function inboxSettings(): Promise<InboxSettings> {
  const { data } = await getSupabaseAdminClient().from("inbox_settings").select("*").eq("id", "default").maybeSingle();
  const row = (data ?? {}) as Partial<InboxSettings>;
  return { imap_user: row.imap_user ?? "", imap_password: unseal(row.imap_password), meta_verify_token: unseal(row.meta_verify_token), meta_app_secret: unseal(row.meta_app_secret), meta_page_token: unseal(row.meta_page_token), whatsapp_token: unseal(row.whatsapp_token), whatsapp_phone_id: row.whatsapp_phone_id ?? "", whatsapp_template: row.whatsapp_template ?? "", instagram_id: row.instagram_id ?? "", google_client_id: row.google_client_id ?? "", google_client_secret: unseal(row.google_client_secret) };
}

/** Saves what is new. A message already stored is left as it is, read mark and all. */
export async function saveMessages(messages: NewMessage[]): Promise<number> {
  if (!messages.length) return 0;
  const { data, error } = await getSupabaseAdminClient().from("inbox_messages").upsert(messages, { onConflict: "external_id", ignoreDuplicates: true }).select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}

function failedSenderCheck(header: unknown): boolean {
  const results = JSON.stringify(header ?? "").toLowerCase();
  return !results.includes("dmarc=pass") && /(dmarc|spf|dkim)=(fail|softfail)/.test(results);
}

/** The last two weeks of the mailbox. Reading this way does not mark anything as read there. */
export async function fetchMail(): Promise<{ added: number; problem?: string }> {
  const settings = await inboxSettings();
  if (!settings.imap_user || !settings.imap_password) return { added: 0, problem: "Add the mailbox address and password first." };
  const client = new ImapFlow({ host: "imap.hostinger.com", port: 993, secure: true, auth: { user: settings.imap_user, pass: settings.imap_password }, logger: false, socketTimeout: 30_000 });
  const messages: NewMessage[] = [];
  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX", { readOnly: true });
    try {
      const found = (await client.search({ since: new Date(Date.now() - 14 * 86_400_000) }, { uid: true })) || [];
      const uids = found.slice(-50);
      if (uids.length) {
        for await (const item of client.fetch(uids, { source: { maxLength: 200_000 }, internalDate: true }, { uid: true })) {
          if (!item.source) continue;
          const mail = await simpleParser(item.source);
          const from = mail.from?.value[0];
          if (!from?.address) continue;
          messages.push({
            channel: "email",
            thread: from.address.toLowerCase(),
            // Anyone can write any sender on an email. Say so when the mail server's own check failed.
            sender_name: `${failedSenderCheck(mail.headers.get("authentication-results")) ? "Sender not verified: " : ""}${from.name || from.address}`,
            direction: "in",
            subject: (mail.subject ?? "").slice(0, 200),
            // Plain text only: an email's HTML is never shown in the admin.
            body: (mail.text ?? "").trim().slice(0, 4000) || "[no text]",
            external_id: `email:${mail.messageId ?? `${settings.imap_user}:${item.uid}`}`,
            created_at: new Date(mail.date ?? item.internalDate ?? Date.now()).toISOString(),
          });
        }
      }
    } finally {
      lock.release();
    }
    await client.logout();
  } catch {
    client.close();
    return { added: 0, problem: "The mailbox could not be opened. Check the address and password." };
  }
  return { added: await saveMessages(messages) };
}
