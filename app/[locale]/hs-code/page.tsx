import type { Metadata } from "next";
import { getDictionary, locales, type Locale } from "@/lib/i18n";
import { localeAlternates } from "@/lib/hreflang";
import { TARIFF_SITES } from "@/lib/hsCode";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HsCodeTool from "@/components/HsCodeTool";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const { extra: t } = await getDictionary(locale);
  return { title: `${t.hsTitle} — The Unique Choice`, description: t.hsText, alternates: localeAlternates(locale, "/hs-code") };
}

export default async function HsCodePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  const t = dict.extra;
  return (
    <>
      <Header dict={dict} locale={locale} />
      <main id="main" className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{t.hsTitle}</h1>
        <p className="mb-8 mt-4 text-muted">{t.hsText}</p>
        <HsCodeTool t={t} locale={locale} />
        <h2 className="font-display mt-12 text-xl font-semibold">{t.hsCheck}</h2>
        <p className="mt-2 text-sm text-muted">{t.hsCheckText}</p>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
          {TARIFF_SITES.map((s) => <li key={s.place}><a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.place}</a></li>)}
        </ul>
      </main>
      <Footer dict={dict} locale={locale} />
    </>
  );
}
