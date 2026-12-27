"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { requireAdminAction } from "@/lib/adminAuth";
import { logChange } from "@/lib/adminLog";

export interface TrackingReview {
  id: string;
  shipment_id: string;
  tracking_number: string;
  event_at: string;
  original: string;
  draft: string;
}

export async function getTrackingReviews(): Promise<TrackingReview[]> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("tracking_reviews").select("id, shipment_id, event_at, original, draft, shipments(tracking_number)").eq("status", "new").order("event_at", { ascending: false }).limit(100);
  return (data ?? []).map(({ shipments, ...row }) => ({ ...row, tracking_number: (shipments as unknown as { tracking_number: string } | null)?.tracking_number ?? "" }));
}

/** Puts the checked wording on the shipment, or leaves the line out. No email goes to the customer. */
export async function answerTrackingReview(id: string, answer: "added" | "skipped", text: string): Promise<{ message: string }> {
  await requireAdminAction();
  const description = text.trim().slice(0, 500);
  if (answer === "added" && !description) return { message: "Write the update first." };
  const db = getSupabaseAdminClient();
  const { data: row } = await db.from("tracking_reviews").select("shipment_id, event_at, original").eq("id", id).eq("status", "new").maybeSingle();
  if (!row) return { message: "This line was answered already." };
  if (answer === "added") {
    const { error } = await db.from("shipment_events").upsert({ shipment_id: row.shipment_id, event_at: row.event_at, description }, { onConflict: "shipment_id,event_at,description", ignoreDuplicates: true });
    if (error) return { message: error.message };
    await db.from("shipments").update({ updated_at: new Date().toISOString() }).eq("id", row.shipment_id);
  }
  const { error } = await db.from("tracking_reviews").update({ status: answer }).eq("id", id);
  if (error) return { message: error.message };
  await logChange(answer === "added" ? "Added a tracking update" : "Left out a tracking update", row.original);
  revalidatePath("/admin/shipments");
  return { message: answer === "added" ? "Added." : "Left out." };
}
