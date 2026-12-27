"use client";

import { useState, useTransition } from "react";
import { answerQuote } from "@/lib/actions/clientLinks";

export default function QuoteAnswer({ token, answered }: { token: string; answered: string | null }) {
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(answered === "accepted" ? "You have accepted this quote. Thank you." : null);
  const [done, setDone] = useState(answered === "accepted");
  const [isPending, startTransition] = useTransition();
  const send = (answer: "accepted" | "changes") =>
    startTransition(async () => {
      const r = await answerQuote(token, answer, note);
      setMessage(r.message);
      if (r.ok) setDone(true);
    });

  return (
    <div className="mt-8 flex flex-col gap-3">
      {!done && (
        <>
          <label htmlFor="quote-note" className="text-sm font-semibold">Anything to change? (optional when accepting)</label>
          <textarea id="quote-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-xl border border-border bg-surface p-3 text-sm" />
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={isPending} onClick={() => send("accepted")} className="btn-primary">Accept quote</button>
            <button type="button" disabled={isPending} onClick={() => send("changes")} className="rounded-full border border-border px-5 py-2 text-sm font-semibold">Ask for a change</button>
          </div>
        </>
      )}
      {message && <p role="status" className="text-sm font-semibold">{message}</p>}
    </div>
  );
}
