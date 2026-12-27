import "server-only";
import { headers } from "next/headers";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export interface RateLimitOptions {
  /** Attempts allowed within the window. Defaults to 5. */
  maxAttempts?: number;
  /** Window length in ms. Defaults to 15 minutes. */
  windowMs?: number;
  /** What this attempt counts for. Defaults to 1. */
  cost?: number;
}

/** The visitor's address. The last hop is added by our own reverse proxy; the earlier ones can be made up by the visitor. */
export async function visitorIp(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
}

/** Counts one attempt and says whether it was within the limit, in a single database step, so many requests at once cannot
 * all pass. Kept in Postgres so a deploy does not reset it. If the database cannot answer, the attempt is refused. */
export async function takeAttempt(key: string, options: RateLimitOptions = {}): Promise<{ allowed: boolean; retryAfterMs: number }> {
  const { data, error } = await getSupabaseAdminClient().rpc("take_rate_limit", {
    p_key: key,
    p_max_attempts: options.maxAttempts ?? 5,
    p_window_ms: options.windowMs ?? 15 * 60_000,
    p_cost: options.cost ?? 1,
  });
  const row = (Array.isArray(data) ? data[0] : data) as { allowed?: boolean; retry_after_ms?: number } | null;
  if (error || !row) {
    console.error("[rate-limit]", error?.message ?? "no answer");
    return { allowed: false, retryAfterMs: 60_000 };
  }
  return { allowed: row.allowed === true, retryAfterMs: Number(row.retry_after_ms) || 0 };
}

export async function clearRateLimit(key: string): Promise<void> {
  await getSupabaseAdminClient().from("rate_limits").delete().eq("key", key);
}
