"use server";

import { logChange } from "@/lib/adminLog";
import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { getFlags } from "@/lib/flagStore";
import { isFlag } from "@/lib/flags";

export async function setFlag(flag: string, on: boolean): Promise<{ error?: string }> {
  await requireAdminAction();
  if (!isFlag(flag)) return { error: "Unknown switch." };
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ feature_flags: { ...(await getFlags()), [flag]: on === true } }).eq("id", "default");
  if (error) return { error: error.message };
  await logChange(on ? "Switched a feature on" : "Switched a feature off", flag);
  revalidatePath("/", "layout");
  return {};
}
