import Link from "next/link";
import Image from "next/image";
import { getSiteTheme } from "@/lib/actions/theme";
import HeaderMobileMenu from "./HeaderMobileMenu";
import HeaderMoreMenu from "./HeaderMoreMenu";
import LanguageSwitcher from "./LanguageSwitcher";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n";
import { whatsappLink } from "@/lib/whatsapp";
import { emptySections } from "@/lib/emptySections";
import { MessageCircle } from "lucide-react";

export default async function Header({
  dict,
  locale,
}: {
  dict: Dictionary;
  locale: Locale;
}) {
  const [theme, empty] = await Promise.all([getSiteTheme(), emptySections(locale)]);
  const quoteLink = { href: `/${locale}/sourcing-requests/new#quote`, label: dict.quickQuote.getQuote };

  // These words are longer and push the row past the page edge.
  const longWords = locale === "ru" || locale === "hi" || locale === "ar";
  const whyUs = { href: `/${locale}#why-us`, label: dict.nav.whyUs };
  const pageLinks = [
    { href: `/${locale}#services`, label: dict.nav.services },
    { href: `/${locale}#pricing`, label: dict.nav.pricing },
    { href: `/${locale}#how-it-works`, label: dict.nav.howItWorks },
    ...(longWords ? [] : [whyUs]),
    { href: `/${locale}#faq`, label: dict.nav.faq },
    { href: `/${locale}/blog`, label: dict.nav.blog },
  ];
  // Real pages, but lower-traffic than the anchor links above — grouped
  // under a "More" menu on desktop instead of competing for room in an
  // already nine-item-long nav row (still every one of these is also
  // linked from the footer's own site map).
  const moreLinks = [
    ...(longWords ? [whyUs] : []),
    { href: `/${locale}/sourcing`, label: dict.categories.title },
    quoteLink,
    ...(empty.products ? [] : [{ href: `/${locale}/products`, label: dict.products.navLabel }]),
    { href: `/${locale}/sourcing-requests`, label: dict.sourcingRequests.navLabel },
    ...(empty.caseStudies ? [] : [{ href: `/${locale}/case-studies`, label: dict.caseStudies.title }]),
    { href: `/${locale}/track`, label: dict.nav.trackShipment },
  ];
  // Kept out of the primary nav row — an account link reads as a
  // different kind of action than a page link, so it sits beside the
  // language switcher instead of competing for room in an already-long
  // nav list. Still included in the mobile menu's full link list.
  const accountLink = { href: "/portal/login", label: dict.extra.clientLogin };
  const links = [...pageLinks, ...moreLinks, accountLink];

  return (
    <header className="sticky top-0 z-50 w-full">
      <div className="w-full border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href={`/${locale}`} className="flex shrink-0 items-center gap-2.5">
            {theme.logo_url ? (
              // Fixed-size box regardless of the uploaded image's own
              // dimensions/aspect ratio — object-contain scales it to fit
              // without stretching or disturbing the header layout.
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded bg-white max-[24rem]:hidden">
                <Image src={theme.logo_url} alt="" fill sizes="36px" className="object-contain" />
              </span>
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded bg-brand-navy font-display text-base font-semibold text-white max-[24rem]:hidden">
                U
              </span>
            )}
            <span className="font-display text-sm font-semibold tracking-tight whitespace-nowrap text-foreground min-[22.5rem]:text-base sm:text-xl">
              <span className="text-accent">The Unique</span> Choice
            </span>
          </Link>

          <nav className="hidden items-center gap-3 xl:flex min-[88rem]:gap-5">
            {pageLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="group relative whitespace-nowrap text-sm font-medium text-foreground/70 transition hover:text-foreground"
              >
                {l.label}
                <span className="absolute -bottom-1 start-0 h-0.5 w-0 bg-accent transition-all duration-300 group-hover:w-full" />
              </a>
            ))}
            <HeaderMoreMenu label={dict.nav.more} links={moreLinks} />
          </nav>

          <div className="hidden shrink-0 items-center gap-2 xl:flex min-[88rem]:gap-4">
            <a href={quoteLink.href} className={`${longWords ? "hidden min-[96rem]:inline-flex" : "inline-flex"} min-h-11 items-center whitespace-nowrap text-[13px] font-semibold text-accent-ink underline-offset-4 hover:underline`}>
              {quoteLink.label}
            </a>
            <a
              href={accountLink.href}
              className="group relative whitespace-nowrap text-[13px] font-medium text-foreground/70 transition hover:text-foreground"
            >
              {accountLink.label}
              <span className="absolute -bottom-1 start-0 h-0.5 w-0 bg-accent transition-all duration-300 group-hover:w-full" />
            </a>
            <LanguageSwitcher locale={locale} />
            <a
              href={whatsappLink(dict.contact.whatsappMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary btn-sm whitespace-nowrap"
            >
              <MessageCircle size={16} />
              {dict.nav.chatWhatsapp}
            </a>
            {/* Room for the chat button (ChatBox). */}
            <span aria-hidden="true" className="w-9 shrink-0 min-[88rem]:hidden" />
          </div>

          {/* Room for the WhatsApp and chat buttons. */}
          <span aria-hidden="true" className="ms-auto w-20 shrink-0 xl:hidden" />
          <HeaderMobileMenu links={links} locale={locale} dict={dict} />
        </div>
      </div>
    </header>
  );
}
