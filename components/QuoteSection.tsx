import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { whatsappLink } from "@/lib/whatsapp";
import QuickQuoteForm from "./QuickQuoteForm";

export default function QuoteSection({ dict, locale, category, message }: { dict: Dictionary; locale: Locale; category?: string; message?: string }) {
  const t = dict.quickQuote;
  return (
    <section id="quote" className="scroll-mt-24 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-2xl font-bold">{t.heading}</h2>
        <p className="mt-2 mb-6 text-sm text-muted">{t.intro}</p>
        <QuickQuoteForm t={t} seo={dict.seo} category={category} />
        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-6 text-sm">
          <a href={whatsappLink(message ?? dict.contact.whatsappMessage)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-medium underline">
            <MessageCircle size={16} />
            {dict.nav.chatWhatsapp}
          </a>
          <Link href={`/${locale}/bulk-quote`} className="inline-flex min-h-11 items-center underline">{dict.bulkQuote.linkText}</Link>
        </p>
      </div>
    </section>
  );
}
