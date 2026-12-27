"use client";

import { useState, useTransition } from "react";
import { requestAlert, type AlertRequest } from "@/lib/actions/alerts";
import type { Dictionary } from "@/lib/i18n";

export default function AlertBox({ t, title, request }: { t: Dictionary["extra"]; title: string; request: Omit<AlertRequest, "email"> }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "sent" | "failed">("");
  const [isPending, startTransition] = useTransition();
  return (
    <form method="post"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => setState((await requestAlert({ ...request, email })).ok ? "sent" : "failed"));
      }}
      className="glass-strong mt-6 rounded-2xl p-5"
    >
      <p className="text-sm font-semibold">{title}</p>
      {state === "sent" ? (
        <p role="status" className="mt-2 text-sm text-muted">{t.alertSent}</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t.yourEmail} placeholder={t.yourEmail} className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none" />
            <button type="submit" disabled={isPending} className="btn-primary px-4 py-2 text-sm">{t.alertCta}</button>
          </div>
          <p className="mt-2 text-xs text-muted">{t.alertNote}</p>
          {state === "failed" && <p role="alert" className="mt-2 text-xs text-red-600">{t.failed}</p>}
        </>
      )}
    </form>
  );
}
