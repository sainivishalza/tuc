"use server";

import { redirect } from "next/navigation";
import { adminSecret, safeCompare } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { passwordMatches } from "@/lib/password";
import { clearRateLimit, takeAttempt, visitorIp } from "@/lib/rateLimit";
import { acceptCode, twoStepSecret } from "@/lib/adminTwoStep";
import { knownDevice, noteSignIn, startOwnerSession, startStaffSession } from "@/lib/adminSession";
import { unseal } from "@/lib/secretBox";

export interface LoginState {
  error?: string;
}

const HOUR = 3_600_000;
// Checked when the address is unknown, so that the answer takes as long as for a real one.
const NOBODY = `${"0".repeat(32)}:${"0".repeat(128)}`;

function wait(ms: number): LoginState {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  return { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
}

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const ip = await visitorIp();
  const password = String(formData.get("password") ?? "").slice(0, 500);
  const code = String(formData.get("code") ?? "").slice(0, 20);
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const expectedPassword = process.env.ADMIN_PASSWORD;

  if (!expectedPassword || !adminSecret()) {
    return {
      error:
        "Admin panel isn't configured yet. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET as environment variables on your hosting.",
    };
  }

  // Every try is counted before the password is looked at, so many tries at once cannot slip through.
  // With an email it is a staff sign-in; without one it is the owner. They never share a counter.
  if (email) {
    const keys = [`staff-login:${ip}`, `staff-login:${email}`];
    for (const key of keys) {
      const limit = await takeAttempt(key);
      if (!limit.allowed) return wait(limit.retryAfterMs);
    }
    const { data: member } = await getSupabaseAdminClient().from("admin_staff").select("*").eq("email", email).maybeSingle();
    const right = passwordMatches(password, String(member?.password_hash ?? NOBODY));
    const secret = unseal(member?.totp_secret);
    if (!member?.active || !right || (member.totp_secret && !(await acceptCode(String(member.id), secret, code)))) {
      await noteSignIn("Staff", false, ip);
      return { error: "Incorrect email, password or 6-digit code." };
    }
    await Promise.all(keys.map(clearRateLimit));
    await noteSignIn("Staff", true, ip);
    await startStaffSession(String(member.id));
    redirect("/admin/deals");
  }

  const limit = await takeAttempt(`admin-login:${ip}`);
  if (!limit.allowed) return wait(limit.retryAfterMs);
  const known = await knownDevice();
  if (!known) {
    // One limit for all strangers together, however many addresses they use. The owner's own computer is not held up by it.
    const all = await takeAttempt("admin-login:strangers", { maxAttempts: 40, windowMs: HOUR });
    if (!all.allowed) return wait(all.retryAfterMs);
  }

  if (!password || !safeCompare(password, expectedPassword)) {
    await noteSignIn("Owner", false, ip);
    return { error: "Incorrect password." };
  }

  // Checked only after the right password, so a stranger cannot tell whether the second step is on.
  const secret = await twoStepSecret();
  if (secret && !(await acceptCode("owner", secret, code))) {
    await noteSignIn("Owner", false, ip);
    return { error: "Enter the current 6-digit code from your authenticator app. Each code works once." };
  }

  await clearRateLimit(`admin-login:${ip}`);
  await noteSignIn("Owner", true, ip, known);
  await startOwnerSession();
  redirect("/admin");
}
