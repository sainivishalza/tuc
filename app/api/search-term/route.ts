import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { cleanTerm } from "@/lib/searchTerms";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  if (!(await checkRateLimit(`search:${ip}`)).allowed) return new Response(null, { status: 429 });
  await recordFailedAttempt(`search:${ip}`, { maxAttempts: 30, windowMs: 10 * 60_000 });

  const input = (await request.json().catch(() => null)) as { term?: unknown; results?: unknown } | null;
  const term = cleanTerm(input?.term);
  if (term) {
    const supabase = getSupabaseAdminClient();
    const { data } = await supabase.from("search_terms").select("times").eq("term", term).maybeSingle();
    const results = Math.max(0, Math.trunc(Number(input?.results)) || 0);
    await supabase.from("search_terms").upsert({ term, times: (data?.times ?? 0) + 1, results, last_at: new Date().toISOString() });
  }
  return new Response(null, { status: 204 });
}
