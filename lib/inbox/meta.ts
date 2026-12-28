/** Messages from Meta (Facebook, Instagram, WhatsApp): checking they really come from Meta, reading them, and building replies. */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Channel, InboxSettings, NewMessage } from "@/lib/inbox/types";

export function signatureOk(raw: string, header: string | null, appSecret: string): boolean {
  if (!appSecret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(`sha256=${createHmac("sha256", appSecret).update(raw).digest("hex")}`);
  const given = Buffer.from(header);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the webhook body is whatever Meta sends; every field is checked before use */
export function parseWebhook(payload: any): NewMessage[] {
  const out: NewMessage[] = [];
  const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 4000) : "");
  const add = (channel: Channel, thread: unknown, name: unknown, body: unknown, id: unknown, millis: number) => {
    if (typeof thread !== "string" || typeof id !== "string" || !thread || !id) return;
    out.push({ channel, thread, sender_name: text(name), direction: "in", subject: "", body: text(body) || "[attachment]", external_id: `${channel}:${id}`, created_at: new Date(Number.isFinite(millis) && millis > 0 ? millis : Date.now()).toISOString() });
  };
  for (const entry of payload?.entry ?? []) {
    for (const event of entry?.messaging ?? []) {
      // An echo is our own message coming back.
      if (!event?.message || event.message.is_echo) continue;
      add(payload.object === "instagram" ? "instagram" : "facebook", event.sender?.id, "", event.message.text, event.message.mid, Number(event.timestamp));
    }
    for (const change of entry?.changes ?? []) {
      const value = change?.value;
      if (payload.object !== "whatsapp_business_account") continue;
      for (const message of value?.messages ?? []) {
        // The owner's Approve or Turn down press on a social post is handled by the social agent, not the inbox.
        if (String(message?.interactive?.button_reply?.id ?? "").startsWith("sp:")) continue;
        const contact = (value.contacts ?? []).find((c: any) => c?.wa_id === message?.from);
        add("whatsapp", message?.from, contact?.profile?.name, message?.text?.body, message?.id, Number(message?.timestamp) * 1000);
      }
    }
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** The call that sends one reply, or why it cannot be made. */
export function replyRequest(channel: Exclude<Channel, "email">, to: string, text: string, settings: InboxSettings): { url: string; token: string; body: object } | { error: string } {
  if (channel === "whatsapp") {
    if (!settings.whatsapp_token || !/^\d+$/.test(settings.whatsapp_phone_id)) return { error: "Add the WhatsApp token and phone number ID first." };
    return { url: `https://graph.facebook.com/${settings.whatsapp_phone_id}/messages`, token: settings.whatsapp_token, body: { messaging_product: "whatsapp", to, type: "text", text: { body: text } } };
  }
  if (!settings.meta_page_token) return { error: "Add the Facebook Page token first." };
  return { url: "https://graph.facebook.com/me/messages", token: settings.meta_page_token, body: { recipient: { id: to }, message: { text }, messaging_type: "RESPONSE" } };
}

/** A message Meta allows at any time, because its text was approved beforehand. */
export function templateRequest(to: string, values: string[], settings: InboxSettings): { url: string; token: string; body: object } | null {
  if (!settings.whatsapp_token || !/^\d+$/.test(settings.whatsapp_phone_id) || !/^[a-z0-9_]+$/.test(settings.whatsapp_template)) return null;
  const parameters = values.map((text) => ({ type: "text", text: text.slice(0, 200) }));
  return { url: `https://graph.facebook.com/${settings.whatsapp_phone_id}/messages`, token: settings.whatsapp_token, body: { messaging_product: "whatsapp", to, type: "template", template: { name: settings.whatsapp_template, language: { code: "en" }, components: [{ type: "body", parameters }] } } };
}
