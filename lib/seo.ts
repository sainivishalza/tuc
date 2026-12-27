/** Titles and descriptions cut to what a search result shows, breadcrumbs, and the sitemap's language links. */
import { locales } from "@/lib/i18n";

const SITE = "https://theuniquechoice.com";

/** The brand is added only while the whole title still fits. */
export function pageTitle(title: string): string {
  const full = `${title} — The Unique Choice`;
  return full.length <= 65 ? full : title;
}

export function pageDescription(text: string | null | undefined): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= 160) return clean;
  const cut = clean.slice(0, 157);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 100 ? cut.lastIndexOf(" ") : 157).replace(/[.,;:—-]+$/, "")}…`;
}

export function breadcrumbs(locale: string, trail: [name: string, path: string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}/${locale}${path}` })),
  };
}

/** Adds, to each address, the same page in the other languages, where the list really has it. */
export function withLanguages<T extends { url: string }>(entries: T[]) {
  const parts = (url: string) => url.match(new RegExp(`^(${SITE})/(${locales.join("|")})(/.*)?$`));
  const known = new Set(entries.map((e) => e.url));
  return entries.map((entry) => {
    const match = parts(entry.url);
    if (!match) return entry;
    const languages = Object.fromEntries(locales.map((l) => [l, `${SITE}/${l}${match[3] ?? ""}`]).filter(([, url]) => known.has(url)));
    return Object.keys(languages).length > 1 ? { ...entry, alternates: { languages } } : entry;
  });
}
