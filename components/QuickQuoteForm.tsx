"use client";

import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle, Send } from "lucide-react";
import { submitSourcingRequest } from "@/lib/actions/sourcingRequests";
import { splitContact } from "@/lib/quickQuote";
import { trackCtaClick } from "@/lib/analytics";
import type { Dictionary } from "@/lib/i18n";
import HeardFrom from "./HeardFrom";
import TurnstileWidget from "./TurnstileWidget";

const input = "min-h-11 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent sm:text-sm";

/** The short form. It posts to the same sourcing requests as the long one. */
export default function QuickQuoteForm({ t, seo, category }: { t: Dictionary["quickQuote"]; seo: Dictionary["seo"]; category?: string }) {
  const pathname = usePathname() ?? "/";
  const form = useRef<HTMLFormElement>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const captcha = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!form.current) return;
    setError("");
    const data = new FormData(form.current);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const contact = splitContact(text("contact"));
    if (!contact) return setError(t.contactError);
    data.set("turnstileToken", token);
    data.set("quoteForm", "1");
    setBusy(true);
    try {
      const result = await submitSourcingRequest(
        {
          title: text("product"),
          description: [category && `Category: ${category}`, `Product: ${text("product")}`, `Quantity: ${text("quantity")}`, `Country: ${text("country")}`].filter(Boolean).join("\n"),
          type: "product",
          category_id: "",
          quantity: text("quantity"),
          budget_range: "",
          timeline: "",
          destination_country: text("country"),
          customer_name: text("name"),
          customer_email: contact.email,
          customer_whatsapp: contact.whatsapp,
          video_url: "",
          social_link: "",
        },
        data
      );
      if (!result.success) return setError(result.error ?? t.failed);
      trackCtaClick("Quote form", pathname);
      setDone(true);
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="glass-strong flex items-center justify-center gap-3 rounded-2xl px-6 py-10 text-center font-medium">
        <CheckCircle size={24} className="shrink-0 text-green-600" />
        {t.thanks}
      </p>
    );
  }

  const field = (name: string, label: string, max: number, auto?: string) => (
    <label className="block text-sm font-medium">
      <span className="mb-1.5 block">{label}</span>
      <input name={name} required maxLength={max} autoComplete={auto} className={input} />
    </label>
  );

  return (
    <form method="post" ref={form} onSubmit={send} className="glass-strong grid grid-cols-1 gap-4 rounded-2xl p-5 text-start sm:grid-cols-2 sm:p-8">
      {field("name", t.name, 100, "name")}
      {field("contact", t.contact, 200)}
      {field("product", t.product, 150)}
      {field("quantity", t.quantity, 100)}
      {field("country", t.country, 80, "country-name")}
      <label className="block text-sm font-medium">
        <span className="mb-1.5 block">{t.photo}</span>
        <input type="file" name="image_0" accept="image/png,image/jpeg,image/webp" className={`${input} py-2`} />
      </label>
      <HeardFrom t={seo} className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <TurnstileWidget onVerify={setToken} />
        <button type="submit" disabled={busy || (captcha && !token)} className="btn-primary mt-2 w-full">
          <Send size={16} />
          {busy ? t.sending : t.send}
        </button>
        {error && <p role="alert" className="mt-3 text-center text-sm text-red-600">{error}</p>}
      </div>
    </form>
  );
}
