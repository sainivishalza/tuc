import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { flagOn } from "@/lib/flagStore";
import { validEmail } from "@/lib/ai/lead";
import { locales } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ on: await flagOn("formReminder") });
}

/** Saved only when the visitor ticks the box, and removed when they untick it. */
export async function POST(request: Request) {
  if (!(await flagOn("formReminder"))) return Response.json({ ok: false }, { status: 404 });
  const input = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const email = String(input.email ?? "").trim().toLowerCase();
  if (!validEmail(email)) return Response.json({ ok: false }, { status: 422 });
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  if (!(await checkRateLimit(`draft:${ip}`)).allowed) return Response.json({ ok: false }, { status: 429 });
  await recordFailedAttempt(`draft:${ip}`, { maxAttempts: 10, windowMs: 60 * 60_000 });
  const table = getSupabaseAdminClient().from("quote_drafts");
  if (input.remind !== true) {
    await table.delete().eq("email", email).is("reminded_at", null);
    return Response.json({ ok: true });
  }
  const locale = (locales as readonly string[]).includes(String(input.locale)) ? String(input.locale) : "en";
  // An address already reminded is never written to again for a new draft.
  const { error } = await table.upsert({ email, name: String(input.name ?? "").trim().slice(0, 100), product: String(input.product ?? "").trim().slice(0, 100), locale }, { onConflict: "email", ignoreDuplicates: true });
  return Response.json({ ok: !error });
}
