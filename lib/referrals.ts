/** Who sent whom. Server only, and not a server action: nobody can call these from a browser. */
import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { REFERRAL_COOKIE, isReferralCode } from "@/lib/clientLinks.shared";

export async function referralCodeFor(email: string): Promise<string | null> {
  const supabase = getSupabaseAdminClient();
  const address = email.trim().toLowerCase();
  const { data } = await supabase.from("referral_codes").select("code").eq("email", address).maybeSingle();
  if (data) return data.code as string;
  const code = randomBytes(4).toString("hex");
  const { error } = await supabase.from("referral_codes").insert({ code, email: address });
  return error ? null : code;
}

/** Called after a new request is saved. The first referrer is kept, and nobody refers themselves. */
export async function noteReferral(email: string): Promise<void> {
  try {
    const code = (await cookies()).get(REFERRAL_COOKIE)?.value;
    if (!isReferralCode(code)) return;
    const supabase = getSupabaseAdminClient();
    const address = email.trim().toLowerCase();
    const { data } = await supabase.from("referral_codes").select("email").eq("code", code).maybeSingle();
    if (!data || data.email === address) return;
    await supabase.from("referrals").upsert({ email: address, code }, { onConflict: "email", ignoreDuplicates: true });
  } catch {
    // Never at the cost of the request itself.
  }
}
