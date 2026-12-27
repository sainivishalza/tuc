"use client";

import { useRef, useState } from "react";
import { CheckCircle, MessageCircle, Send, Upload } from "lucide-react";
import { submitSupplierRegistration } from "@/lib/actions/suppliers";
import { whatsappLink } from "@/lib/whatsapp";
import type { Dictionary } from "@/lib/i18n";
import { usePathname } from "next/navigation";
import { formText } from "@/lib/formText";
import TurnstileWidget from "./TurnstileWidget";

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

function FileField({
  name,
  label,
  hint,
  accept,
}: {
  name: string;
  label: string;
  hint: string;
  accept: string;
}) {
  const t = formText((usePathname() ?? "/").split("/")[1]);
  const [fileName, setFileName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <label className="mb-2 block text-sm font-medium">{label}</label>
      <button
        type="button"
        aria-label={fileName ? `${label}: ${fileName}` : label}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-4 text-sm font-medium text-muted transition hover:border-accent/50 hover:text-foreground"
      >
        <Upload size={16} />
        {fileName || t("Upload a file")}
      </button>
      <input
        ref={inputRef}
        type="file"
        name={name}
        accept={accept}
        className="hidden"
        onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
      />
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </div>
  );
}

export default function SupplierRegistrationForm({ dict }: { dict: Dictionary }) {
  const t = formText((usePathname() ?? "/").split("/")[1]);
  const formRef = useRef<HTMLFormElement>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const captchaConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  // Read straight from the browser URL rather than next/navigation's
  // useSearchParams — this page is statically generated, and that hook
  // would force it into a Suspense-gated dynamic render just to read a
  // referral code that's only ever used once, on submit.
  const [referredBy] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("ref") ?? ""));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!formRef.current) return;

    setSubmitting(true);
    const formData = new FormData(formRef.current);
    formData.set("turnstileToken", turnstileToken);
    if (referredBy) formData.set("referred_by", referredBy);
    const result = await submitSupplierRegistration(formData);
    setSubmitting(false);
    if (!result.success) {
      setError(result.error ? t(result.error) : t("Something went wrong."));
      return;
    }
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="glass-strong flex flex-col items-center gap-4 rounded-2xl px-6 py-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-500/15 text-green-500">
          <CheckCircle size={28} />
        </div>
        <h3 className="font-display text-xl font-semibold">{t("Submitted for review")}</h3>
        <p className="max-w-sm text-sm text-muted">
          {t("We'll review your details and documents, and reach out once your listing is approved.")}
        </p>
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
    <form method="post" ref={formRef} onSubmit={handleSubmit} className="glass-strong rounded-2xl p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="supplier-registration-form-1" className="mb-2 block text-sm font-medium">{t("Company Name *")}</label>
          <input id="supplier-registration-form-1" name="company_name" required placeholder="Shenzhen Example Co., Ltd." className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-registration-form-2" className="mb-2 block text-sm font-medium">{t("Contact Name *")}</label>
          <input id="supplier-registration-form-2" name="contact_name" required placeholder="Wei Zhang" className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-registration-form-3" className="mb-2 block text-sm font-medium">{t("Email *")}</label>
          <input id="supplier-registration-form-3" type="email" name="email" required placeholder="sales@example.com" className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-registration-form-4" className="mb-2 block text-sm font-medium">{t("Phone / WhatsApp")}</label>
          <input id="supplier-registration-form-4" name="phone" placeholder="+86 123 4567 8900" className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-registration-form-5" className="mb-2 block text-sm font-medium">{t("Product Categories")}</label>
          <input id="supplier-registration-form-5" name="product_categories" placeholder={t("Electronics, Home & Kitchen")} className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-registration-form-6" className="mb-2 block text-sm font-medium">{t("Business Address")}</label>
          <input id="supplier-registration-form-6" name="business_address" placeholder={t("City, Province")} className={inputClass} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="supplier-registration-form-7" className="mb-2 block text-sm font-medium">{t("Company Bio")}</label>
          <textarea id="supplier-registration-form-7"
            name="bio"
            rows={3}
            placeholder={t("A short pitch buyers will see on your public profile — what you make, your strengths, years in business, typical MOQ…")}
            className={`resize-none ${inputClass}`}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="supplier-registration-form-8" className="mb-2 block text-sm font-medium">{t("Additional Notes")}</label>
          <textarea id="supplier-registration-form-8" name="notes" rows={3} placeholder={t("Anything else worth knowing about your business")} className={`resize-none ${inputClass}`} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FileField
          name="business_license"
          label={t("Business License")}
          hint={t("Image or PDF, up to 5MB")}
          accept="image/png,image/jpeg,image/webp,application/pdf"
        />
        <FileField
          name="visiting_card"
          label={t("Visiting / Business Card")}
          hint={t("Image, up to 5MB")}
          accept="image/png,image/jpeg,image/webp"
        />
        <FileField
          name="company_photo"
          label={t("Company Photo")}
          hint={t("Storefront, office, or factory — image, up to 5MB")}
          accept="image/png,image/jpeg,image/webp"
        />
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-medium">{t("Photo Gallery (optional — add up to 3 now, more later from your account)")}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <FileField
              key={i}
              name={`gallery_${i}`}
              label={`Gallery Photo ${i + 1}`}
              hint={t("Image, up to 5MB")}
              accept="image/png,image/jpeg,image/webp"
            />
          ))}
        </div>
      </div>

      <div className="mt-6">
        <TurnstileWidget onVerify={setTurnstileToken} />
      </div>

      <button
        type="submit"
        disabled={submitting || (captchaConfigured && !turnstileToken)}
        className="btn-primary mt-6 w-full"
      >
        <Send size={16} />
        {submitting ? t("Submitting...") : t("Submit for Review")}
      </button>

      {error && <p className="mt-4 text-center text-sm text-red-500">{error}</p>}
    </form>
  );
}
