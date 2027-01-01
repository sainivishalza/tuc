/** The mailbox's Drafts and Sent folders, and sending one draft. Server only, and not a server action. */
import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { inboxSettings } from "@/lib/inbox/store";

export type Folder = "drafts" | "sent";

export interface MailSummary {
  uid: number;
  to: string;
  subject: string;
  date: string;
  /** A draft that was already sent from here, or is being sent now. */
  sent: boolean;
}

export interface MailDetail extends MailSummary {
  from: string;
  cc: string;
  bcc: string;
  body: string;
  attachments: string[];
}

export interface Edits {
  to: string;
  subject: string;
  body: string;
}

export type SendResult = { ok: boolean; message: string };

/** The real servers, unless a test points both at this computer. */
function server(kind: "IMAP" | "SMTP") {
  const host = process.env[`MAIL_${kind}_HOST`];
  if (host === "127.0.0.1") return { host, port: Number(process.env[`MAIL_${kind}_PORT`]), secure: false };
  return kind === "IMAP" ? { host: "imap.hostinger.com", port: 993, secure: true } : { host: "smtp.hostinger.com", port: 465, secure: true };
}

const NOT_CONNECTED = "Add the mailbox address and password first (Inbox, Connections).";

async function withMailbox<T>(work: (client: ImapFlow, address: string, password: string) => Promise<T>): Promise<T> {
  const { imap_user, imap_password } = await inboxSettings();
  if (!imap_user || !imap_password) throw new Error(NOT_CONNECTED);
  const client = new ImapFlow({ ...server("IMAP"), auth: { user: imap_user, pass: imap_password }, logger: false, socketTimeout: 30_000 });
  try {
    await client.connect();
  } catch {
    client.close();
    throw new Error("The mailbox could not be opened. Check the address and password.");
  }
  try {
    const result = await work(client, imap_user, imap_password);
    await client.logout().catch(() => client.close());
    return result;
  } catch (err) {
    client.close();
    throw err;
  }
}

/** Mail servers name these folders differently, so ask which is which before falling back to the name. */
async function folderPath(client: ImapFlow, use: "\\Drafts" | "\\Sent" | "\\Trash"): Promise<string> {
  const folders = await client.list();
  const name = use.slice(1).toLowerCase();
  const found = folders.find((f) => f.specialUse === use) ?? folders.find((f) => f.name.toLowerCase() === name);
  if (!found) throw new Error(`This mailbox has no ${use.slice(1)} folder.`);
  return found.path;
}

const addresses = (list: { address?: string }[] | undefined) => (list ?? []).map((a) => a.address).filter(Boolean).join(", ");
const parsedAddresses = (field: ParsedMail["to"]) => addresses((Array.isArray(field) ? field : field ? [field] : []).flatMap((f) => f.value));

/** What marks one draft as the same draft, so it can never be sent twice. */
const draftKey = (messageId: string | undefined, address: string, validity: unknown, uid: number) => messageId || `${address}:${String(validity)}:${uid}`;

async function alreadySent(keys: string[]): Promise<Set<string>> {
  if (!keys.length) return new Set();
  const { data, error } = await getSupabaseAdminClient().from("mail_sends").select("message_id").in("message_id", keys);
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((row) => String(row.message_id)));
}

/** The newest 100 messages in a folder. Looking changes nothing in the mailbox. */
export async function listMail(folder: Folder): Promise<MailSummary[]> {
  return withMailbox(async (client, address) => {
    const path = await folderPath(client, folder === "drafts" ? "\\Drafts" : "\\Sent");
    const lock = await client.getMailboxLock(path, { readOnly: true });
    try {
      const found = (await client.search({ all: true }, { uid: true })) || [];
      const uids = found.slice(-100);
      if (!uids.length) return [];
      const validity = client.mailbox && client.mailbox.uidValidity;
      const rows: (MailSummary & { key: string })[] = [];
      for await (const item of client.fetch(uids, { envelope: true, internalDate: true }, { uid: true })) {
        rows.push({
          uid: item.uid,
          to: addresses(item.envelope?.to),
          subject: item.envelope?.subject ?? "",
          date: new Date(item.envelope?.date ?? item.internalDate ?? Date.now()).toISOString(),
          sent: false,
          key: draftKey(item.envelope?.messageId, address, validity, item.uid),
        });
      }
      const done = folder === "drafts" ? await alreadySent(rows.map((r) => r.key)) : new Set<string>();
      return rows.map(({ key, ...row }) => ({ ...row, sent: done.has(key) })).reverse();
    } finally {
      lock.release();
    }
  });
}

async function fetchOne(client: ImapFlow, uid: number): Promise<{ source: Buffer; mail: ParsedMail } | null> {
  const item = await client.fetchOne(String(uid), { source: true }, { uid: true });
  if (!item || !item.source) return null;
  return { source: item.source, mail: await simpleParser(item.source) };
}

