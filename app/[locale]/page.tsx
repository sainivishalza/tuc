import type { Metadata } from "next";
import { jsonLdHtml } from "@/lib/jsonLd";
import { savedFaqs } from "@/lib/faqStore";
import { locales, getDictionary, type Locale } from "@/lib/i18n";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import AnimatedStats from "@/components/AnimatedStats";
import TrustBadges from "@/components/TrustBadges";
import Services from "@/components/Services";
import ProductCategories from "@/components/ProductCategories";
import ProcessStory from "@/components/ProcessStory";
import LazyPlanMatchQuiz from "@/components/LazyPlanMatchQuiz";
import Pricing from "@/components/Pricing";
import WhyUs from "@/components/WhyUs";
import Testimonials from "@/components/Testimonials";
import LazyFreeTools from "@/components/LazyFreeTools";
import LazyQuoteWizard from "@/components/LazyQuoteWizard";
import FAQ from "@/components/FAQ";
import ContactCTA from "@/components/ContactCTA";
import Footer from "@/components/Footer";
import QuoteSection from "@/components/QuoteSection";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import { getApprovedTestimonials } from "@/lib/actions/testimonials";
import { getEntityJsonLd, getWebsiteJsonLd } from "@/lib/organizationSchema";
import { orgExtras } from "@/lib/orgData";
import { EN_TITLES } from "@/lib/seoTitles";
import { localeAlternates } from "@/lib/hreflang";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

// Fallback safety net — admin testimonial changes trigger on-demand
// revalidation immediately, this just guards against a missed call.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  const title = locale === "en" ? EN_TITLES.home : dict.meta.title;
  return {
    title,
    description: dict.meta.description,
    alternates: localeAlternates(locale),
    openGraph: {
      title,
      description: dict.meta.description,
      locale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: dict.meta.description,
    },
  };
}

export default async function LocalePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  const testimonials = await getApprovedTestimonials();

  const jsonLd = getEntityJsonLd(dict.meta.description, await orgExtras());

  const own = await savedFaqs(locale);
  const faqItems = own.length ? own : dict.faq.items;
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(getWebsiteJsonLd()) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(faqJsonLd) }}
      />
      <Header dict={dict} locale={locale} />
      <div aria-hidden className="scroll-progress" />
      <main id="main">
        <Hero dict={dict} locale={locale} />
        <AnimatedStats dict={dict} />
        <TrustBadges dict={dict} />
        <Services dict={dict} locale={locale} />
        <ProductCategories dict={dict} locale={locale} />
        <ProcessStory dict={dict} />
        <LazyPlanMatchQuiz dict={dict} />
        <Pricing dict={dict} />
        <WhyUs dict={dict} />
        <Testimonials dict={dict} testimonials={testimonials} />
        <LazyFreeTools dict={dict} />
        <LazyQuoteWizard dict={dict} />
        <FAQ dict={own.length ? { ...dict, faq: { ...dict.faq, items: own } } : dict} />
        <QuoteSection dict={dict} locale={locale} />
        <ContactCTA dict={dict} />
      </main>
      <Footer dict={dict} locale={locale} />
      <WhatsAppFloat message={dict.contact.whatsappMessage} />
    </>
  );
}
