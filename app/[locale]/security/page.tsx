import type { Metadata } from "next";
import Image from "next/image";
import { jsonLdHtml } from "@/lib/jsonLd";
import { locales, getDictionary, type Locale } from "@/lib/i18n";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import LazyContactCTA from "@/components/LazyContactCTA";
import { getOrganizationJsonLd } from "@/lib/organizationSchema";
import { localeAlternates } from "@/lib/hreflang";
import {
  Lock,
  ShieldCheck,
  Bot,
  FileCheck2,
  KeyRound,
  SearchCheck,
  BadgeCheck,
  Download,
} from "lucide-react";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return {
    title: `${dict.security.title} — The Unique Choice`,
    description: dict.security.subtitle,
    alternates: localeAlternates(locale, "/security"),
  };
}

const icons = [Lock, ShieldCheck, Bot, FileCheck2, KeyRound, SearchCheck];

export default async function SecurityPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  const jsonLd = getOrganizationJsonLd(dict.security.subtitle);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
      />
      <Header dict={dict} locale={locale} />
      <main id="main">
        {/* Hero */}
        <section className="relative px-4 pt-28 pb-16 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="brand-gradient mb-4 inline-block rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
              {dict.security.badge}
            </span>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
              {dict.security.title}
            </h1>
            <p className="mt-5 text-base text-muted sm:text-lg">
              {dict.security.subtitle}
            </p>
          </div>
        </section>

        {/* Practices */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {dict.security.practices.map((p, i) => {
                const Icon = icons[i % icons.length];
                return (
                  <div
                    key={p.title}
                    className="glass-strong flex flex-col gap-3 rounded-2xl p-6 transition-all duration-300 hover:-translate-y-0.5"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 text-accent">
                      <Icon size={20} />
                    </div>
                    <h3 className="font-display text-sm font-semibold sm:text-base">
                      {p.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted sm:text-sm">
                      {p.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Legal registration */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-accent-ink">
                <BadgeCheck size={14} />
                {dict.security.licenses.heading}
              </span>
              <p className="text-sm text-muted sm:text-base">
                {dict.security.licenses.subtitle}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {dict.security.licenses.items.map((item) => (
                <div
                  key={item.regNumber}
                  className="glass-strong flex flex-col gap-4 rounded-2xl p-5"
                >
                  <a href={item.image} target="_blank" rel="noopener" className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-white">
                    <Image
                      src={item.image}
                      alt={`${item.entity} — ${item.jurisdiction}`}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-contain"
                    />
                  </a>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      {item.jurisdiction}
                    </span>
                    <h3 className="font-display mt-1 text-sm font-semibold leading-snug sm:text-base">
                      {item.entity}
                    </h3>
                  </div>
                  <div className="space-y-1.5 text-xs text-muted sm:text-sm">
                    <p>
                      <span className="font-medium text-foreground">
                        {item.regLabel}:
                      </span>{" "}
                      {item.regNumber}
                    </p>
                    <p>{item.address}</p>
                    <p className="text-[11px] text-muted/80 sm:text-xs">
                      {item.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Company profile downloads */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="glass-strong rounded-2xl p-8 sm:p-10">
              <h3 className="font-display text-lg font-semibold sm:text-xl">
                {dict.security.profiles.heading}
              </h3>
              <p className="mt-2 text-sm text-muted sm:text-base">
                {dict.security.profiles.subtitle}
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {dict.security.profiles.items.map((item) => (
                  <a
                    key={item.file}
                    href={item.file}
                    download
                    className="flex flex-col items-center gap-2 rounded-xl border border-border p-4 text-center transition hover:border-accent/40"
                  >
                    <Download size={18} className="text-accent" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>

        <LazyContactCTA dict={dict} />
      </main>
      <Footer dict={dict} locale={locale} />
      <WhatsAppFloat message={dict.contact.whatsappMessage} />
    </>
  );
}
