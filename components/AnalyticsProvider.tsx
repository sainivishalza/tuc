"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackCtaClick, trackPageView } from "@/lib/analytics";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";

/**
 * Drop-in client component that records a pageview event
 * every time the pathname changes. No cookies, no external requests.
 */
export default function AnalyticsProvider() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) {
      trackPageView(pathname);
    }
  }, [pathname]);

  // Every WhatsApp button on the site, counted by the page it was pressed on.
  useEffect(() => {
    const count = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.(`a[href^="https://wa.me/${WHATSAPP_NUMBER}"]`)) trackCtaClick("WhatsApp", window.location.pathname);
    };
    document.addEventListener("click", count, true);
    return () => document.removeEventListener("click", count, true);
  }, []);

  return null;
}
