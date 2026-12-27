import { takeAttempt } from "@/lib/rateLimit";
import { readJson } from "@/lib/readLimited";
import { askAi } from "@/lib/ai/store";
import { hsMessages, readHsAnswer } from "@/lib/hsCode";
import { localeNames, locales, type Locale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const input = (await readJson(request)) ?? {};
  const product = String(input.product ?? "").trim().slice(0, 300);
  if (product.length < 3) return Response.json({ codes: [] }, { status: 422 });
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  for (const [key, maxAttempts, windowMs] of [[`hs:${ip}`, 10, 60 * 60_000], [`hs-day:${ip}`, 30, 24 * 60 * 60_000], ["hs:all", 200, 24 * 60 * 60_000]] as const) {
    if (!(await takeAttempt(key, { maxAttempts, windowMs })).allowed) return Response.json({ codes: [], busy: true }, { status: 429 });
  }
  const locale = (locales as readonly string[]).includes(String(input.locale)) ? (input.locale as Locale) : "en";
  const answer = await askAi(hsMessages(product, localeNames[locale]), { timeoutMs: 15_000, budgetMs: 25_000 });
  return Response.json({ codes: answer ? readHsAnswer(answer.text) : [], busy: !answer });
}
