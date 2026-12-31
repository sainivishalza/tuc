"use client";

import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/whatsapp";
import { trackCtaClick } from "@/lib/analytics";
import { usePathname } from "next/navigation";

/** In the header up to 88rem, where there is no empty margin; in the side margin above that. It never sits on page text. */
export default function WhatsAppFloat({ message }: { message: string }) {
  const pathname = usePathname() ?? "/";

  return (
    <a
      href={whatsappLink(message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      title="WhatsApp"
      onClick={() => trackCtaClick("WhatsApp Float", pathname)}
      className="fixed end-16 top-3 z-[55] flex h-11 w-11 items-center justify-center rounded-full bg-[#128C7E] text-white shadow-md shadow-black/20 hover:scale-105 active:scale-95 sm:end-[5rem] xl:hidden min-[88rem]:bottom-5 min-[88rem]:end-5 min-[88rem]:top-auto min-[88rem]:flex min-[88rem]:h-12 min-[88rem]:w-12"
    >
      <MessageCircle size={20} strokeWidth={1.8} />
    </a>
  );
}
