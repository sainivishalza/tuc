import { LEGAL } from "@/lib/legal";
import Link from "next/link";
import Image from "next/image";
import { MessageCircle, MapPin } from "lucide-react";
import { getSiteTheme } from "@/lib/actions/theme";
import type { Dictionary, Locale } from "@/lib/i18n";
import { whatsappLink } from "@/lib/whatsapp";
import NewsletterForm from "./NewsletterForm";
import { emptySections } from "@/lib/emptySections";
import { OFFICES } from "@/lib/organizationSchema";

export default async function Footer({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const [theme, empty] = await Promise.all([getSiteTheme(), emptySections(locale)]);
  const year = new Date().getFullYear();

  return (
    <footer>
      {/* This CTA strip stays on the page's own light background — only
          the footer content below it (logo, link columns, copyright)
          switches to the dark band, so the dark tone reads as "the
          footer" and not as a continuation of whatever section sits
          above it on the page. */}
      <div className="border-b border-border bg-background px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div>
            <h3 className="font-display text-base font-semibold text-foreground">
              {dict.footer.tagline}
            </h3>
          </div>
          <a
            href={whatsappLink(dict.contact.whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary btn-sm"
          >
            <MessageCircle size={16} />
            {dict.nav.chatWhatsapp}
          </a>
        </div>
      </div>

      <div className="grid-texture-dark bg-brand-navy text-white/70">
        <div className="px-4 py-12 sm:px-6">
          <div className="mx-auto grid max-w-6xl gap-x-10 gap-y-12 sm:grid-cols-[1.1fr_1fr_1fr_1fr] sm:gap-y-10">
            <div className="max-w-sm">
              <Link href={`/${locale}`} className="flex min-h-11 items-center gap-2.5">
                {theme.logo_url ? (
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                    <Image src={theme.logo_url} alt="" fill sizes="32px" className="object-contain" />
                  </span>
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-navy font-display text-sm font-semibold text-white">
                    U
                  </span>
                )}
                <span className="font-display text-base font-semibold text-white">
                  <span className="text-accent">The Unique</span> Choice
                </span>
              </Link>
              <p className="mt-3 text-sm text-white/60">{dict.footer.tagline}</p>
              <NewsletterForm dict={dict} locale={locale} />
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/40">
                {dict.footer.servicesLabel}
              </h4>
              <ul className="mt-3 flex flex-col gap-2 text-sm text-white/70">
                {dict.services.items.slice(0, 5).map((s) => (
                  <li key={s.title}><a href={`/${locale}#services`} className="inline-flex min-h-8 items-center hover:text-white">{s.title}</a></li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/40">
                {dict.footer.companyLabel}
              </h4>
              <ul className="mt-2 grid grid-cols-2 gap-x-4 text-sm text-white/70 sm:flex sm:flex-col [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center sm:[&_a]:min-h-8">
                <li>
                  <Link href={`/${locale}/about`} className="hover:text-white">
                    {dict.nav.about}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/contact`} className="hover:text-white">
                    {dict.nav.contactPage}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/security`} className="hover:text-white">
                    {dict.security.title}
                  </Link>
                </li>
                <li>
                  <a href={`/${locale}#services`} className="hover:text-white">
                    {dict.nav.services}
                  </a>
                </li>
                <li>
                  <a href={`/${locale}#faq`} className="hover:text-white">
                    {dict.nav.faq}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/40">
                {dict.footer.resourcesLabel}
              </h4>
              <ul className="mt-2 grid grid-cols-2 gap-x-4 text-sm text-white/70 sm:flex sm:flex-col [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center sm:[&_a]:min-h-8">
                <li>
                  <Link href={`/${locale}/guide`} className="hover:text-white">
                    {dict.guide.navLabel}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/sourcing-requests/new#quote`} className="hover:text-white">
                    {dict.quickQuote.getQuote}
                  </Link>
                </li>
                {!empty.caseStudies && (
                <li>
                  <Link href={`/${locale}/case-studies`} className="hover:text-white">
                    {dict.caseStudies.title}
                  </Link>
                </li>
                )}
                <li>
                  <Link href={`/${locale}/blog`} className="hover:text-white">
                    {dict.nav.blog}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/sourcing`} className="hover:text-white">
                    {dict.categories.title}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/glossary`} className="hover:text-white">
                    {dict.glossary.title}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/hs-code`} className="hover:text-white">
                    {dict.extra.hsLink}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/scam-alerts`} className="hover:text-white">
                    {dict.extra.scamLink}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/shipping`} className="hover:text-white">
                    {dict.shipping.title}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/suppliers`} className="hover:text-white">
                    {dict.suppliers.navLabel}
                  </Link>
                </li>
                <li>
                  <Link href={`/${locale}/track`} className="hover:text-white">
                    {dict.nav.trackShipment}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 px-4 py-8 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white/40">{dict.footer.officesLabel}</h4>
            <ul className="mt-3 grid gap-x-8 gap-y-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
              {/* The same four, in the same order, in all three lists: city names, registered addresses, phones. */}
              {OFFICES.map((office, i) => (
                <li key={office.code}>
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    <MapPin size={14} aria-hidden className="shrink-0 text-white/40" />
                    {dict.footer.offices[i].label} — {dict.footer.offices[i].value}
                  </p>
                  <address dir="ltr" className="mt-1 not-italic leading-relaxed text-white/60 rtl:text-right">
                    {dict.security.licenses.items[i].address}
                  </address>
                  <a href={`tel:${office.telephone.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center text-white/80 hover:text-white sm:min-h-8">
                    <bdi dir="ltr">{office.telephone}</bdi>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-6xl text-xs text-white/40">
            © {year} The Unique Choice. {dict.footer.rights}{" "}
            <Link href={`/${locale}/privacy`} className="ms-3 inline-block py-1 underline hover:text-white">{(LEGAL[locale] ?? LEGAL.en).privacy.title}</Link>
            <Link href={`/${locale}/terms`} className="ms-3 inline-block py-1 underline hover:text-white">{(LEGAL[locale] ?? LEGAL.en).terms.title}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
