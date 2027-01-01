import { getPublishedCategories } from "@/lib/actions/categoryPages";
import { getPublishedRoutes } from "@/lib/actions/shippingRoutes";
import { retailPagesList } from "@/lib/retailPages";
import { relatedPages, type PageLink } from "@/lib/related";
import { getDictionary, type Locale } from "@/lib/i18n";
import type { BlogPost } from "@/lib/supabase/types";

export async function relatedFor(locale: Locale, post: BlogPost): Promise<PageLink[]> {
  const [categories, routes, dict] = await Promise.all([getPublishedCategories(locale), getPublishedRoutes(locale), getDictionary(locale)]);
  const retail = locale === "en" ? retailPagesList().filter((p) => !categories.some((c) => c.slug === p.slug)) : [];
  const pages: PageLink[] = [
    ...[...categories, ...retail].map((c) => ({ href: `/${locale}/sourcing/${c.slug}`, title: c.name, words: c.tagline })),
    ...routes.map((r) => ({ href: `/${locale}/shipping/${r.slug}`, title: `${dict.shipping.title}: ${r.destination_name}`, words: r.destination_name })),
  ];
  const article = [post.title, post.excerpt, post.summary, ...post.body.map((b) => ("text" in b ? b.text : ""))].join(" ");
  return relatedPages(article, pages, [
    { href: `/${locale}/sourcing`, title: dict.categories.title, words: "" },
    { href: `/${locale}/shipping`, title: dict.shipping.title, words: "" },
  ]);
}
