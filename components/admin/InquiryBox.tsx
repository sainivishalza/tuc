"use client";

import { useState, useTransition } from "react";
import { sendInquiry } from "@/lib/actions/inquiry";
import { inquiryDraft } from "@/lib/finder/inquiry";
import { Button, inputClass } from "@/components/admin/ui";

export default function InquiryBox({ kind, company, email, product }: { kind: "supplier" | "client"; company: string; email: string; product: string }) {
  const [draft, setDraft] = useState<{ subject: string; body: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex w-full flex-col gap-2">
      <div>
        <Button size="sm" variant="secondary" onClick={() => setDraft(draft ? null : inquiryDraft(kind, company, product))}>{draft ? "Close" : "Write email"}</Button>
      </div>
      {draft && (
        <>
          <input aria-label="Subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className={inputClass} />
          <textarea aria-label="Message" rows={10} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className={inputClass} />
          <div>
            <Button size="sm" disabled={isPending} onClick={() => { if (confirm(`Send this email to ${email}?`)) startTransition(async () => { const r = await sendInquiry(email, draft.subject, draft.body); setMessage(r.message); if (r.ok) setDraft(null); }); }}>Send</Button>
          </div>
        </>
      )}
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
    </div>
  );
}
