import { notFound } from "next/navigation";
import type { Metadata } from "next";
import RootShell, { rootMetadata } from "@/components/RootShell";
import { getSiteTheme } from "@/lib/actions/theme";
import { locales, getDictionary, type Locale } from "@/lib/i18n";
import StickyQuoteBar from "@/components/StickyQuoteBar";
import ChatBox from "@/components/ChatBox";
import MetaPixel from "@/components/MetaPixel";
import { pixelFor } from "@/lib/socialStore";

export { rootViewport as viewport } from "@/components/RootShell";

export async function generateMetadata(): Promise<Metadata> {
  const { bing_verification: bing } = await getSiteTheme();
  return bing ? { ...rootMetadata, verification: { ...rootMetadata.verification, other: { "msvalidate.01": bing } } } : rootMetadata;
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // Any one-word address lands here; without this it showed the home page with a 200.
  if (!(locales as readonly string[]).includes(locale)) notFound();
  const [pixel, dict] = await Promise.all([pixelFor(), getDictionary(locale as Locale)]);
  return (
    <RootShell lang={locale}>
      {/* Marks the public marketing site specifically — scopes the global
          amber focus-visible ring (see globals.css) away from /admin and
          /portal, which keep their own separate focus-ring conventions. */}
      <div className="site-shell">
        {children}
        <ChatBox />
        <StickyQuoteBar locale={locale} quote={dict.quickQuote.getQuote} message={dict.contact.whatsappMessage} />
        {pixel && <MetaPixel pixelId={pixel} lang={locale} />}
      </div>
    </RootShell>
  );
}
