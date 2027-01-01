import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { daysTo, type Trip } from "@/lib/shipmentStats";

/** Reads only the country and two dates; the page gets three numbers, never a shipment. */
export async function shipmentDays(country: string) {
  try {
    const { data } = await getSupabaseAdminClient().from("shipments").select("destination_country, milestone_shipped_at, milestone_delivered_at").eq("status", "delivered").limit(2000);
    return daysTo(country, (data ?? []) as Trip[]);
  } catch {
    return null;
  }
}
