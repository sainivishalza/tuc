"use server";

import { noteReferral } from "@/lib/referrals";
import { hotBuyer } from "@/lib/crm/hot";
import { leadScore } from "@/lib/leadScore";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { requireAdminAction } from "@/lib/adminAuth";
import { notifyNewQuoteRequest, notifyNewBulkQuoteRequest } from "@/lib/notify";
import { takeAttempt } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { heardColumn } from "@/lib/heardFrom";
import { clip, readContact } from "@/lib/formFields";
import type { QuoteRequest, QuoteLineItem, AdminClient, ClientNote } from "@/lib/supabase/types";

export interface QuoteRequestInput {
  name: string;
  email: string;
  whatsapp: string;
  product: string;
  quantity: string;
  timeline: string;
  message: string;
  /** Empty string when Turnstile isn't configured (NEXT_PUBLIC_TURNSTILE_SITE_KEY
   * unset) or not yet solved — verifyTurnstileToken handles both cases. */
  turnstileToken: string;
  heard_from?: string;
}

export async function submitQuoteRequest(
  input: QuoteRequestInput
): Promise<{ success: boolean; error?: string }> {
  const contact = readContact(input);
  if (!contact) return { success: false, error: "Name and email are required." };
  input = { ...input, ...contact, product: clip(input.product, 200), quantity: clip(input.quantity, 100), timeline: clip(input.timeline, 100), message: clip(input.message, 3000) };

  // Same x-forwarded-for reasoning as the admin login / portal-link rate
  // limits — the last hop is appended by our own reverse proxy and can't
  // be spoofed by the client. Without this, the form had no limit at all:
  // scriptable, unlimited submissions each firing a real email through
  // Resend and filling the admin's quote-requests table.
  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const rateLimitKey = `quote:${ip}`;

  const limit = await takeAttempt(rateLimitKey, { maxAttempts: 5, windowMs: 15 * 60 * 1000 });
  if (!limit.allowed) {
    const minutes = Math.ceil(limit.retryAfterMs / 60000);
    return {
      success: false,
      error: `Too many requests. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  const captchaOk = await verifyTurnstileToken(input.turnstileToken, ip);
  if (!captchaOk) {
    return { success: false, error: "Verification failed — please try again." };
  }

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("quote_requests").insert({
    name: input.name.trim(),
    email: input.email.trim(),
    whatsapp: input.whatsapp.trim() || null,
    product: input.product.trim() || null,
    quantity: input.quantity.trim() || null,
    timeline: input.timeline.trim() || null,
    message: input.message.trim() || null,
    ...heardColumn(input.heard_from),
  });

  if (error) {
    return { success: false, error: "Something went wrong. Please try again." };
  }

  await noteReferral(input.email);

  await notifyNewQuoteRequest({
    name: input.name.trim(),
    email: input.email.trim(),
    whatsapp: input.whatsapp.trim() || null,
    product: input.product.trim() || null,
    quantity: input.quantity.trim() || null,
    timeline: input.timeline.trim() || null,
    message: input.message.trim() || null,
  });
  if (leadScore({ ...input, items: null, quoted_value: null }).label === "Hot") await hotBuyer({ name: input.name.trim(), email: input.email.trim() }, "sent a full request");

  return { success: true };
}

const MAX_BULK_ITEMS = 200;

export interface BulkQuoteRequestInput {
  name: string;
  email: string;
  whatsapp: string;
  timeline: string;
  message: string;
  items: QuoteLineItem[];
  turnstileToken: string;
  heard_from?: string;
}

export async function submitBulkQuoteRequest(
  input: BulkQuoteRequestInput
): Promise<{ success: boolean; error?: string }> {
  const contact = readContact(input);
  if (!contact) return { success: false, error: "Name and email are required." };
  input = { ...input, ...contact, timeline: clip(input.timeline, 100), message: clip(input.message, 3000) };
  if (!Array.isArray(input.items) || input.items.length > 1000) return { success: false, error: "Add at least one line item with a product." };
  const items = input.items
    .map((item) => ({
      product: clip(item?.product, 500),
      quantity: clip(item?.quantity, 100),
      notes: clip(item?.notes, 500),
    }))
    .filter((item) => item.product !== "");

  if (items.length === 0) {
    return { success: false, error: "Add at least one line item with a product." };
  }
  if (items.length > MAX_BULK_ITEMS) {
    return { success: false, error: `Please limit a single request to ${MAX_BULK_ITEMS} line items.` };
  }

  // Shares the same rate-limit bucket as the single-product quote form —
  // otherwise a submitter could bypass the per-IP limit just by switching
  // forms.
  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const rateLimitKey = `quote:${ip}`;

  const limit = await takeAttempt(rateLimitKey, { maxAttempts: 5, windowMs: 15 * 60 * 1000 });
  if (!limit.allowed) {
    const minutes = Math.ceil(limit.retryAfterMs / 60000);
    return {
      success: false,
      error: `Too many requests. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  const captchaOk = await verifyTurnstileToken(input.turnstileToken, ip);
  if (!captchaOk) {
    return { success: false, error: "Verification failed — please try again." };
  }

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("quote_requests").insert({
    name: input.name.trim(),
    email: input.email.trim(),
    whatsapp: input.whatsapp.trim() || null,
    product: `Bulk request — ${items.length} item${items.length === 1 ? "" : "s"}`,
    quantity: null,
    timeline: input.timeline.trim() || null,
    message: input.message.trim() || null,
    items,
    ...heardColumn(input.heard_from),
  });

  if (error) {
    return { success: false, error: "Something went wrong. Please try again." };
  }

  await noteReferral(input.email);

  await notifyNewBulkQuoteRequest({
    name: input.name.trim(),
    email: input.email.trim(),
    whatsapp: input.whatsapp.trim() || null,
    timeline: input.timeline.trim() || null,
    message: input.message.trim() || null,
    items,
  });

  return { success: true };
}

/** Lightweight count for the top bar's notification badge and the
 * dashboard's "Active Quotes" KPI — a head-only count query rather than
 * fetching every row just to measure them. */
export async function getActiveQuoteCount(): Promise<number> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { count, error } = await supabase
    .from("quote_requests")
    .select("*", { count: "exact", head: true })
    .in("status", ["new", "contacted"]);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Sum of quoted_value on won (closed) quotes — the dashboard's Revenue
 * KPI. Zero, not fabricated, until staff actually enter values. */
export async function getWonRevenue(): Promise<number> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("quote_requests")
    .select("quoted_value")
    .eq("status", "closed");

  if (error) throw new Error(error.message);
  return (data as { quoted_value: number | null }[]).reduce((sum, r) => sum + (r.quoted_value ?? 0), 0);
}

export async function getQuoteRequests(): Promise<QuoteRequest[]> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("quote_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data as QuoteRequest[];
}

export async function updateQuoteRequestStatus(
  id: string,
  status: QuoteRequest["status"]
): Promise<void> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("quote_requests")
    .update({ status })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidatePath("/admin/quote-requests");
  revalidatePath("/admin");
  revalidatePath("/admin/clients");
}

