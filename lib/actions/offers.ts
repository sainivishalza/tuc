"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import type { Offer } from "@/lib/offers";
import type { QuoteRequest } from "@/lib/supabase/types";

export async function getOfferPage(quoteId: string): Promise<{ quote: QuoteRequest | null; offers: Offer[] }> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const [{ data: quote }, { data: offers }] = await Promise.all([
    supabase.from("quote_requests").select("*").eq("id", quoteId).maybeSingle(),
    supabase.from("supplier_offers").select("*").eq("quote_request_id", quoteId).order("created_at"),
  ]);
  return { quote: quote as QuoteRequest | null, offers: (offers ?? []) as Offer[] };
}

export async function addOffer(quoteId: string, input: { supplier_name: string; unit_price: string; quantity: string; freight: string; lead_days: string; note: string }): Promise<{ error?: string }> {
  await requireAdminAction();
  const unit_price = Number(input.unit_price);
  const quantity = Math.trunc(Number(input.quantity));
  const freight = Number(input.freight || 0);
  if (!input.supplier_name.trim()) return { error: "Name the supplier." };
  if (!input.unit_price.trim() || !Number.isFinite(unit_price) || unit_price < 0 || !(quantity > 0) || !Number.isFinite(freight) || freight < 0) return { error: "Check the price, quantity and freight." };
  const { error } = await getSupabaseAdminClient().from("supplier_offers").insert({ quote_request_id: quoteId, supplier_name: input.supplier_name.trim().slice(0, 150), unit_price, quantity, freight, lead_days: input.lead_days.trim() ? Math.trunc(Number(input.lead_days)) || null : null, note: input.note.trim().slice(0, 500) });
  if (error) return { error: error.message };
  revalidatePath(`/admin/deals/${quoteId}`);
  return {};
}

export async function deleteOffer(quoteId: string, offerId: string): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("supplier_offers").delete().eq("id", offerId).eq("quote_request_id", quoteId);
  revalidatePath(`/admin/deals/${quoteId}`);
}
