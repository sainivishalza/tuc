import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getDictionary, type Locale } from "@/lib/i18n";
import { localeAlternates } from "@/lib/hreflang";
import { LEGAL } from "@/lib/legal";
import { pageDescription, pageTitle } from "@/lib/seo";

type Kind = "privacy" | "terms";

export function legalMetadata(locale: Locale, kind: Kind): Metadata {
  const page = (LEGAL[locale] ?? LEGAL.en)[kind];
  return { title: pageTitle(page.title), description: pageDescription(page.intro), alternates: localeAlternates(locale, `/${kind}`) };
}

export default async function LegalText({ locale, kind }: { locale: Locale; kind: Kind }) {
  const dict = await getDictionary(locale);
  const page = (LEGAL[locale] ?? LEGAL.en)[kind];
  return (
    <>
      <Header dict={dict} locale={locale} />
      <main id="main" className="px-4 pt-20 pb-20 sm:px-6">
        <article className="mx-auto max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{page.title}</h1>
          <p className="mt-4 text-base text-muted">{page.intro}</p>
          <p className="mt-2 text-sm text-muted">{page.updated}</p>
          {page.sections.map((section) => (
            <section key={section.heading} className="mt-10">
              <h2 className="font-display text-xl font-semibold">{section.heading}</h2>
              <ul className="mt-3 list-disc space-y-2 ps-5 text-base leading-relaxed">
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          ))}
        </article>
      </main>
      <Footer dict={dict} locale={locale} />
    </>
  );
}
