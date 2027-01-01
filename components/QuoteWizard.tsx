"use client";

import { useEffect, useState } from "react";
import {
  Send,
  CheckCircle,
  MessageCircle,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import Reveal from "./Reveal";
import { SectionHeading } from "./Services";
import { whatsappLink } from "@/lib/whatsapp";
import { trackCtaClick } from "@/lib/analytics";
import { submitQuoteRequest } from "@/lib/actions/quoteRequests";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { formText } from "@/lib/formText";
import { CategoryBadge } from "./categoryVisuals";
import HeardFrom from "./HeardFrom";
import TurnstileWidget from "./TurnstileWidget";

const productCategories = [
  { id: "electronics", label: "Electronics" },
  { id: "home", label: "Home & Kitchen" },
  { id: "fashion", label: "Fashion" },
  { id: "building", label: "Building" },
  { id: "packaging", label: "Packaging" },
  { id: "auto", label: "Auto Parts" },
  { id: "other", label: "Other" },
];

const timelines = [
  { id: "asap", label: "ASAP" },
  { id: "1month", label: "Within 1 month" },
  { id: "3months", label: "Within 3 months" },
  { id: "6months", label: "Within 6 months" },
  { id: "exploring", label: "Just exploring" },
];

export default function QuoteWizard({ dict }: { dict: Dictionary }) {
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedTimeline, setSelectedTimeline] = useState("");
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [heard, setHeard] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [reminderOn, setReminderOn] = useState(false);
  const [remind, setRemind] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string }>({});
  const pathname = usePathname() ?? "/";
  const locale = pathname.split("/")[1] || "en";
  const t = formText(locale);
  const captchaConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  // Lets the free Smart Sourcing Match, Landed Cost, and Readiness Quiz
  // sections above hand off their detected category/description without
  // prop-drilling through the whole page — these sections mount
  // independently and only need to talk to each other when the customer
  // clicks a "Get a Quote" CTA. Category is optional since the readiness
  // quiz doesn't collect one.
  useEffect(() => {
    function handlePrefill(e: Event) {
      const detail = (e as CustomEvent<{ category?: string; message: string }>).detail;
      if (!detail) return;
      if (detail.category) setSelectedCategory(detail.category);
      setMessage(detail.message);
    }
    window.addEventListener("tuc:quote-prefill", handlePrefill);
    return () => window.removeEventListener("tuc:quote-prefill", handlePrefill);
  }, []);

  useEffect(() => {
    if (step === 3) fetch("/api/quote-draft").then((r) => r.json()).then((d) => setReminderOn(d.on === true)).catch(() => {});
  }, [step]);

  function changeRemind(on: boolean) {
    if (!EMAIL_RE.test(email.trim())) {
      setFieldErrors((f) => ({ ...f, email: t("Enter a valid email address.") }));
      return;
    }
    setRemind(on);
    fetch("/api/quote-draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name, product: selectedCategory, locale, remind: on }) }).catch(() => {});
  }

  const totalSteps = 3;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const handleSubmit = async () => {
    const nextFieldErrors: { name?: string; email?: string } = {};
    if (!name.trim()) nextFieldErrors.name = t("Enter your name.");
    if (!email.trim()) nextFieldErrors.email = t("Enter your email address.");
    else if (!EMAIL_RE.test(email.trim())) nextFieldErrors.email = t("Enter a valid email address.");

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      setError(t("Fix the highlighted field before continuing."));
      return;
    }

    setSubmitting(true);
    setError("");
    const result = await submitQuoteRequest({
      name,
      email,
      whatsapp,
      product: selectedCategory,
      quantity,
      timeline: selectedTimeline,
      message,
      turnstileToken,
      heard_from: heard,
    });
    setSubmitting(false);
    if (!result.success) {
      setError(result.error ? t(result.error) : t("Something went wrong. Please try again."));
      return;
    }
    trackCtaClick("Quote Wizard Submit", pathname);
    setSubmitted(true);
  };

  const canProceed = () => {
    if (step === 1) return selectedCategory !== "";
    if (step === 2) return selectedTimeline !== "";
    return true;
  };

  return (
    <section id="consultation" className="section-tint-amber relative px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <SectionHeading
          badge={dict.consultation.badge}
          title={dict.consultation.title}
          subtitle={dict.consultation.subtitle}
        />

        <Reveal delay={0.15} className="mt-10">
          {submitted ? (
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
          ) : (
            <div className="glass-strong rounded-2xl p-6 sm:p-8">
              {/* Progress Bar */}
              <div className="mb-8">
                <div className="flex items-center justify-between">
                  {["Product", "Details", "Contact"].map((label, i) => (
                    <div key={label} className="flex items-center">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                          i + 1 <= step
                            ? "bg-accent text-white"
                            : "bg-surface-2 text-muted"
                        }`}
                      >
                        {i + 1 < step ? (
                          <CheckCircle size={16} />
                        ) : (
                          i + 1
                        )}
                      </div>
                      <span
                        className={`ms-1.5 text-xs sm:ms-2 sm:text-sm ${
                          i + 1 <= step ? "text-foreground" : "text-muted"
                        } ${i + 1 === step ? "" : "max-[22.5rem]:hidden"}`}
                      >
                        {t(label)}
                      </span>
                      {i < 2 && (
                        <div
                          className={`mx-1.5 h-0.5 w-3 transition-all duration-300 sm:mx-3 sm:w-16 ${
                            i + 1 < step ? "bg-accent" : "bg-surface-2"
                          }`}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 1: Product Category */}
              {step === 1 && (
                <div className="space-y-4">
                  <h3 className="font-display text-lg font-semibold">
                    {t("What product are you sourcing?")}
                  </h3>
                  <p className="text-sm text-muted">
                    {t("Select the category that best fits your product.")}
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {productCategories.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all duration-200 ${
                          selectedCategory === cat.id
                            ? "border-accent bg-accent/10"
                            : "border-border hover:border-accent/50"
                        }`}
                      >
                        <CategoryBadge id={cat.id} size={36} />
                        <span className="text-xs font-medium">{t(cat.label)}</span>
                      </button>
                    ))}
                  </div>
                  <Link
                    href={`/${locale}/bulk-quote`}
                    className="inline-block text-sm font-medium text-accent-ink hover:opacity-80"
                  >
                    {dict.bulkQuote.linkText}
                  </Link>
                </div>
              )}

              {/* Step 2: Details */}
              {step === 2 && (
                <div className="space-y-4">
                  <h3 className="font-display text-lg font-semibold">
                    {t("Tell us about your order")}
                  </h3>
                  <p className="text-sm text-muted">
                    {t("Help us understand your requirements better.")}
                  </p>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="quote-quantity" className="mb-2 block text-sm font-medium">
                        {t("Estimated Quantity")}
                      </label>
                      <input
                        id="quote-quantity"
                        type="text"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder="e.g., 500 units, 1000 pieces"
                        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium">
                        {t("Timeline")}
                      </label>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t("Timeline")}>
                        {timelines.map((time) => (
                          <button
                            key={time.id}
                            onClick={() => setSelectedTimeline(time.id)}
                            aria-pressed={selectedTimeline === time.id}
                            className={`rounded-xl border-2 px-4 py-2.5 text-sm transition-all duration-200 ${
                              selectedTimeline === time.id
                                ? "border-accent bg-accent/10 text-accent"
                                : "border-border text-foreground hover:border-accent/50"
                            }`}
                          >
                            {t(time.label)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="quote-message" className="mb-2 block text-sm font-medium">
                        {t("Additional Details")}
                      </label>
                      <textarea
                        id="quote-message"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={t("Any specific requirements, certifications, or notes...")}
                        rows={3}
                        className="w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Contact */}
              {step === 3 && (
                <div className="space-y-4">
                  <h3 className="font-display text-lg font-semibold">
                    {t("How can we reach you?")}
                  </h3>
                  <p className="text-sm text-muted">
                    {t("We'll respond within 24 hours with a detailed proposal.")}
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="quote-name" className="mb-2 block text-sm font-medium">
                        {t("Your Name *")}
                      </label>
                      <input
                        id="quote-name"
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (fieldErrors.name) setFieldErrors((f) => ({ ...f, name: undefined }));
                        }}
                        placeholder="John Smith"
                        required
                        aria-invalid={fieldErrors.name ? "true" : undefined}
                        aria-describedby={fieldErrors.name ? "quote-name-error" : undefined}
                        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                      {fieldErrors.name && (
                        <p id="quote-name-error" className="field-error-message">
                          {fieldErrors.name}
                        </p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="quote-email" className="mb-2 block text-sm font-medium">
                        {t("Email Address *")}
                      </label>
                      <input
                        id="quote-email"
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
                        }}
                        placeholder="john@company.com"
                        required
                        aria-invalid={fieldErrors.email ? "true" : undefined}
                        aria-describedby={fieldErrors.email ? "quote-email-error" : undefined}
                        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                      {fieldErrors.email && (
                        <p id="quote-email-error" className="field-error-message">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="quote-whatsapp" className="mb-2 block text-sm font-medium">
                        {t("WhatsApp Number")}
                      </label>
                      <input
                        id="quote-whatsapp"
                        type="tel"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="+1 234 567 8900"
                        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </div>
                  </div>
                  {reminderOn && (
                    <label className="flex items-start gap-2 text-sm text-muted">
                      <input type="checkbox" checked={remind} onChange={(e) => changeRemind(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
                      {dict.extra.remindMe}
                    </label>
                  )}
                  <HeardFrom t={dict.seo} value={heard} onChange={setHeard} />
                  <TurnstileWidget onVerify={setTurnstileToken} />
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="mt-8 flex items-center justify-between">
                {step > 1 ? (
                  <button onClick={() => setStep(step - 1)} className="btn-ghost">
                    <ArrowLeft size={16} />
                    {t("Back")}
                  </button>
                ) : (
                  <div />
                )}

                {step < totalSteps ? (
                  <button
                    onClick={() => canProceed() && setStep(step + 1)}
                    disabled={!canProceed()}
                    className="btn-primary"
                  >
                    {t("Continue")}
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    onClick={handleSubmit}
                    disabled={submitting || (captchaConfigured && !turnstileToken)}
                    className="btn-primary"
                  >
                    <Send size={16} />
                    {submitting ? t("Sending...") : dict.consultation.form.submit}
                  </button>
                )}
              </div>

              {error && (
                <p className="mt-4 text-center text-sm text-[var(--color-error)]" role="alert">
                  {error}
                </p>
              )}

              <p className="mt-4 text-center text-xs text-muted">
                {dict.consultation.guarantee}
              </p>
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
