"use server";

import { revalidatePath } from "next/cache";
import { getViewer, requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import type { QuoteRequest } from "@/lib/supabase/types";
import { endAllSessions } from "@/lib/authMarks";
import { createClientToken } from "@/lib/clientLinks";
import { requireAdminAction } from "@/lib/adminAuth";
import { logChange } from "@/lib/adminLog";
import { LOST_REASONS } from "@/lib/crm/forecast";
import { validEmail } from "@/lib/ai/lead";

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

/** Switches off the quote and review links already sent for this deal. New ones made from now on work. */
export async function stopClientLinks(id: string): Promise<{ message: string }> {
  await requireAdminAction();
  const results = await Promise.all([endAllSessions(`quote:${id}`), endAllSessions(`review:${id}`)]);
  const error = results.find((r) => r.error)?.error;
  if (error) return { message: error };
  await logChange("Stopped a deal's old links", id);
  revalidatePath("/admin/deals");
  return { message: "The old links no longer work. Send a new one if needed." };
}

export async function getDeals(): Promise<QuoteRequest[]> {
  await requireStaffAction();
  const { data, error } = await getSupabaseAdminClient().from("quote_requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw new Error(error.message);
  return data as QuoteRequest[];
}

export async function moveDeal(id: string, status: QuoteRequest["status"], reason?: string): Promise<void> {
  await requireStaffAction();
  if (!["new", "contacted", "closed", "lost"].includes(status)) throw new Error("Unknown status.");
  const { error } = await getSupabaseAdminClient().from("quote_requests").update({ status, lost_reason: status === "lost" && (LOST_REASONS as readonly string[]).includes(reason ?? "") ? reason : null }).eq("id", id);
  if (error) throw new Error(error.message);
  await logChange(`Moved a deal to ${status}`, id);
  revalidatePath("/admin/deals");
}

export async function setExpectedClose(id: string, date: string): Promise<{ error?: string }> {
  await requireAdminAction();
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Check the date." };
  const { error } = await getSupabaseAdminClient().from("quote_requests").update({ expected_close: date || null }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/deals");
  return {};
}

/** Moves one client's requests and notes to the other address. The portal shows requests by address, so they move there too. */
export async function mergeClients(from: string, to: string): Promise<{ message: string }> {
  await requireAdminAction();
  const [a, b] = [from.trim(), to.trim()];
  if (!validEmail(a.toLowerCase()) || !validEmail(b.toLowerCase()) || a.toLowerCase() === b.toLowerCase()) return { message: "Choose two different clients." };
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from("quote_requests").update({ email: b.toLowerCase() }).eq("email", a.toLowerCase()).select("id");
  if (error) return { message: error.message };
  const { data: notes } = await supabase.from("client_notes").select("email, notes").in("email", [a.toLowerCase(), b.toLowerCase()]);
  const moved = notes?.find((n) => n.email === a.toLowerCase())?.notes;
  if (moved) {
    const kept = notes?.find((n) => n.email === b.toLowerCase())?.notes;
    await supabase.from("client_notes").upsert({ email: b.toLowerCase(), notes: [kept, `From ${a}: ${moved}`].filter(Boolean).join("\n\n"), updated_at: new Date().toISOString() });
  }
  await logChange("Merged two clients", `${a} into ${b}: ${(data ?? []).map((r) => r.id).join(", ")}`);
  revalidatePath("/admin/clients");
  return { message: `Moved ${data?.length ?? 0} request${data?.length === 1 ? "" : "s"} to ${b}.` };
}
