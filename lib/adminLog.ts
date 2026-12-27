/** Who changed what in the admin. A failed note never stops the change itself. */
import "server-only";
import { getViewer } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export async function logChange(action: string, detail = ""): Promise<void> {
  try {
    const who = (await getViewer())?.name ?? "Unknown";
    await getSupabaseAdminClient().from("admin_log").insert({ who, action: action.slice(0, 200), detail: detail.slice(0, 1000) });
  } catch (err) {
    console.error("[admin-log]", err instanceof Error ? err.message : err);
  }
}
