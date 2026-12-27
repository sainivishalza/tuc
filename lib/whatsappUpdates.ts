/** Shipment updates on WhatsApp, only for clients who asked for them and only through a template Meta has approved. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { flagOn } from "@/lib/flagStore";
import { inboxSettings } from "@/lib/inbox/store";
import { templateRequest } from "@/lib/inbox/meta";

export async function sendWhatsAppUpdate(email: string, trackingNumber: string, status: string): Promise<void> {
  try {
    if (!(await flagOn("whatsappUpdates"))) return;
    const { data } = await getSupabaseAdminClient().from("clients").select("whatsapp_updates, whatsapp_number").ilike("email", email.replace(/[\\%_]/g, "\\$&")).maybeSingle();
    if (!data?.whatsapp_updates || !data.whatsapp_number) return;
    const request = templateRequest(data.whatsapp_number, [trackingNumber, status], await inboxSettings());
    if (!request) return;
    const res = await fetch(request.url, { method: "POST", headers: { Authorization: `Bearer ${request.token}`, "Content-Type": "application/json" }, body: JSON.stringify(request.body), signal: AbortSignal.timeout(10_000) });
    if (!res.ok) console.error(`[whatsapp] update not accepted (HTTP ${res.status})`);
  } catch (err) {
    console.error("[whatsapp] update failed:", err instanceof Error ? err.message : err);
  }
}
