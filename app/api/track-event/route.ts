import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { takeAttempt, visitorIp } from "@/lib/rateLimit";
import { readJson } from "@/lib/readLimited";
import { readEvent } from "@/lib/analyticsEvent";

/** Page views, button clicks and enquiry clicks. The public key can no longer write to these tables. */
export async function POST(request: Request) {
  if (!(await takeAttempt(`event:${await visitorIp()}`, { maxAttempts: 120, windowMs: 10 * 60_000 })).allowed) return new Response(null, { status: 429 });
  const event = readEvent(await readJson(request, 4000));
  if (!event) return new Response(null, { status: 422 });
  await getSupabaseAdminClient().from(event.table).insert(event.row);
  return new Response(null, { status: 204 });
}
