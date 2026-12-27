"use client";

import { useState, useTransition } from "react";
import { requestCall } from "@/lib/actions/calls";
import TurnstileWidget from "@/components/TurnstileWidget";
import type { Dictionary } from "@/lib/i18n";

export default function CallForm({ t }: { t: Dictionary["extra"] }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", topic: "", at: "" });
  const [token, setToken] = useState("");
  const [state, setState] = useState<"" | "sent" | "failed">("");
  const [isPending, startTransition] = useTransition();
  const input = "w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground focus:border-accent focus:outline-none";
  const field = (key: keyof typeof form, label: string, type: string, required = true) => (
    <div>
      <label htmlFor={`call-${key}`} className="mb-2 block text-sm font-medium">{label}</label>
      <input id={`call-${key}`} type={type} required={required} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={input} />
    </div>
  );

  return (
    <section id="call" className="px-4 pb-16 sm:px-6">
      <div className="glass-strong mx-auto max-w-3xl rounded-2xl p-8 sm:p-10">
        <h2 className="font-display text-xl font-semibold">{t.callTitle}</h2>
        <p className="mt-2 text-sm text-muted">{t.callText}</p>
        {state === "sent" ? (
          <p role="status" className="mt-6 text-sm font-semibold">{t.callSent}</p>
        ) : (
          <form method="post"
            className="mt-6 grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const at = new Date(form.at);
              startTransition(async () => {
                const result = Number.isNaN(at.getTime()) ? { ok: false } : await requestCall({ ...form, wantedAt: at.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, token).catch(() => ({ ok: false }));
                setState(result.ok ? "sent" : "failed");
              });
            }}
          >
            {field("name", t.yourName, "text")}
            {field("email", t.yourEmail, "email")}
            {field("phone", t.callPhone, "tel", false)}
            {field("at", t.callWhen, "datetime-local")}
            <div className="sm:col-span-2">{field("topic", t.callTopic, "text", false)}</div>
            <div className="sm:col-span-2">
              <TurnstileWidget onVerify={setToken} />
              <button type="submit" disabled={isPending} className="btn-primary mt-2">{t.callCta}</button>
              {state === "failed" && <p role="alert" className="mt-3 text-sm text-red-600">{t.callFailed}</p>}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
