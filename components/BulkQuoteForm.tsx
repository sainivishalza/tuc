"use client";

import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { formText } from "@/lib/formText";
import { CheckCircle, MessageCircle, Send, Trash2, Upload } from "lucide-react";
import { parseCsv } from "@/lib/csv";
import { submitBulkQuoteRequest } from "@/lib/actions/quoteRequests";
import { trackCtaClick } from "@/lib/analytics";
import { whatsappLink } from "@/lib/whatsapp";
import type { QuoteLineItem } from "@/lib/supabase/types";
import type { Dictionary } from "@/lib/i18n";
import HeardFrom from "./HeardFrom";
import TurnstileWidget from "./TurnstileWidget";

const timelines = [
  { id: "asap", label: "ASAP" },
  { id: "1month", label: "Within 1 month" },
  { id: "3months", label: "Within 3 months" },
  { id: "exploring", label: "Just exploring" },
];

const TEMPLATE_CSV =
  "product,quantity,notes\n" +
  "Waterproof LED strip lights,2000 pcs,CE certified\n" +
  "Stainless steel water bottles,1000 pcs,Custom logo laser-engraved\n";

function emptyRow(): QuoteLineItem {
  return { product: "", quantity: "", notes: "" };
}

export default function BulkQuoteForm({ dict }: { dict: Dictionary }) {
  const [items, setItems] = useState<QuoteLineItem[]>([emptyRow()]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [timeline, setTimeline] = useState("");
  const [message, setMessage] = useState("");
  const [heard, setHeard] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname() ?? "/";
  const t = formText(pathname.split("/")[1]);
  const captchaConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  function handleFile(file: File) {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const rows = parseCsv(text);
      if (rows.length === 0) return;

      const looksLikeHeader = /product/i.test(rows[0][0] ?? "");
      const dataRows = looksLikeHeader ? rows.slice(1) : rows;

      const parsed: QuoteLineItem[] = dataRows
        .map((r) => ({
          product: (r[0] ?? "").trim(),
          quantity: (r[1] ?? "").trim(),
          notes: (r[2] ?? "").trim(),
        }))
        .filter((r) => r.product !== "");

      if (parsed.length > 0) setItems(parsed);
    };
    reader.readAsText(file);
  }

  function updateItem(index: number, field: keyof QuoteLineItem, value: string) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function addRow() {
    setItems((prev) => [...prev, emptyRow()]);
  }

  async function handleSubmit() {
    setError("");
    if (!name.trim() || !email.trim()) {
      setError(t("Please enter your name and email."));
      return;
    }
    const validItems = items.filter((item) => item.product.trim() !== "");
    if (validItems.length === 0) {
      setError(t("Add at least one line item with a product."));
      return;
    }

    setSubmitting(true);
    const result = await submitBulkQuoteRequest({
      name,
      email,
      whatsapp,
      timeline,
      message,
      items: validItems,
      turnstileToken,
      heard_from: heard,
    });
    setSubmitting(false);
    if (!result.success) {
      setError(result.error ? t(result.error) : t("Something went wrong. Please try again."));
      return;
    }
    trackCtaClick("Bulk Quote Submit", pathname);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="glass-strong flex flex-col items-center gap-4 rounded-2xl px-6 py-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-500/15 text-green-500">
          <CheckCircle size={28} />
        </div>
        <h3 className="font-display text-xl font-semibold">
          {dict.consultation.form.success}
        </h3>
        <a
          href={whatsappLink(dict.contact.whatsappMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary mt-2"
        >
          <MessageCircle size={16} />
          {dict.nav.chatWhatsapp}
        </a>
      </div>
    );
  }

  return (
    <div className="glass-strong rounded-2xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold">{t("Line items")}</h3>
          <p className="text-sm text-muted">
            {t("Upload a CSV, or add rows manually below.")}
          </p>
        </div>
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE_CSV)}`}
          download="bulk-quote-template.csv"
          className="text-sm font-medium text-accent-ink underline decoration-accent/40 underline-offset-4 hover:opacity-80"
        >
          {t("Download CSV template")}
        </a>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-4 text-sm font-medium text-muted transition hover:border-accent/50 hover:text-foreground"
        >
          <Upload size={16} />
          {fileName || t("Upload a CSV file")}
        </button>
        <input
          ref={fileInputRef}
          aria-label={t("CSV file")}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
      </div>

      <div className="mt-4 flex flex-col gap-2">
        {items.map((item, i) => (
          <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr_2fr_auto]">
            <input
              value={item.product}
              onChange={(e) => updateItem(i, "product", e.target.value)}
              aria-label={t("Product")}
              placeholder={t("Product")}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
            <input
              value={item.quantity}
              onChange={(e) => updateItem(i, "quantity", e.target.value)}
              aria-label={t("Quantity")}
              placeholder={t("Quantity")}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
            <input
              value={item.notes}
              onChange={(e) => updateItem(i, "notes", e.target.value)}
              aria-label={t("Notes (certifications, spec, etc.)")}
              placeholder={t("Notes (certifications, spec, etc.)")}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
            <button
              type="button"
              onClick={() => removeItem(i)}
              disabled={items.length === 1}
              className="flex items-center justify-center rounded-lg border border-border px-3 py-2 text-muted transition hover:border-red-300 hover:text-red-500 disabled:opacity-30"
              aria-label={t("Remove row")}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addRow}
          className="mt-1 w-fit text-sm font-medium text-accent-ink hover:opacity-80"
        >
          + Add another row
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bulk-quote-form-1" className="mb-2 block text-sm font-medium">{t("Your Name *")}</label>
          <input id="bulk-quote-form-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Smith"
            required
            className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
        <div>
          <label htmlFor="bulk-quote-form-2" className="mb-2 block text-sm font-medium">{t("Email Address *")}</label>
          <input id="bulk-quote-form-2"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="john@company.com"
            required
            className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
        <div>
          <label htmlFor="bulk-quote-form-3" className="mb-2 block text-sm font-medium">{t("WhatsApp Number")}</label>
          <input id="bulk-quote-form-3"
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="+1 234 567 8900"
            className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
        <div>
          <label htmlFor="bulk-quote-form-4" className="mb-2 block text-sm font-medium">{t("Timeline")}</label>
          <select id="bulk-quote-form-4"
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          >
            <option value="">{t("Select a timeline")}</option>
            {timelines.map((time) => (
              <option key={time.id} value={time.id}>{t(time.label)}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="bulk-quote-form-5" className="mb-2 block text-sm font-medium">{t("Additional Details")}</label>
          <textarea id="bulk-quote-form-5"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("Any shared requirements across these products...")}
            rows={3}
            className="w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
      </div>

      <HeardFrom t={dict.seo} value={heard} onChange={setHeard} className="mt-4" />

      <div className="mt-4">
        <TurnstileWidget onVerify={setTurnstileToken} />
      </div>

      <div className="mt-6 flex justify-end">
        <button
          onClick={handleSubmit}
          disabled={submitting || (captchaConfigured && !turnstileToken)}
          className="btn-primary"
        >
          <Send size={16} />
          {submitting ? t("Sending...") : t("Submit Bulk Request")}
        </button>
      </div>

      {error && <p className="mt-4 text-center text-sm text-red-500">{error}</p>}
    </div>
  );
}
