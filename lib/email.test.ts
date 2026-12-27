import { describe, it, expect, vi, afterEach } from "vitest";
import { sendEmail } from "@/lib/email";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("sendEmail", () => {
  it("sends answers to our own inbox unless the caller says otherwise", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubEnv("RESEND_FROM_EMAIL", "a@send.example");
    const sent: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)).reply_to);
      return new Response(JSON.stringify({ id: "1" }), { status: 200 });
    });
    await sendEmail({ to: "x@example.com", subject: "s", html: "h" });
    await sendEmail({ to: "x@example.com", subject: "s", html: "h", replyTo: "other@example.com" });
    expect(sent).toEqual(["hello@theuniquechoice.com", "other@example.com"]);
  });
});
