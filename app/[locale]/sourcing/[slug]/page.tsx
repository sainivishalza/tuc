import type { Metadata } from "next";
import { jsonLdHtml } from "@/lib/jsonLd";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BuyerQuestions from "@/components/BuyerQuestions";
import QuoteSection from "@/components/QuoteSection";
import PageFacts from "@/components/PageFacts";
import VideoBlock from "@/components/VideoBlock";
import { sourcingDetails } from "@/lib/sourcingDetailsStore";
import { retailTitle } from "@/lib/seoTitles";
import { day } from "@/lib/seoDates";
import { pageDescription } from "@/lib/seo";
import { retailMessage, retailPage, retailSlugs } from "@/lib/retailPages";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import ContactCTA from "@/components/ContactCTA";
import { getPublishedCategory, getAllPublishedCategorySlugs } from "@/lib/actions/categoryPages";
import { getOrganizationJsonLd } from "@/lib/organizationSchema";
import { localeAlternates } from "@/lib/hreflang";

export async function generateStaticParams() {
  const slugs = await getAllPublishedCategorySlugs();
  return [...slugs.map(({ locale, slug }) => ({ locale, slug })), ...retailSlugs.map((slug) => ({ locale: "en", slug }))];
}

// Fallback safety net — admin publish/edit actions trigger on-demand
// revalidation immediately, this just guards against a missed call.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const category = (await getPublishedCategory(locale, slug)) ?? retailPage(slug);
  if (!category) return {};
  // The built-in retailer pages carry their slug as id. Saved pages have a database id.
  const english = locale === "en" && category.id === slug;
  return {
    title: (english && retailTitle(slug)) || `${category.name} — The Unique Choice`,
    description: english && retailTitle(slug) ? pageDescription(category.intro) : category.tagline,
    alternates: localeAlternates(locale, `/sourcing/${slug}`, category.locale),
    openGraph: {
      title: category.name,
      description: category.tagline,
      type: "website",
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  const dict = await getDictionary(locale);
  const category = (await getPublishedCategory(locale, slug)) ?? retailPage(slug);

  if (!category) notFound();

  const details = await sourcingDetails(locale, slug);
  const builtIn = category.id === slug;
  // The two gadget pages are for different buyers, so each points to the other.
  const electronics = slug === "gadgets" ? await getPublishedCategory(locale, "electronics-gadgets") : null;

  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: category.name,
    name: `${category.name} Sourcing`,
    description: category.tagline,
    provider: getOrganizationJsonLd(category.intro),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: dict.categories.title,
        item: `https://theuniquechoice.com/${locale}/sourcing`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: category.name,
        item: `https://theuniquechoice.com/${locale}/sourcing/${category.slug}`,
      },
    ],
  };

  const faqJsonLd =
    category.faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: category.faq.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.a,
            },
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(serviceJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(faqJsonLd) }}
        />
      )}
      <Header dict={dict} locale={locale} />
      <main id="main">
        <section className="relative px-4 pt-28 pb-10 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Link
              href={`/${locale}/sourcing`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-foreground"
            >
              <ArrowLeft size={14} />
              {dict.categories.title}
            </Link>

            <h1 className="mt-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {category.name}
            </h1>
            <p className="mt-4 text-base text-muted sm:text-lg">
              {category.tagline}
            </p>
            <p className="page-summary mt-4 text-sm leading-relaxed text-muted sm:text-base">{category.intro}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-6 text-sm">
              <Link href={`/${locale}#pricing`} className="inline-flex min-h-11 items-center font-medium underline">{dict.seo.seePricing}</Link>
              {!builtIn && <span className="text-muted">{dict.seo.updatedOn} <time dateTime={category.updated_at}>{day(category.updated_at)}</time></span>}
            </p>
          </div>
        </section>

        <PageFacts dict={dict} details={details} />
        <VideoBlock url={details?.video_url} name={category.name} description={category.tagline} date={details?.updated_at ?? ""} />

        {category.highlights.length > 0 && (
          <section className="px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-3xl">
              <h2 className="font-display text-xl font-semibold sm:text-2xl">
                What we handle
              </h2>
              <ul className="mt-4 flex flex-col gap-2 ps-1">
                {category.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex gap-2 text-sm leading-relaxed text-muted sm:text-base"
                  >
                    <span className="text-accent-ink">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {category.faq.length > 0 && (
          <section className="px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-3xl">
              <h2 className="font-display text-xl font-semibold sm:text-2xl">
                FAQ
              </h2>
              <div className="mt-4 flex flex-col gap-4">
                {category.faq.map((item) => (
                  <div key={item.q}>
                    <p className="font-display text-sm font-semibold sm:text-base">
                      {item.q}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted sm:text-base">
                      {item.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {electronics && (
          <p className="mx-auto max-w-3xl px-4 py-4 text-sm leading-relaxed text-muted sm:px-6">
            This page is for shops and online sellers buying gadgets. For the wider category, see <Link href={`/${locale}/sourcing/electronics-gadgets`} className="underline">{electronics.name}</Link>.
          </p>
        )}
        {slug === "electronics-gadgets" && (
          <p className="mx-auto max-w-3xl px-4 pt-4 text-sm leading-relaxed text-muted sm:px-6">
            Running a shop or selling online? The retailer pages below cover accessories and <Link href={`/${locale}/sourcing/gadgets`} className="underline">gadgets for shops</Link>.
          </p>
        )}
        {slug === "electronics-gadgets" && (
          <nav className="px-4 py-4 sm:px-6">
            <ul className="mx-auto flex max-w-3xl flex-wrap gap-2">
              {retailSlugs.map((s) => (
                <li key={s}><Link href={`/${locale}/sourcing/${s}`} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-medium">{retailPage(s)!.name}</Link></li>
              ))}
            </ul>
          </nav>
        )}
        <BuyerQuestions locale={locale} />
        <QuoteSection dict={dict} locale={locale} category={category.name} message={retailMessage(slug) ?? `Hi! I want a quote for ${category.name}.`} />
        <ContactCTA dict={dict} />
      </main>
      <Footer dict={dict} locale={locale} />
      <WhatsAppFloat message={retailMessage(slug) ?? dict.contact.whatsappMessage} />
    </>
  );
}
