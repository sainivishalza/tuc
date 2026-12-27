import "server-only";
import { takeAttempt } from "@/lib/rateLimit";

/**
 * Returns true (allow) when TURNSTILE_SECRET_KEY isn't configured yet —
 * same "gracefully unconfigured" pattern as this project's other optional
 * integrations. Rate limiting (lib/rateLimit.ts) still applies regardless,
 * so a form isn't wide open just because Turnstile hasn't been set up.
 */
export async function verifyTurnstileToken(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      // A hung Cloudflare call must never hold up form submission indefinitely.
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return outage();
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return outage();
  }
}

/** While Cloudflare cannot be asked, forms still work, but only a few times an hour for everyone together. */
async function outage(): Promise<boolean> {
  return (await takeAttempt("turnstile-down", { maxAttempts: 30, windowMs: 60 * 60_000 })).allowed;
}
