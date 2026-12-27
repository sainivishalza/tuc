import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { parseWebhook, replyRequest, signatureOk } from "@/lib/inbox/meta";
import type { InboxSettings } from "@/lib/inbox/types";

const none: InboxSettings = { imap_user: "", imap_password: "", meta_verify_token: "", meta_app_secret: "", meta_page_token: "", whatsapp_token: "", whatsapp_phone_id: "", whatsapp_template: "", instagram_id: "", google_client_id: "", google_client_secret: "" };

describe("Meta messages", () => {
  it("accepts only a body signed with the app secret", () => {
    const sig = `sha256=${createHmac("sha256", "s").update("{}").digest("hex")}`;
    expect(signatureOk("{}", sig, "s")).toBe(true);
    expect(signatureOk("{ }", sig, "s")).toBe(false);
    expect(signatureOk("{}", sig, "")).toBe(false);
    expect(signatureOk("{}", null, "s")).toBe(false);
  });

  it("reads Facebook and WhatsApp messages and skips our own echoes", () => {
    const fb = parseWebhook({ object: "page", entry: [{ messaging: [{ sender: { id: "u1" }, message: { mid: "m1", text: "hi" }, timestamp: 1_700_000_000_000 }, { sender: { id: "p" }, message: { mid: "m2", is_echo: true } }] }] });
    expect(fb).toHaveLength(1);
    expect(fb[0]).toMatchObject({ channel: "facebook", thread: "u1", body: "hi", external_id: "facebook:m1" });
    const wa = parseWebhook({ object: "whatsapp_business_account", entry: [{ changes: [{ value: { contacts: [{ wa_id: "91", profile: { name: "A" } }], messages: [{ from: "91", id: "w1", timestamp: "1700000000", type: "image" }] } }] }] });
    expect(wa[0]).toMatchObject({ channel: "whatsapp", sender_name: "A", body: "[attachment]" });
    expect(parseWebhook(null)).toEqual([]);
  });

  it("will not build a reply without the token", () => {
    expect(replyRequest("facebook", "u1", "x", none)).toHaveProperty("error");
    expect(replyRequest("whatsapp", "91", "x", { ...none, whatsapp_token: "t", whatsapp_phone_id: "1/../2" })).toHaveProperty("error");
    expect(replyRequest("whatsapp", "91", "x", { ...none, whatsapp_token: "t", whatsapp_phone_id: "123" })).toMatchObject({ url: "https://graph.facebook.com/123/messages" });
  });
});
