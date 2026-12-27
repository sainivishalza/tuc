"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { requireAdminAction } from "@/lib/adminAuth";
import { syncDhlShipment, type SyncResult } from "@/lib/dhlRefresh";
import { syncOneDdu56 } from "@/lib/ddu56/sync";

/** Admin-facing manual refresh button. */
export async function refreshShipmentFromApi(shipmentId: string): Promise<SyncResult> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();

  const { data: shipment, error } = await supabase
    .from("shipments")
    .select("tracking_number, carrier_id, carriers(api_provider)")
    .eq("id", shipmentId)
    .maybeSingle();
  if (error || !shipment) return { ok: false, message: "Shipment not found." };

  const apiProvider = (shipment.carriers as unknown as { api_provider: string | null } | null)?.api_provider;
  if (apiProvider === "ddu56") {
    const result = await syncOneDdu56(shipmentId);
    revalidatePath("/admin/shipments");
    revalidatePath(`/admin/shipments/${shipmentId}`);
    return result;
  }
  if (apiProvider !== "dhl") {
    return { ok: false, message: "This shipment's carrier isn't linked to a tracking API." };
  }

  const result = await syncDhlShipment(shipmentId, shipment.tracking_number);
  revalidatePath("/admin/shipments");
  revalidatePath(`/admin/shipments/${shipmentId}`);
  return result;
}
