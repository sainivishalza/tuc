import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startFakeMail, type FakeMail } from "@/test/fakeMail";

const claims = new Set<string>();
vi.mock("@/lib/supabase/adminClient", () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({
      select: () => ({ in: async (_: string, keys: string[]) => ({ data: keys.filter((k) => claims.has(k)).map((message_id) => ({ message_id })), error: null }) }),
      insert: async ({ message_id }: { message_id: string }) => {
        if (claims.has(message_id)) return { error: { code: "23505" } };
        claims.add(message_id);
        return { error: null };
      },
      delete: () => ({ eq: async (_: string, key: string) => { claims.delete(key); return { error: null }; } }),
    }),
  }),
}));
vi.mock("@/lib/inbox/store", () => ({ inboxSettings: async () => ({ imap_user: "me@example.test", imap_password: "made-up" }) }));

import { listMail, readMail, sendDraft } from "@/lib/inbox/mailbox";

const draft = (n: number, extra = "") =>
  `Date: Mon, 28 Dec 2026 10:00:00 +0000\r\nFrom: Me <me@example.test>\r\nTo: shop${n}@example.test\r\n${extra}Subject: Sourcing help ${n}\r\nMessage-ID: <draft-${n}@example.test>\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nHi shop ${n},\r\n\r\nA short note.\r\n`;

let mail: FakeMail;
beforeAll(async () => {
  mail = await startFakeMail();
  process.env.MAIL_IMAP_HOST = process.env.MAIL_SMTP_HOST = "127.0.0.1";
  process.env.MAIL_IMAP_PORT = String(mail.ports.imap);
  process.env.MAIL_SMTP_PORT = String(mail.ports.smtp);
});
afterAll(() => mail.close());
beforeEach(() => {
  claims.clear();
  mail.delivered.length = 0;
  mail.refuse = false;
  for (const folder of Object.values(mail.folders)) folder.length = 0;
});

const asWritten = async (uid: number) => {
  const m = (await readMail("drafts", uid))!;
  return { to: m.to, subject: m.subject, body: m.body };
};

describe("mailbox Drafts and Sent", () => {
  it("lists drafts and opens one without sending anything", async () => {
    const first = mail.put("Drafts", draft(1));
    mail.put("Drafts", draft(2));

    const rows = await listMail("drafts");
    expect(rows.map((r) => r.to)).toEqual(["shop2@example.test", "shop1@example.test"]);
    expect(await readMail("drafts", first)).toMatchObject({ subject: "Sourcing help 1", body: "Hi shop 1,\n\nA short note.", sent: false });
    expect(mail.delivered).toHaveLength(0);
  });

  it("sends one draft to one person, then shows it in Sent and not in Drafts", async () => {
    const uid = mail.put("Drafts", draft(1));
    mail.put("Drafts", draft(2));

    expect(await sendDraft(uid, await asWritten(uid))).toEqual({ ok: true, message: "Sent to shop1@example.test." });
    expect(mail.delivered).toHaveLength(1);
    expect(mail.delivered[0]).toMatchObject({ from: "me@example.test", to: ["shop1@example.test"] });
    expect((await listMail("sent")).map((r) => r.subject)).toEqual(["Sourcing help 1"]);
    expect((await listMail("drafts")).map((r) => r.subject)).toEqual(["Sourcing help 2"]);
    expect(mail.folders.Trash).toHaveLength(1);
  });

  it("sends the edited words when they were changed", async () => {
    const uid = mail.put("Drafts", draft(1));

    await sendDraft(uid, { ...(await asWritten(uid)), body: "Changed words." });
    expect(mail.delivered[0].data).toContain("Changed words.");
    expect(mail.delivered[0].data).not.toContain("A short note.");
  });

  it("never sends twice, even when Send is pressed twice at once", async () => {
    const uid = mail.put("Drafts", draft(1));
    const edits = await asWritten(uid);

    const results = await Promise.all([sendDraft(uid, edits), sendDraft(uid, edits)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await sendDraft(uid, edits)).ok).toBe(false);
    expect(mail.delivered).toHaveLength(1);
  });

  it("keeps the draft when the server refuses it, and lets it be sent later", async () => {
    const uid = mail.put("Drafts", draft(1));
    const edits = await asWritten(uid);

    mail.refuse = true;
    expect((await sendDraft(uid, edits)).ok).toBe(false);
    expect(mail.folders.Drafts).toHaveLength(1);
    expect(mail.folders.Sent).toHaveLength(0);

    mail.refuse = false;
    expect((await sendDraft(uid, edits)).ok).toBe(true);
    expect(mail.delivered).toHaveLength(1);
  });

  it("refuses more than one recipient, and drafts with Cc", async () => {
    const plain = mail.put("Drafts", draft(1));
    const copied = mail.put("Drafts", draft(2, "Cc: other@example.test\r\n"));

    expect((await sendDraft(plain, { ...(await asWritten(plain)), to: "a@example.test, b@example.test" })).ok).toBe(false);
    expect((await sendDraft(copied, await asWritten(copied))).ok).toBe(false);
    expect(mail.delivered).toHaveLength(0);
  });
});
