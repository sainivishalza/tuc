"use server";

import { revalidatePath } from "next/cache";
import { requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import type { QuoteRequest } from "@/lib/supabase/types";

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
