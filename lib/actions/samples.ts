"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { requirePortalEmail } from "@/lib/portalAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { SAMPLE_STEPS, publicSample, type PublicSample, type SampleOrder, type SampleStatus } from "@/lib/crm/samples";

export async function getSamples(quoteId: string): Promise<SampleOrder[]> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("sample_orders").select("*").eq("quote_request_id", quoteId).order("created_at");
  return (data ?? []) as SampleOrder[];
}

export async function addSample(quoteId: string, input: { product: string; supplier_name: string; cost: string; note: string }): Promise<{ error?: string }> {
  await requireAdminAction();
  const cost = input.cost.trim() ? Number(input.cost) : null;
  if (!input.product.trim()) return { error: "Name the product." };
  if (cost !== null && !(cost >= 0)) return { error: "Check the cost." };
  const { error } = await getSupabaseAdminClient().from("sample_orders").insert({ quote_request_id: quoteId, product: input.product.trim().slice(0, 200), supplier_name: input.supplier_name.trim().slice(0, 150), cost, note: input.note.trim().slice(0, 1000) });
  if (error) return { error: error.message };
  revalidatePath(`/admin/deals/${quoteId}`);
  return {};
}

export async function updateSample(quoteId: string, id: string, status: SampleStatus, tracking: string): Promise<{ error?: string }> {
  await requireAdminAction();
  if (!SAMPLE_STEPS.includes(status)) return { error: "Unknown step." };
  const { error } = await getSupabaseAdminClient().from("sample_orders").update({ status, tracking_number: tracking.trim().slice(0, 100), updated_at: new Date().toISOString() }).eq("id", id).eq("quote_request_id", quoteId);
  if (error) return { error: error.message };
  revalidatePath(`/admin/deals/${quoteId}`);
  return {};
}

export async function deleteSample(quoteId: string, id: string): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("sample_orders").delete().eq("id", id).eq("quote_request_id", quoteId);
  revalidatePath(`/admin/deals/${quoteId}`);
}

/** The signed-in client's own samples, by quote. The address comes from the session. */
export async function getMySamples(): Promise<Record<string, PublicSample[]>> {
  const email = await requirePortalEmail();
  const supabase = getSupabaseAdminClient();
  const { data: quotes } = await supabase.from("quote_requests").select("id").ilike("email", email.replace(/[\\%_]/g, "\\$&"));
  const ids = (quotes ?? []).map((q) => String(q.id));
  if (!ids.length) return {};
  const { data } = await supabase.from("sample_orders").select("*").in("quote_request_id", ids).order("created_at");
  const out: Record<string, PublicSample[]> = {};
  for (const s of (data ?? []) as SampleOrder[]) (out[s.quote_request_id] ??= []).push(publicSample(s));
  return out;
}
