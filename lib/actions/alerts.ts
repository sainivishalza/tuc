"use server";

import { headers } from "next/headers";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { flagOn } from "@/lib/flagStore";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";
import { validEmail } from "@/lib/ai/lead";
import { verifyClientToken } from "@/lib/clientLinks";
import { getPublicProductById } from "@/lib/actions/supplierProducts";
import { alertLink } from "@/lib/alerts/run";
import { alertText } from "@/lib/alerts/text";
import { lowest } from "@/lib/alerts/match";
import { locales } from "@/lib/i18n";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface AlertRequest {
  email: string;
  locale: string;
  productId?: string;
  query?: string;
  categoryId?: string;
  maxPrice?: string;
}

/** Saved unconfirmed: nothing more is sent until the owner of the address presses Confirm. */
export async function requestAlert(input: AlertRequest): Promise<{ ok: boolean }> {
  if (!(await flagOn("alerts"))) return { ok: false };
  const email = String(input.email ?? "").trim().toLowerCase();
  if (!validEmail(email)) return { ok: false };
  const ip = (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  // By visitor and by address, so nobody can fill a stranger's mailbox.
  for (const [key, maxAttempts, windowMs] of [[`alert:${ip}`, 5, 60 * 60_000], [`alert:${email}`, 5, 24 * 60 * 60_000]] as const) {
    if (!(await checkRateLimit(key)).allowed) return { ok: false };
    await recordFailedAttempt(key, { maxAttempts, windowMs });
  }

  const locale = (locales as readonly string[]).includes(input.locale) ? input.locale : "en";
  const product = input.productId ? await getPublicProductById(input.productId) : null;
  if (input.productId && !product) return { ok: false };
  const query = String(input.query ?? "").trim().slice(0, 100);
  const categoryId = input.categoryId && UUID.test(input.categoryId) ? input.categoryId : null;
  const max = Number(input.maxPrice);
  const max_price = input.maxPrice && Number.isFinite(max) && max > 0 ? max : null;
  const { data, error } = await getSupabaseAdminClient()
    .from("product_alerts")
    .insert({ kind: product ? "price" : "search", email, locale, query, category_id: categoryId, max_price, product_id: product?.id ?? null, last_price: product ? lowest(product) : null })
    .select("id")
    .single();
  if (error) return { ok: false };
  const t = alertText(locale);
  const text = `${t.confirm}\n${alertLink(data.id)}\n\n${t.ignore}`;
  return { ok: (await sendEmail({ to: email, subject: t.confirmSubject, html: replyHtml(text), text })).ok };
}

export async function answerAlert(token: string, answer: "confirm" | "stop"): Promise<{ ok: boolean }> {
  const id = verifyClientToken("alert", token);
  if (!id) return { ok: false };
  const table = getSupabaseAdminClient().from("product_alerts");
  const { error } = answer === "stop" ? await table.delete().eq("id", id) : await table.update({ confirmed_at: new Date().toISOString() }).eq("id", id).is("confirmed_at", null);
  return { ok: !error };
}
