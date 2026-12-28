/** The Approve and Turn down buttons on the owner's WhatsApp, kept apart so they can be tested.
 * Each button carries a signed code, and only a press from the owner's own approval number counts. */
import { createHmac, timingSafeEqual } from "node:crypto";

export type ApproveAction = "approve" | "reject";
const CODE = { approve: "a", reject: "r" } as const;

const sign = (secret: string, action: string, postId: string) => createHmac("sha256", secret).update(`social-approve:${action}:${postId}`).digest("hex").slice(0, 20);

/** The id carried by one button: short enough for WhatsApp's 256-character limit. */
export function buttonId(action: ApproveAction, postId: string, secret: string): string {
  return `sp:${CODE[action]}:${postId}:${sign(secret, CODE[action], postId)}`;
}

/** Reads a pressed button's id back. A wrong or changed signature gives null. */
export function readButtonId(id: string, secret: string): { action: ApproveAction; postId: string } | null {
  const m = /^sp:([ar]):([0-9a-f-]{36}):([0-9a-f]{20})$/.exec(id);
  if (!m || !secret) return null;
  const expected = Buffer.from(sign(secret, m[1], m[2]));
  const given = Buffer.from(m[3]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { action: m[1] === "a" ? "approve" : "reject", postId: m[2] };
}

/** The WhatsApp message with two buttons for one draft. Meta allows it only within 24 hours of the owner's own last message. */
export function buttonsRequest(post: { id: string; title: string; body: string; post_at: string }, to: string, s: { token: string; phoneId: string; secret: string }): { url: string; token: string; body: object } | { error: string } {
  const number = to.replace(/\D/g, "");
  if (!s.token || !/^\d+$/.test(s.phoneId)) return { error: "Add the WhatsApp token and phone number ID in Inbox settings first." };
  if (number.length < 8) return { error: "Add your WhatsApp number for approvals in Social agent settings." };
  const when = new Date(Date.parse(post.post_at) + 330 * 60_000).toISOString().slice(0, 16).replace("T", " ");
  const text = `${post.title || "New post"}\n\n${post.body}`.slice(0, 900);
  return {
    url: `https://graph.facebook.com/${s.phoneId}/messages`,
    token: s.token,
    body: {
      messaging_product: "whatsapp",
      to: number,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: `${text}\n\nGoes out ${when} India time if you approve.` },
        action: { buttons: [{ type: "reply", reply: { id: buttonId("approve", post.id, s.secret), title: "Approve" } }, { type: "reply", reply: { id: buttonId("reject", post.id, s.secret), title: "Turn down" } }] },
      },
    },
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the webhook body is whatever Meta sends; every field is checked before use */
/** Button presses in a WhatsApp webhook: who pressed and which button. */
export function buttonPresses(payload: any): { from: string; id: string }[] {
  const out: { from: string; id: string }[] = [];
  if (payload?.object !== "whatsapp_business_account") return out;
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      for (const message of change?.value?.messages ?? []) {
        const id = message?.interactive?.button_reply?.id ?? message?.button?.payload;
        if (typeof message?.from === "string" && typeof id === "string" && id.startsWith("sp:")) out.push({ from: message.from, id: id.slice(0, 200) });
      }
    }
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Whether the press came from the owner's own approval number. */
export const sameNumber = (a: string, b: string) => {
  const x = a.replace(/\D/g, "");
  const y = b.replace(/\D/g, "");
  return x.length >= 8 && x === y;
};
