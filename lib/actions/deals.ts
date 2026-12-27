"use server";

import { revalidatePath } from "next/cache";
import { getViewer, requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import type { QuoteRequest } from "@/lib/supabase/types";
import { createClientToken } from "@/lib/clientLinks";

export interface DealExtra {
  answer?: "accepted" | "changes";
  note?: string;
  referredBy?: string;
  /** Private addresses the owner can copy or send; the owner only. */
  quoteLink?: string;
  reviewLink?: string;
}

export async function getDealExtras(): Promise<Record<string, DealExtra>> {
  await requireStaffAction();
  const viewer = await getViewer();
  const supabase = getSupabaseAdminClient();
  const [deals, responses, referrals, codes] = await Promise.all([
    getDeals(),
    supabase.from("quote_responses").select("*"),
    supabase.from("referrals").select("*"),
    supabase.from("referral_codes").select("*"),
  ]);
  const extras: Record<string, DealExtra> = {};
  for (const deal of deals) {
    const response = responses.data?.find((r) => r.quote_request_id === deal.id);
    const code = referrals.data?.find((r) => r.email === deal.email.toLowerCase())?.code;
    const extra: DealExtra = { answer: response?.answer, note: response?.note, referredBy: codes.data?.find((c) => c.code === code)?.email };
    if (viewer?.role === "owner") {
      const quote = deal.quoted_value === null ? null : createClientToken("quote", deal.id);
      const review = deal.status === "closed" ? createClientToken("review", deal.id) : null;
      if (quote) extra.quoteLink = `https://theuniquechoice.com/quote/${quote}`;
      if (review) extra.reviewLink = `https://theuniquechoice.com/review/${review}`;
    }
    extras[deal.id] = extra;
  }
  return extras;
}

export async function getDeals(): Promise<QuoteRequest[]> {
  await requireStaffAction();
  const { data, error } = await getSupabaseAdminClient().from("quote_requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw new Error(error.message);
  return data as QuoteRequest[];
}

export async function moveDeal(id: string, status: QuoteRequest["status"]): Promise<void> {
  await requireStaffAction();
  if (!["new", "contacted", "closed", "lost"].includes(status)) throw new Error("Unknown status.");
  const { error } = await getSupabaseAdminClient().from("quote_requests").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/deals");
}
