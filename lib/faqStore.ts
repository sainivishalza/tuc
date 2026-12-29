/** The home page questions the owner typed for a language. None saved, or no table: the built-in ones show. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export async function savedFaqs(locale: string): Promise<{ q: string; a: string }[]> {
  try {
    const { data } = await getSupabaseAdminClient().from("site_faqs").select("question, answer").eq("locale", locale).order("sort").order("created_at").limit(50);
    return (data ?? []).map((r) => ({ q: String(r.question), a: String(r.answer) }));
  } catch {
    return [];
  }
}