export async function readMail(folder: Folder, uid: number): Promise<MailDetail | null> {
  return withMailbox(async (client, address) => {
    const path = await folderPath(client, folder === "drafts" ? "\\Drafts" : "\\Sent");
    const lock = await client.getMailboxLock(path, { readOnly: true });
    try {
      const found = await fetchOne(client, uid);
      if (!found) return null;
      const { mail } = found;
      const key = draftKey(mail.messageId, address, client.mailbox && client.mailbox.uidValidity, uid);
      return {
        uid,
        from: mail.from?.text ?? "",
        to: parsedAddresses(mail.to),
        cc: parsedAddresses(mail.cc),
        bcc: parsedAddresses(mail.bcc),
        subject: mail.subject ?? "",
        // Plain text only: an email's HTML is never shown in the admin.
        body: (mail.text ?? "").replace(/\r\n/g, "\n").trimEnd(),
        attachments: mail.attachments.map((a) => a.filename ?? "file"),
        date: (mail.date ?? new Date()).toISOString(),
        sent: folder === "drafts" && (await alreadySent([key])).has(key),
      };
    } finally {
      lock.release();
    }
  });
}

/** The draft as it was written, dated today. Only the header block is touched. */
function redated(source: Buffer): Buffer {
  const text = source.toString("latin1");
  const end = text.search(/\r?\n\r?\n/);
  const head = (end < 0 ? text : text.slice(0, end)).replace(/^Date:.*(\r?\n[ \t].*)*\r?\n?/gim, "");
  return Buffer.from(`Date: ${new Date().toUTCString().replace("GMT", "+0000")}\r\n${head}${end < 0 ? "" : text.slice(end)}`, "latin1");
}

const ONE_ADDRESS = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

/** Sends one draft to one person. Nothing else in the site calls this: only the Send button does. */
export async function sendDraft(uid: number, edits: Edits): Promise<SendResult> {
  const to = edits.to.trim();
  const subject = edits.subject.replace(/[\r\n]+/g, " ").trim().slice(0, 300);
  const body = edits.body.replace(/\r\n/g, "\n").trimEnd().slice(0, 50_000);
  if (!ONE_ADDRESS.test(to)) return { ok: false, message: "Write one email address in To." };
  if (!subject || !body) return { ok: false, message: "Write a subject and a message." };

  return withMailbox(async (client, address, password) => {
    const draftsPath = await folderPath(client, "\\Drafts");
    const sentPath = await folderPath(client, "\\Sent");
    const trashPath = await folderPath(client, "\\Trash");
    const db = getSupabaseAdminClient();

    let lock = await client.getMailboxLock(draftsPath);
    let messageId: string | undefined;
    let raw: Buffer;
    let key: string;
    try {
      const found = await fetchOne(client, uid);
      if (!found) return { ok: false, message: "This draft is no longer in Drafts. Check Sent." };
      const { mail, source } = found;
      if (parsedAddresses(mail.cc) || parsedAddresses(mail.bcc)) return { ok: false, message: "This draft has Cc or Bcc. Send it from webmail." };
      key = draftKey(mail.messageId, address, client.mailbox && client.mailbox.uidValidity, uid);
      messageId = mail.messageId;

      const unchanged = to === parsedAddresses(mail.to) && subject === (mail.subject ?? "").trim() && body === (mail.text ?? "").replace(/\r\n/g, "\n").trimEnd();
      if (unchanged) {
        raw = redated(source);
      } else {
        const from = mail.from?.value[0];
        raw = await new MailComposer({
          from: { name: from?.address?.toLowerCase() === address.toLowerCase() ? (from.name ?? "") : "", address },
          to,
          subject,
          text: body,
          messageId,
          inReplyTo: mail.inReplyTo,
          attachments: mail.attachments.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })),
        })
          .compile()
          .build();
      }
    } finally {
      lock.release();
    }

    // The claim comes before sending: a second press, tab or server process gets "already" and stops here.
    const claim = await db.from("mail_sends").insert({ message_id: key, recipient: to, subject });
    if (claim.error) {
      return { ok: false, message: claim.error.code === "23505" ? "This draft was already sent, or is being sent now. Check Sent." : "Could not start sending. Nothing was sent." };
    }

    const smtp = nodemailer.createTransport({ ...server("SMTP"), auth: { user: address, pass: password }, connectionTimeout: 20_000, socketTimeout: 60_000 });
    try {
      await smtp.sendMail({ envelope: { from: address, to: [to] }, raw });
    } catch (err) {
      // A break after the message was handed over may still have delivered it, so the claim stays.
      const { command, responseCode } = err as { command?: string; responseCode?: number };
      if (command === "DATA" && !responseCode) {
        return { ok: false, message: "The connection broke while sending, so it may have gone. Check webmail before writing again." };
      }
      await db.from("mail_sends").delete().eq("message_id", key);
      return { ok: false, message: "The mail server did not accept the message. Nothing was sent." };
    }

    // It has gone. From here on, trouble is only about tidying the folders, and the claim stops a second send.
    try {
      const sent = await client.getMailboxLock(sentPath);
      let there: boolean;
      try {
        there = !!messageId && ((await client.search({ header: { "message-id": messageId } }, { uid: true })) || []).length > 0;
      } finally {
        sent.release();
      }
      if (!there) await client.append(sentPath, raw, ["\\Seen"]);
      lock = await client.getMailboxLock(draftsPath);
      try {
        // To Trash rather than deleted, so it can be looked at again.
        await client.messageMove(String(uid), trashPath, { uid: true });
      } finally {
        lock.release();
      }
    } catch {
      return { ok: true, message: "Sent. The mailbox folders could not be tidied, so check Sent and Drafts in webmail." };
    }
    return { ok: true, message: `Sent to ${to}.` };
  });
}
