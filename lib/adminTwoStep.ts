import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

/** The saved secret, or "" when 2-step login is off. Throws if it cannot be read, so a database fault never skips the second step. */
export async function twoStepSecret(): Promise<string> {
  const { data, error } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").single();
  if (error) throw new Error("The login settings could not be read. Try again.");
  return String(data?.admin_totp_secret ?? "");
}
