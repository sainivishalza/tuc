import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { takeAttempt } from "@/lib/rateLimit";
import { readJson } from "@/lib/readLimited";
import { cleanTerm } from "@/lib/searchTerms";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  if (!(await takeAttempt(`search:${ip}`, { maxAttempts: 30, windowMs: 10 * 60_000 })).allowed) return new Response(null, { status: 429 });

  const input = await readJson(request, 2000);
  const term = cleanTerm(input?.term);
  if (term) {
    const supabase = getSupabaseAdminClient();
    const { data } = await supabase.from("search_terms").select("times").eq("term", term).maybeSingle();
    const results = Math.max(0, Math.trunc(Number(input?.results)) || 0);
    await supabase.from("search_terms").upsert({ term, times: (data?.times ?? 0) + 1, results, last_at: new Date().toISOString() });
  }
  return new Response(null, { status: 204 });
}
