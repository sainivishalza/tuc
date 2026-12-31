"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const KEY = "tuc-ads-measure";
const WORDS: Record<string, { ask: string; yes: string; no: string }> = {
  en: { ask: "May we use Meta's pixel to measure our ads on Facebook and Instagram? It sets cookies.", yes: "Allow", no: "No thanks" },
  hi: { ask: "क्या हम Facebook और Instagram पर अपने ads की गिनती के लिए Meta का pixel इस्तेमाल कर सकते हैं? यह cookies रखता है।", yes: "हाँ", no: "नहीं" },
  ar: { ask: "هل تسمح لنا باستخدام بكسل Meta لقياس إعلاناتنا على فيسبوك وإنستغرام؟ يستخدم ملفات تعريف الارتباط.", yes: "سماح", no: "لا شكرًا" },
};

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...args: unknown[]) => void; push?: unknown };
    _fbq?: unknown;
  }
}

/** Meta's standard pixel code, loaded only after the visitor says yes. */
function load(id: string) {
  if (window.fbq) return;
  const fbq = ((...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue!.push(args);
  }) as NonNullable<Window["fbq"]>;
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.push = fbq;
  window.fbq = fbq;
  window._fbq = fbq;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  fbq("init", id);
}

/** Counts visits for Meta ads, only with the visitor's yes. Nothing loads before that, and a no is remembered. */
export default function MetaPixel({ pixelId, lang }: { pixelId: string; lang: string }) {
  const [choice, setChoice] = useState<"yes" | "no" | null | "unknown">("unknown");
  const path = usePathname();

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    // Read once after the page is in the browser, where the saved choice lives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(saved === "yes" || saved === "no" ? saved : null);
  }, []);

  useEffect(() => {
    if (choice !== "yes") return;
    load(pixelId);
    window.fbq?.("track", "PageView");
  }, [choice, pixelId, path]);

  if (choice !== null) return null;
  const w = WORDS[lang] ?? WORDS.en;
  const pick = (c: "yes" | "no") => {
    window.localStorage.setItem(KEY, c);
    setChoice(c);
  };
  return (
    <div role="dialog" aria-label={w.ask} className="fixed inset-x-3 bottom-20 z-50 md:bottom-3 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-2xl border bg-white p-4 text-sm text-gray-800 shadow-lg">
      <p className="min-w-0 flex-1">{w.ask}</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => pick("no")} className="rounded-full border px-4 py-2">{w.no}</button>
        <button type="button" onClick={() => pick("yes")} className="rounded-full bg-gray-900 px-4 py-2 text-white">{w.yes}</button>
      </div>
    </div>
  );
}
