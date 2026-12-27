import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { askAi } from "@/lib/ai/store";
import { hsMessages, readHsAnswer } from "@/lib/hsCode";
import { localeNames, locales, type Locale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const input = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const product = String(input.product ?? "").trim();
  if (product.length < 3) return Response.json({ codes: [] }, { status: 422 });
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  for (const [key, maxAttempts, windowMs] of [[`hs:${ip}`, 10, 60 * 60_000], ["hs:all", 200, 24 * 60 * 60_000]] as const) {
    if (!(await checkRateLimit(key)).allowed) return Response.json({ codes: [], busy: true }, { status: 429 });
    await recordFailedAttempt(key, { maxAttempts, windowMs });
  }
  const locale = (locales as readonly string[]).includes(String(input.locale)) ? (input.locale as Locale) : "en";
  const answer = await askAi(hsMessages(product, localeNames[locale]), { timeoutMs: 15_000, budgetMs: 25_000 });
  return Response.json({ codes: answer ? readHsAnswer(answer.text) : [], busy: !answer });
}
