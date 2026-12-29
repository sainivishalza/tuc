import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary, locales, type Locale } from "@/lib/i18n";
import { localeAlternates } from "@/lib/hreflang";
import { SCAM_ALERTS } from "@/lib/scamAlerts";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const { extra: t } = await getDictionary(locale);
  return { title: `${t.scamTitle} — The Unique Choice`, description: t.scamText, alternates: localeAlternates(locale, "/scam-alerts") };
}

export default async function ScamAlertsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  const t = dict.extra;
  return (
    <>
      <Header dict={dict} locale={locale} />
      <main id="main" className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{t.scamTitle}</h1>
        <p className="mt-4 text-muted">{t.scamText}</p>
        <ol className="mt-10 flex flex-col gap-8">
          {(SCAM_ALERTS[locale] ?? SCAM_ALERTS.en).map((a) => (
            <li key={a.title} className="border-t border-border pt-6">
              <h2 className="font-display text-lg font-semibold">{a.title}</h2>
              <p className="mt-2 text-sm leading-relaxed"><span className="font-semibold">{t.scamSign}</span> {a.sign}</p>
              <p className="mt-2 text-sm leading-relaxed"><span className="font-semibold">{t.scamAct}</span> {a.act}</p>
            </li>
          ))}
        </ol>
        <div className="glass-strong mt-12 rounded-2xl p-6">
          <p className="font-semibold">{t.scamAsk}</p>
          <p className="mt-3 flex flex-wrap gap-5 text-sm font-semibold"><Link href={`/${locale}/contact`} className="underline">{dict.nav.contact}</Link><a href={`/${locale}#free-tools`} className="underline">{dict.tools.supplierRedFlags.title}</a></p>
        </div>
      </main>
      <Footer dict={dict} locale={locale} />
    </>
  );
}
