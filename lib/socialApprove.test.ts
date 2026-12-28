import { describe, expect, it } from "vitest";
import { buttonId, buttonPresses, buttonsRequest, readButtonId, sameNumber } from "@/lib/socialApprove";

const ID = "22222222-2222-4222-8222-222222222222";
const SECRET = "s".repeat(40);

describe("WhatsApp Approve buttons", () => {
  it("signs each button, and refuses a changed one", () => {
    const a = buttonId("approve", ID, SECRET);
    expect(a.length).toBeLessThan(256);
    expect(readButtonId(a, SECRET)).toEqual({ action: "approve", postId: ID });
    expect(readButtonId(buttonId("reject", ID, SECRET), SECRET)?.action).toBe("reject");
    expect(readButtonId(a.replace("sp:a:", "sp:r:"), SECRET)).toBeNull();
    expect(readButtonId(a, "other".repeat(10))).toBeNull();
    expect(readButtonId(a, "")).toBeNull();
    expect(readButtonId("sp:a:not-an-id:123", SECRET)).toBeNull();
  });
  it("reads presses from Meta's webhook", () => {
    const payload = { object: "whatsapp_business_account", entry: [{ changes: [{ value: { messages: [{ from: "919896739100", type: "interactive", interactive: { button_reply: { id: buttonId("approve", ID, SECRET) } } }, { from: "1", text: { body: "hi" } }] } }] }] };
    expect(buttonPresses(payload)).toHaveLength(1);
    expect(buttonPresses({ object: "page", entry: [] })).toEqual([]);
  });
  it("counts only the owner's own number", () => {
    expect(sameNumber("919896739100", "+91 98967 39100")).toBe(true);
    expect(sameNumber("919896739101", "919896739100")).toBe(false);
    expect(sameNumber("", "")).toBe(false);
  });
  it("builds the message, or says what is missing", () => {
    const post = { id: ID, title: "Bottle", body: "Text", post_at: "2026-12-29T13:00:00Z" };
    expect(buttonsRequest(post, "919896739100", { token: "", phoneId: "1", secret: SECRET })).toHaveProperty("error");
    expect(buttonsRequest(post, "12", { token: "t", phoneId: "1", secret: SECRET })).toHaveProperty("error");
    const r = buttonsRequest(post, "919896739100", { token: "t", phoneId: "123", secret: SECRET });
    expect("body" in r && JSON.stringify(r.body)).toContain("18:30 India time");
  });
});
