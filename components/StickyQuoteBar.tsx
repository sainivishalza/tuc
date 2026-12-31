"use client";

import { usePathname } from "next/navigation";
import { FileText, MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/whatsapp";
import { retailMessage } from "@/lib/retailPages";

/** On phones: the two ways to ask, always at hand. Scrolls to the form where the page has one. */
export default function StickyQuoteBar({ locale, quote, message }: { locale: string; quote: string; message: string }) {
  const path = usePathname() ?? "";
  const prefill = retailMessage(path.split("/sourcing/")[1] ?? "") ?? message;
  return (
    <>
      <div aria-hidden="true" className="h-[4.5rem] bg-brand-navy md:hidden" />
      <nav className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-border bg-surface px-3 py-2 md:hidden">
        <a
          href={`/${locale}/sourcing-requests/new#quote`}
          onClick={(e) => {
            const form = document.getElementById("quote");
            if (!form) return;
            e.preventDefault();
            form.scrollIntoView({ behavior: "smooth" });
          }}
          className="btn-primary min-h-11 flex-1 justify-center"
        >
          <FileText size={16} />
          {quote}
        </a>
        <a href={whatsappLink(prefill)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#128C7E] text-sm font-semibold text-white">
          <MessageCircle size={16} />
          WhatsApp
        </a>
      </nav>
    </>
  );
}
