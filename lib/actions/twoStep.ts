"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { acceptCode, twoStepSecret } from "@/lib/adminTwoStep";
import { newSecret } from "@/lib/totp";
import { seal } from "@/lib/secretBox";
import { endAllSessions } from "@/lib/authMarks";
import { startOwnerSession } from "@/lib/adminSession";
import { logChange } from "@/lib/adminLog";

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
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ admin_totp_secret: value && seal(value) }).eq("id", "default");
  if (error) return { error: error.message };
  await logChange(value ? "Switched 2-step login on" : "Switched 2-step login off");
  return signOutEverywhere();
}

/** Ends every other admin session and keeps this one. */
export async function signOutEverywhere(): Promise<{ error?: string }> {
  await requireAdminAction();
  const result = await endAllSessions("admin");
  if (!result.error) await startOwnerSession();
  revalidatePath("/admin/security");
  return result;
}

/** Only switched on once a code from the phone proves the key was added, so nobody is locked out by a typo. */
export async function enableTwoStep(secret: string, code: string): Promise<{ error?: string }> {
  await requireAdminAction();
  if (await twoStepSecret()) return { error: "2-step login is already on." };
  if (!/^[A-Z2-7]{32}$/.test(secret) || !(await acceptCode("owner", secret, code))) return { error: "That code is not right. Check the key in your app and try the new code." };
  return save(secret);
}

export async function disableTwoStep(code: string): Promise<{ error?: string }> {
  await requireAdminAction();
  const secret = await twoStepSecret();
  if (secret && !(await acceptCode("owner", secret, code))) return { error: "That code is not right." };
  return save(null);
}
