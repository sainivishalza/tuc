"use client";

import { useEffect } from "react";
import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/whatsapp";
import { trackCtaClick } from "@/lib/analytics";
import { usePathname } from "next/navigation";

/** Hides both round buttons on phones when they would be in the way. */
function useStepAside() {
  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    let hidden = false;
    const typing = () => !!document.activeElement?.matches("input, textarea, select");
    const set = (next: boolean) => {
      hidden = next;
      root.dataset.float = next ? "hidden" : "shown";
    };
    const onScroll = () => {
      const y = window.scrollY;
      const atEnd = y + window.innerHeight > root.scrollHeight - 160;
      if (atEnd || typing()) set(true);
      else if (Math.abs(y - last) > 8) set(y > last && y > 200);
      else set(hidden);
      last = y;
    };
    const onFocus = () => set(typing());
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
      delete root.dataset.float;
    };
  }, []);
}

export default function WhatsAppFloat({ message }: { message: string }) {
  const pathname = usePathname() ?? "/";
  useStepAside();

  return (
    <a
      href={whatsappLink(message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      title="WhatsApp"
      onClick={() => trackCtaClick("WhatsApp Float", pathname)}
      className="float-btn fixed bottom-5 end-5 z-50 flex h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-[#128C7E] text-white shadow-lg shadow-black/20 hover:scale-105 active:scale-95 sm:bottom-7 sm:end-7 2xl:w-32"
    >
      <MessageCircle size={22} strokeWidth={1.8} />
      <span className="hidden text-sm font-semibold 2xl:inline" dir="ltr">WhatsApp</span>
    </a>
  );
}
