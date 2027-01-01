"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { openMail, sendDraft } from "@/lib/actions/mailbox";
import type { Folder, MailDetail, MailSummary } from "@/lib/inbox/mailbox";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, LinkButton, PageHeader, inputClass, labelClass } from "@/components/admin/ui";

const when = (date: string) => new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function MailboxPanel({ folder, mail, error }: { folder: Folder; mail: MailSummary[]; error?: string }) {
  const [open, setOpen] = useState<MailDetail | null>(null);
  const [form, setForm] = useState({ to: "", subject: "", body: "" });
  const { message, isPending, run, clear } = useRun();
  // A second press arrives before the button has had time to go grey, so this is checked at once.
  const sending = useRef(false);
  const drafts = folder === "drafts";
  const editable = drafts && open && !open.sent && !open.cc && !open.bcc;

  const show = (row: MailSummary) => {
    clear();
    run(async () => {
      const r = await openMail(folder, row.uid);
      if (!r.mail) return r.error ?? null;
      setOpen(r.mail);
      setForm({ to: r.mail.to, subject: r.mail.subject, body: r.mail.body });
      return null;
    });
  };

  const send = () => {
    if (!open || sending.current || !confirm(`Send this email to ${form.to}?`)) return;
    sending.current = true;
    run(async () => {
      try {
        const r = await sendDraft(open.uid, form);
        if (r.ok) setOpen(null);
        return r.message;
      } finally {
        sending.current = false;
      }
    });
  };

  return (
    <>
      <PageHeader
        title={drafts ? "Drafts" : "Sent"}
        subtitle="The mailbox's own folders. A draft is sent only when you press Send, one at a time."
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/admin/inbox" variant="secondary">Inbox</LinkButton>
            <LinkButton href="/admin/inbox/mail" variant={drafts ? "primary" : "secondary"}>Drafts</LinkButton>
            <LinkButton href="/admin/inbox/mail?folder=sent" variant={drafts ? "secondary" : "primary"}>Sent</LinkButton>
          </div>
        }
      />
      {(message || error) && <p role="status" className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800">{message || error}</p>}

      {open ? (
        <Card className="flex max-w-3xl flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => setOpen(null)}><ArrowLeft size={16} />Back</Button>
            <p className="text-sm text-gray-600">From {open.from || "this mailbox"}</p>
          </div>
          {editable ? (
            <>
              <div>
                <label className={labelClass} htmlFor="mail-to">To</label>
                <input id="mail-to" className={inputClass} value={form.to} autoComplete="off" onChange={(e) => setForm({ ...form, to: e.target.value })} />
              </div>
              <div>
                <label className={labelClass} htmlFor="mail-subject">Subject</label>
                <input id="mail-subject" className={inputClass} value={form.subject} autoComplete="off" onChange={(e) => setForm({ ...form, subject: e.target.value })} />
              </div>
              <div>
                <label className={labelClass} htmlFor="mail-body">Message</label>
                <textarea id="mail-body" dir="auto" rows={16} className={inputClass} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-800"><span className="font-semibold">To:</span> {open.to}{open.cc && <> · <span className="font-semibold">Cc:</span> {open.cc}</>}{open.bcc && <> · <span className="font-semibold">Bcc:</span> {open.bcc}</>}</p>
              <p className="text-sm font-semibold text-gray-900">{open.subject}</p>
              <div dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800 [overflow-wrap:anywhere]">{open.body}</div>
              {drafts && <p className="text-sm text-gray-600">{open.sent ? "This draft was already sent from here." : "A draft with Cc or Bcc is sent from webmail."}</p>}
            </>
          )}
          {open.attachments.length > 0 && <p className="text-sm text-gray-600">Attached: {open.attachments.join(", ")}</p>}
          {editable && (
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled={isPending} onClick={send}><Send size={16} />{isPending ? "Sending…" : "Send"}</Button>
              <p className="text-xs text-gray-500">Changes here are kept only when you send.</p>
            </div>
          )}
        </Card>
      ) : (
        <Card className="max-w-3xl p-0">
          {mail.length === 0 && !error && <p className="p-5 text-sm text-gray-600">{drafts ? "No drafts." : "Nothing sent yet."}</p>}
          <ul className="divide-y divide-gray-200">
            {mail.map((row) => (
              <li key={row.uid}>
                <button type="button" disabled={isPending} onClick={() => show(row)} className="flex min-h-11 w-full items-start justify-between gap-3 px-5 py-3 text-left hover:bg-gray-50">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-gray-900">{row.to || "No address"}</span>
                    <span className="block truncate text-sm text-gray-600">{row.subject || "No subject"}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-gray-500">
                    <time dateTime={row.date} suppressHydrationWarning>{when(row.date)}</time>
                    {row.sent && <Badge tone="warning">Already sent</Badge>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
