import { inboxSettings, saveMessages } from "@/lib/inbox/store";
import { parseWebhook, signatureOk } from "@/lib/inbox/meta";
import { safeCompare } from "@/lib/adminAuth";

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
  return new Response("ok");
}
