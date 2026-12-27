"use client";

import { useState, useTransition } from "react";
import { askToErase, setWhatsAppUpdates } from "@/lib/actions/myData";

export default function MyData({ whatsapp }: { whatsapp: { on: boolean; number: string } | null }) {
  const [number, setNumber] = useState(whatsapp?.number ? `+${whatsapp.number}` : "");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const run = (work: () => Promise<{ message: string }>) => startTransition(async () => setMessage((await work()).message));
  return (
    <section className="glass-strong mt-10 rounded-2xl p-5">
      <h2 className="font-display text-base font-semibold">Your settings and data</h2>
      {whatsapp && (
        <form method="post" className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(() => setWhatsAppUpdates(true, number)); }}>
          <div><label htmlFor="wa-number" className="mb-1 block text-sm">WhatsApp number for shipment updates</label><input id="wa-number" type="tel" required value={number} onChange={(e) => setNumber(e.target.value)} placeholder="+44 7700 900123" className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm" /></div>
          <button type="submit" disabled={isPending} className="btn-secondary px-4 py-2.5 text-sm">{whatsapp.on ? "Change" : "Send me updates"}</button>
          {whatsapp.on && <button type="button" disabled={isPending} onClick={() => run(() => setWhatsAppUpdates(false, ""))} className="py-2.5 text-sm font-semibold underline">Stop</button>}
        </form>
      )}
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
        <a href="/api/my-data" download className="underline">Download my data</a>
        <button type="button" disabled={isPending} onClick={() => { if (confirm("Ask us to delete your account and personal details?")) run(askToErase); }} className="underline">Ask to delete my data</button>
      </p>
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </section>
  );
}
