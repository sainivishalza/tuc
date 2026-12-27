"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { twoStepSecret } from "@/lib/adminTwoStep";
import { codeMatches, newSecret } from "@/lib/totp";

export async function getTwoStep(): Promise<boolean> {
  await requireAdminAction();
  return (await twoStepSecret()) !== "";
}

export async function startTwoStep(): Promise<{ secret: string; uri: string }> {
  await requireAdminAction();
  const secret = newSecret();
  return { secret, uri: `otpauth://totp/${encodeURIComponent("The Unique Choice admin")}?secret=${secret}&issuer=${encodeURIComponent("The Unique Choice")}` };
}

async function save(value: string | null): Promise<{ error?: string }> {
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ admin_totp_secret: value }).eq("id", "default");
  if (error) return { error: error.message };
  revalidatePath("/admin/security");
  return {};
}

/** Only switched on once a code from the phone proves the key was added, so nobody is locked out by a typo. */
export async function enableTwoStep(secret: string, code: string): Promise<{ error?: string }> {
  await requireAdminAction();
  if (await twoStepSecret()) return { error: "2-step login is already on." };
  if (!/^[A-Z2-7]{32}$/.test(secret) || !codeMatches(secret, code)) return { error: "That code is not right. Check the key in your app and try the new code." };
  return save(secret);
}

export async function disableTwoStep(code: string): Promise<{ error?: string }> {
  await requireAdminAction();
  const secret = await twoStepSecret();
  if (secret && !codeMatches(secret, code)) return { error: "That code is not right." };
  return save(null);
}