export async function updateQuoteValue(id: string, value: number | null): Promise<void> {
  await requireAdminAction();
  if (value !== null && (Number.isNaN(value) || value < 0)) {
    throw new Error("Value must be a positive number.");
  }
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("quote_requests")
    .update({ quoted_value: value })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidatePath("/admin/quote-requests");
  revalidatePath("/admin");
  revalidatePath("/admin/clients");
}

/** Bulk status update for the quote table's checkbox-select + bulk action bar. */
export async function bulkUpdateQuoteStatus(ids: string[], status: QuoteRequest["status"]): Promise<void> {
  await requireAdminAction();
  if (ids.length === 0) return;
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("quote_requests").update({ status }).in("id", ids);

  if (error) throw new Error(error.message);
  revalidatePath("/admin/quote-requests");
  revalidatePath("/admin");
  revalidatePath("/admin/clients");
}

export async function getQuoteRequestsByEmail(email: string): Promise<QuoteRequest[]> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("quote_requests")
    .select("*")
    .eq("email", email.toLowerCase())
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data as QuoteRequest[];
}

export async function getClients(): Promise<AdminClient[]> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("admin_clients")
    .select("*")
    .order("last_quote_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data as AdminClient[];
}

export async function getClientNote(email: string): Promise<ClientNote | null> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("client_notes")
    .select("*")
    .eq("email", email.toLowerCase())
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data as ClientNote | null;
}

export async function upsertClientNote(email: string, notes: string): Promise<void> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("client_notes")
    .upsert({ email: email.toLowerCase(), notes, updated_at: new Date().toISOString() });

  if (error) throw new Error(error.message);
  revalidatePath("/admin/clients");
}
