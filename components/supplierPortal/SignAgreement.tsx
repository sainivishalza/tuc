"use client";

import { useState, useTransition } from "react";
import { signAgreement } from "@/lib/actions/supplierTrust";

export default function SignAgreement({ text }: { text: string }) {
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  return (
    <form method="post" className="no-print mt-6 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); startTransition(async () => setMessage((await signAgreement(name, text)).message)); }}>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />I have read this agreement and may sign it for my company.</label>
      <div><label htmlFor="sign-name" className="mb-1 block text-sm font-medium">Your full name</label><input id="sign-name" required minLength={3} value={name} onChange={(e) => setName(e.target.value)} className="w-full max-w-sm rounded-xl border border-border bg-surface px-4 py-2.5 text-sm" /></div>
      <div><button type="submit" disabled={isPending || !agreed} className="btn-primary">Sign</button></div>
      <p className="text-xs text-muted">We keep the text, your name, the time and your internet address as proof of signing.</p>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}
