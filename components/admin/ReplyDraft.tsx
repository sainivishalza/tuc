"use client";

import { useState, useTransition } from "react";
import { draftReply, sendReply, type ReplyKind } from "@/lib/actions/replyDrafts";
import TemplatePicker from "@/components/admin/TemplatePicker";
import { Button, inputClass, labelClass } from "@/components/admin/ui";

/** Writes a draft, lets the person change it, and sends only when they press Send and confirm. */
export default function ReplyDraft({ kind, id }: { kind: ReplyKind; id: string }) {
  const [draft, setDraft] = useState<{ to: string; name: string; subject: string; body: string; writtenBy: string } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = (work: () => Promise<void>) =>
    startTransition(async () => {
      try {
        setMessage(null);
        await work();
      } catch (err) {
        setMessage({ ok: false, text: err instanceof Error ? err.message : "Something went wrong." });
      }
    });

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button type="button" size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => { const r = await draftReply(kind, id); if ("error" in r) setMessage({ ok: false, text: r.error }); else setDraft(r); })}>
          {isPending && !draft ? "Writing…" : draft ? "Write again" : "Draft a reply"}
        </Button>
      </div>
      {draft && (
        <>
          <p className="text-xs text-gray-500">To {draft.to} · {draft.writtenBy}</p>
          <TemplatePicker name={draft.name} onPick={(body) => setDraft({ ...draft, body })} />
          <div>
            <label className={labelClass} htmlFor={`reply-subject-${id}`}>Subject</label>
            <input id={`reply-subject-${id}`} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor={`reply-body-${id}`}>Message</label>
            <textarea id={`reply-body-${id}`} rows={10} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className={inputClass} />
          </div>
          <div>
            <Button type="button" size="sm" disabled={isPending} onClick={() => { if (confirm(`Send this email to ${draft.to}?`)) run(async () => { const r = await sendReply(kind, id, draft.subject, draft.body); setMessage({ ok: r.ok, text: r.message }); if (r.ok) setDraft(null); }); }}>
              {isPending ? "Working…" : "Send"}
            </Button>
          </div>
        </>
      )}
      {message && <p role="status" className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>{message.text}</p>}
    </div>
  );
}
