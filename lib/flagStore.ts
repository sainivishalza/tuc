import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { readFlags, type Flag } from "@/lib/flags";

export async function getFlags(): Promise<Record<Flag, boolean>> {
  const { data } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").maybeSingle();
  return readFlags(data?.feature_flags);
}

export const flagOn = async (flag: Flag): Promise<boolean> => (await getFlags())[flag];
