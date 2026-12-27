import { describe, it, expect } from "vitest";
import { askInOrder, chatUrl, pauseUntil, queueFor, type AiProviderRow } from "@/lib/ai/brain";

const row = (id: string, extra: Partial<AiProviderRow> = {}): AiProviderRow => ({ id, name: id, base_url: `https://${id}.example/v1`, model: "m", api_key: "k", is_active: true, chat_only: false, can_see: false, sort: 1, paused_until: null, last_ok_at: null, last_error: null, last_error_at: null, ...extra });
const ok = () => new Response(JSON.stringify({ choices: [{ message: { content: "hello" } }] }), { status: 200 });

describe("AI providers", () => {
  it("moves to the next service when one is over its limit, and remembers why", async () => {
    const saved: Record<string, Partial<AiProviderRow>> = {};
    const fetcher = (async (url: string | URL | Request) => (String(url).includes("first") ? new Response("", { status: 429, headers: { "retry-after": "120" } }) : ok())) as typeof fetch;
    const answer = await askInOrder([row("first"), row("second", { sort: 2, last_error: "answered HTTP 401", last_error_at: "2026-01-01" })], [{ role: "user", content: "hi" }], { fetcher, record: async (id, patch) => void (saved[id] = patch) });

    expect(answer).toEqual({ text: "hello", provider: "second: m" });
    expect(saved.first.last_error).toBe("over its limit (HTTP 429)");
    expect(saved.first.paused_until).toBeTruthy();
    expect(saved.second).toMatchObject({ last_error: null, last_error_at: null, paused_until: null });
  });

  it("gives nothing when every service fails", async () => {
    const fetcher = (async () => new Response("", { status: 401 })) as typeof fetch;
    expect(await askInOrder([row("a")], [{ role: "user", content: "hi" }], { fetcher, record: async () => {} })).toBeNull();
  });

  it("skips resting, switched-off and keyless services, and keeps chat services for the chat", () => {
    const all = [row("draft"), row("chat", { chat_only: true, sort: 9 }), row("off", { is_active: false }), row("nokey", { api_key: "" }), row("resting", { paused_until: "2999-01-01" })];
    expect(queueFor(all, false).map((p) => p.id)).toEqual(["draft"]);
    expect(queueFor(all, true).map((p) => p.id)).toEqual(["chat", "draft"]);
  });

  it("builds the address once and never pauses more than a day", () => {
    expect(chatUrl("https://x.example/v1/")).toBe("https://x.example/v1/chat/completions");
    expect(chatUrl("https://x.example/v1/chat/completions")).toBe("https://x.example/v1/chat/completions");
    const now = new Date("2026-12-27T00:00:00Z");
    expect(pauseUntil("999999", null, now).toISOString()).toBe("2026-12-28T00:00:00.000Z");
  });
});
