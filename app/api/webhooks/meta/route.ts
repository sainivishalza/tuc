import { inboxSettings, saveMessages } from "@/lib/inbox/store";
import { parseWebhook, signatureOk } from "@/lib/inbox/meta";
import { safeCompare } from "@/lib/adminAuth";
import { saveMetaLeads } from "@/lib/metaLeads";
import { parseComments } from "@/lib/socialComments";
import { socialSettings } from "@/lib/socialStore";
import { alertUrgentComments, handleButtonPresses } from "@/lib/socialMore";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export const dynamic = "force-dynamic";

/** Meta calls this once to check the address is ours. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const { meta_verify_token: token } = await inboxSettings();
  if (params.get("hub.mode") === "subscribe" && token && safeCompare(params.get("hub.verify_token") ?? "", token)) {
    return new Response(params.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const raw = await request.text();
  const { meta_app_secret: secret } = await inboxSettings();
  if (!signatureOk(raw, request.headers.get("x-hub-signature-256"), secret)) return new Response("Forbidden", { status: 403 });
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  await saveMessages(parseWebhook(payload));
  await saveMetaLeads(payload).catch((err) => console.warn(`[meta leads] ${err instanceof Error ? err.message : err}`));
  // Comments on our own posts are kept only while comment replies are switched on in Social agent.
  const comments = parseComments(payload);
  if (comments.length && (await socialSettings()).comments_on) {
    await getSupabaseAdminClient().from("social_comments").upsert(comments, { onConflict: "comment_id", ignoreDuplicates: true });
    // An upset comment reaches the owner on WhatsApp at once, when he switched alerts on.
    if (comments.some((c) => c.urgent)) await alertUrgentComments().catch(() => 0);
  }
  // The owner's own Approve or Turn down press on WhatsApp.
  await handleButtonPresses(payload).catch(() => 0);
  return new Response("ok");
}
