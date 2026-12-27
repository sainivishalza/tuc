import { getPortalEmailIfValid } from "@/lib/portalAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { withoutSecrets } from "@/lib/backup";

export const dynamic = "force-dynamic";

/** Everything we hold under the signed-in person's own address. Our internal notes are left out. */
export async function GET() {
  const email = await getPortalEmailIfValid();
  if (!email) return new Response("Please sign in first.", { status: 401 });
  const supabase = getSupabaseAdminClient();
  const read = async (table: string, column: string) => ((await supabase.from(table).select("*").eq(column, email.toLowerCase()).limit(2000)).data ?? []) as Record<string, unknown>[];
  const [account, requests, shipments, messages, calls, alerts, questions] = await Promise.all([read("clients", "email"), read("quote_requests", "email"), read("shipments", "customer_email"), read("inbox_messages", "thread"), read("call_requests", "email"), read("product_alerts", "email"), read("product_questions", "email")]);
  const [sourcing, reviews, newsletter, referrals, codes] = await Promise.all([read("sourcing_requests", "customer_email"), read("supplier_reviews", "reviewer_email"), read("newsletter_subscribers", "email"), read("referrals", "email"), read("referral_codes", "email")]);
  const ids = requests.map((r) => r.id as string);
  const { data: room } = ids.length ? await supabase.from("deal_messages").select("quote_request_id, sender, body, file_name, created_at").in("quote_request_id", ids) : { data: [] };
  const tidy = (rows: Record<string, unknown>[]) => rows.map((row) => Object.fromEntries(Object.entries(withoutSecrets(row)).filter(([key]) => !/note|lost_reason|lead_|score|cost|margin/i.test(key))));
  const body = JSON.stringify({ email, made: new Date().toISOString(), account: tidy(account), requests: tidy(requests), shipments: tidy(shipments), emails: tidy(messages), dealMessages: room ?? [], calls: tidy(calls), alerts: tidy(alerts), questions: tidy(questions), sourcingRequests: tidy(sourcing), reviews: tidy(reviews), newsletter: tidy(newsletter), referrals: tidy([...referrals, ...codes]) }, null, 2);
  return new Response(body, { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="my-data.json"', "Cache-Control": "no-store" } });
}
