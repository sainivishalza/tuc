/** The read-only public API: what a visitor can already see on the site, as JSON. */
import "server-only";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";

export async function apiList(request: Request, load: () => Promise<unknown[]>): Promise<Response> {
  const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" };
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  if (!(await checkRateLimit(`api:${ip}`)).allowed) return Response.json({ error: "Too many requests." }, { status: 429 });
  await recordFailedAttempt(`api:${ip}`, { maxAttempts: 60, windowMs: 60_000 });

  const all = await load();
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Math.trunc(Number(params.get("page"))) || 1);
  const data = all.slice((page - 1) * 24, page * 24);
  return Response.json({ data, meta: { page, per_page: 24, total: all.length } }, { headers });
}
