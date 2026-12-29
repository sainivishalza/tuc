"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Globe, ChevronDown } from "lucide-react";
import { locales, localeNames, type Locale } from "@/lib/i18n";

export default function LanguageSwitcher({ locale, onDark = false }: { locale: Locale; onDark?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function switchTo(next: Locale) {
    const rest = pathname.split("/").slice(2).join("/");
    router.push(`/${next}${rest ? `/${rest}` : ""}`);
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${onDark ? "border-white/25 text-white hover:border-white/50" : "border-border text-foreground/80 hover:border-foreground/30 hover:text-foreground"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Globe size={15} />
        {localeNames[locale]}
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          role="listbox"
          className={`glass-strong absolute z-50 mt-2 w-36 overflow-hidden rounded-xl py-1 ${onDark ? "bottom-full start-0 mb-2" : "end-0"}`}
        >
          {locales.map((l) => (
            <button
              key={l}
              role="option"
              aria-selected={l === locale}
              onClick={() => switchTo(l)}
              className={`block w-full px-3 py-2 text-start text-sm transition hover:bg-surface-2 ${
                l === locale ? "font-semibold text-accent" : "text-foreground/80"
              }`}
            >
              {localeNames[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
