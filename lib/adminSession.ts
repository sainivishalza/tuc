/** Starting an admin session, and knowing a computer that has signed in before. */
import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { ADMIN_COOKIE_NAME, adminSecret, createSessionToken, createStaffToken, safeCompare } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { takeAttempt } from "@/lib/rateLimit";
import { sendEmail } from "@/lib/email";

const live = process.env.NODE_ENV === "production";
const DEVICE_COOKIE = live ? "__Host-admin_device" : "admin_device";
const base = { httpOnly: true, secure: live, sameSite: "lax", path: "/" } as const;
const HOUR = 3_600_000;

const deviceMark = (id: string) => createHmac("sha256", `device:${adminSecret()}`).update(id).digest("base64url");

/** Set after a full sign-in. It gives no access; it only keeps the owner's own computer out of the limit shared by strangers. */
export async function knownDevice(): Promise<boolean> {
  const [id, mark] = ((await cookies()).get(DEVICE_COOKIE)?.value ?? "").split(".");
  return !!id && !!mark && safeCompare(mark, deviceMark(id));
}

export async function startOwnerSession(): Promise<void> {
  const secret = adminSecret();
  if (!secret) throw new Error("Not configured.");
  const jar = await cookies();
  jar.set(ADMIN_COOKIE_NAME, createSessionToken(secret), { ...base, maxAge: 8 * 3600 });
  const id = randomBytes(16).toString("base64url");
  jar.set(DEVICE_COOKIE, `${id}.${deviceMark(id)}`, { ...base, maxAge: 365 * 86_400 });
}

export async function startStaffSession(staffId: string): Promise<void> {
  const secret = adminSecret();
  if (!secret) throw new Error("Not configured.");
  (await cookies()).set(ADMIN_COOKIE_NAME, createStaffToken(staffId, secret), { ...base, maxAge: 8 * 3600 });
}

async function tellOwner(subject: string, text: string): Promise<void> {
  const to = process.env.LEAD_NOTIFICATION_EMAIL;
  if (to) await sendEmail({ to, subject, html: `<p>${text}</p>`, text }).catch(() => undefined);
}

/** Written to the admin's list of changes. Many wrong tries, or a new computer, also send the owner one email. */
export async function noteSignIn(who: "Owner" | "Staff", ok: boolean, ip: string, known = true): Promise<void> {
  try {
    const place = ip.replace(/[^0-9a-f.:]/gi, "").slice(0, 45);
    await getSupabaseAdminClient().from("admin_log").insert({ who, action: ok ? "Signed in" : "Sign-in refused", detail: `From ${place || "unknown"}` });
    if (!ok && !(await takeAttempt("sign-in-refused", { maxAttempts: 9, windowMs: HOUR })).allowed && (await takeAttempt("sign-in-alert", { maxAttempts: 1, windowMs: 12 * HOUR })).allowed) {
      await tellOwner("Many wrong admin sign-ins", "Someone has tried to sign in to the Unique Choice admin panel ten times or more in an hour without success. If it was not you, open Admin, Login security and switch on 2-step login.");
    }
    if (ok && !known) await tellOwner("New sign-in to your admin panel", `Someone signed in to the Unique Choice admin panel from a computer that has not been used before (${place || "unknown address"}). If it was you, do nothing. If not, change the admin password now.`);
  } catch (err) {
    console.error("[sign-in]", err instanceof Error ? err.message : err);
  }
}
