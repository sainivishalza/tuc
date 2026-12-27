import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { readJson } from "@/lib/readLimited";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { takeAttempt } from "@/lib/rateLimit";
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
  const input = (await readJson(request)) ?? {};
  const email = String(input.email ?? "").trim().toLowerCase();
  if (!validEmail(email)) return Response.json({ ok: false }, { status: 422 });
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  if (!(await takeAttempt(`draft:${ip}`, { maxAttempts: 10, windowMs: 60 * 60_000 })).allowed) return Response.json({ ok: false }, { status: 429 });
  const table = getSupabaseAdminClient().from("quote_drafts");
  // The browser that asked for a reminder gets a mark for that address; only it can take the reminder back.
  const jar = await cookies();
  const mark = createHmac("sha256", `draft:${process.env.PORTAL_SESSION_SECRET ?? ""}`).update(email).digest("base64url");
  if (input.remind !== true) {
    if (jar.get("tuc_draft")?.value === mark) await table.delete().eq("email", email).is("reminded_at", null);
    return Response.json({ ok: true });
  }
  const locale = (locales as readonly string[]).includes(String(input.locale)) ? String(input.locale) : "en";
  // An address already reminded is never written to again for a new draft.
  const { error } = await table.upsert({ email, name: String(input.name ?? "").trim().slice(0, 100), product: String(input.product ?? "").trim().slice(0, 100), locale }, { onConflict: "email", ignoreDuplicates: true });
  if (!error) jar.set("tuc_draft", mark, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 86_400 });
  return Response.json({ ok: !error });
}
