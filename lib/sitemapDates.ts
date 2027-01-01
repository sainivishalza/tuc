import { getSupabasePublicClient } from "@/lib/supabase/publicClient";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { locales } from "@/lib/i18n";

const LISTS = [
  { table: "blog_posts", path: "blog" },
  { table: "category_pages", path: "sourcing" },
  { table: "case_studies", path: "case-studies" },
  { table: "shipping_routes", path: "shipping" },
] as const;

/** Address path (after the site name) to the row's real last change. Anything not found gets no date at all. */
export async function pageDates(): Promise<Map<string, string>> {
  const dates = new Map<string, string>();
  try {
    const open = getSupabasePublicClient();
    for (const { table, path } of LISTS) {
      const { data } = await open.from(table).select("locale, slug, updated_at").eq("status", "published");
      for (const r of (data ?? []) as { locale: string; slug: string; updated_at: string | null }[]) if (r.updated_at) dates.set(`/${r.locale}/${path}/${r.slug}`, r.updated_at);
    }
    const admin = getSupabaseAdminClient();
    for (const [table, path] of [["suppliers", "suppliers"], ["supplier_products", "products"]] as const) {
      const { data } = await admin.from(table).select("id, updated_at").limit(5000);
      for (const r of (data ?? []) as { id: string; updated_at: string | null }[]) if (r.updated_at) for (const l of locales) dates.set(`/${l}/${path}/${r.id}`, r.updated_at);
    }
  } catch {
    // A sitemap without dates is still a good sitemap.
  }
  return dates;
}

export function withDates<T extends { url: string }>(entries: T[], dates: Map<string, string>, base: string) {
  return entries.map((entry) => {
    const changed = dates.get(entry.url.slice(base.length));
    return changed ? { ...entry, lastModified: changed } : entry;
  });
}
