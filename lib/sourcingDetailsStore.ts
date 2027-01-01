import { getSupabasePublicClient } from "@/lib/supabase/publicClient";
import type { SourcingDetails } from "@/lib/sourcingDetails.shared";

/** The facts saved for a sourcing page, in this language or in English. Null when nothing is saved. */
export async function sourcingDetails(locale: string, slug: string): Promise<SourcingDetails | null> {
  const { data, error } = await getSupabasePublicClient().from("sourcing_details").select("*").eq("slug", slug).in("locale", [locale, "en"]);
  if (error || !data?.length) return null;
  const rows = data as SourcingDetails[];
  return rows.find((r) => r.locale === locale) ?? rows[0];
}
