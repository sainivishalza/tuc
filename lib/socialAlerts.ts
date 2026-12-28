/** WhatsApp messages to the owner: the one channel the agent uses to reach him by itself. Server only. */
import "server-only";
import { inboxSettings } from "@/lib/inbox/store";
import { PLATFORM_NAMES, type Platform } from "@/lib/socialPlatforms";
import { istDay } from "@/lib/socialDrafts";
import { writeSettings, type SocialSettings } from "@/lib/socialStore";

/** One WhatsApp message to the owner's own number. An approved template is used when one is saved, since Meta allows free text only within 24 hours of his own last message. */
export async function messageOwner(settings: SocialSettings, text: string): Promise<boolean> {
  const inbox = await inboxSettings();
  const to = settings.approval_whatsapp.replace(/\D/g, "");
  if (!inbox.whatsapp_token || !/^\d+$/.test(inbox.whatsapp_phone_id) || to.length < 8) return false;
  const body = /^[a-z0-9_]+$/.test(settings.alert_template)
    ? { messaging_product: "whatsapp", to, type: "template", template: { name: settings.alert_template, language: { code: "en" }, components: [{ type: "body", parameters: [{ type: "text", text: text.replace(/\s*\n+\s*/g, " | ").slice(0, 900) }] }] } }
    : { messaging_product: "whatsapp", to, type: "text", text: { body: text.slice(0, 4000) } };
  const res = await fetch(`https://graph.facebook.com/${inbox.whatsapp_phone_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${inbox.whatsapp_token}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) }).catch(() => null);
  return !!res?.ok;
}

/** A place's saved key stopped working: the owner hears once a day for that place. */
export async function alertKeyProblem(settings: SocialSettings, platform: Platform, error: string, now = Date.now()): Promise<void> {
  if (!settings.key_alerts_on) return;
  const mark = `${istDay(now)}:${platform}`;
  const sent = settings.last_key_alert.split(",").filter((m) => m.startsWith(istDay(now)));
  if (sent.includes(mark)) return;
  await writeSettings({ last_key_alert: [...sent, mark].join(",") });
  await messageOwner(settings, `The Unique Choice: posting on ${PLATFORM_NAMES[platform]} stopped. Its saved key needs a new sign-in in Admin > Social agent. What ${PLATFORM_NAMES[platform]} said: ${error.slice(0, 200)}`);
}

