"use client";

import { useState } from "react";
import type { HsSuggestion } from "@/lib/hsCode";
import type { Dictionary } from "@/lib/i18n";

export default function HsCodeTool({ t, locale }: { t: Dictionary["extra"]; locale: string }) {
  const [product, setProduct] = useState("");
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<HsSuggestion[] | null>(null);
  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const data = await fetch("/api/hs-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ product, locale }) }).then((r) => r.json()).catch(() => ({ codes: [] }));
    setCodes(data.codes ?? []);
    setBusy(false);
  }
  return (
    <div className="glass-strong rounded-2xl p-6 sm:p-8">
      <form method="post" onSubmit={ask} className="flex flex-col gap-3">
        <label htmlFor="hs-product" className="text-sm font-medium">{t.hsLabel}</label>
        <textarea id="hs-product" required minLength={3} maxLength={300} rows={2} value={product} onChange={(e) => setProduct(e.target.value)} placeholder={t.hsExample} className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground focus:border-accent focus:outline-none" />
        <div><button type="submit" disabled={busy} className="btn-primary">{busy ? t.hsBusy : t.hsCta}</button></div>
      </form>
      <div aria-live="polite">
        {codes?.length === 0 && <p className="mt-5 text-sm">{t.hsNone}</p>}
        {codes && codes.length > 0 && (
          <ul className="mt-6 flex flex-col gap-3">
            {codes.map((c) => <li key={c.code} className="rounded-xl border border-border p-4"><p className="font-display text-lg font-semibold tabular-nums" dir="ltr">{c.code}</p><p className="mt-1 text-sm text-muted">{c.about}</p></li>)}
          </ul>
        )}
      </div>
      <p className="mt-5 text-xs text-muted">{t.hsWarning}</p>
    </div>
  );
}
