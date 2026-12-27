import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { useOnce as firstUse } from "@/lib/authMarks";
import { matchedStep } from "@/lib/totp";
import { isSealed, unseal } from "@/lib/secretBox";

/** The saved secret, or "" when 2-step login is off. Throws if it cannot be read, so a database fault never skips the second step. */
export async function twoStepSecret(): Promise<string> {
  const { data, error } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").single();
  if (error) throw new Error("The login settings could not be read. Try again.");
  const secret = unseal(data?.admin_totp_secret);
  if (isSealed(data?.admin_totp_secret) && !secret) throw new Error("The login settings could not be read. Try again.");
  return secret;
}

/** A right code, used for the first time. One seen over a shoulder does not work twice. */
export async function acceptCode(who: string, secret: string, code: string): Promise<boolean> {
  const step = matchedStep(secret, code);
  return step !== null && (await firstUse(`code:${who}:${step}`, 5 * 60_000));
}
