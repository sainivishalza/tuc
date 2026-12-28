import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/test/fakeDb";

vi.mock("@/lib/supabase/adminClient", async () => { const fake = await import("@/test/fakeDb"); return { getSupabaseAdminClient: () => fake.fakeClient }; });
const ai = vi.hoisted(() => ({ answer: vi.fn() }));
vi.mock("@/lib/ai/store", () => ({ askAi: ai.answer }));
const products = vi.hoisted(() => ({
  list: [] as Record<string, unknown>[],
}));
vi.mock("@/lib/actions/supplierProducts", () => ({ getPublicProducts: async () => products.list }));

import { buttonId } from "@/lib/socialApprove";
import { alertKeyProblem } from "@/lib/socialAlerts";
import { alertUrgentComments, alertViralPosts, backInStock, handleButtonPresses, rewriteTurnedDown, runIdeas, runWeeklyReport } from "@/lib/socialMore";
import { runSocialPosts, readPost } from "@/lib/social";
import { socialSettings } from "@/lib/socialStore";

const SECRET = "x".repeat(48);
const OWNER = "919896739100";
const NOW = Date.parse("2027-03-16T06:00:00Z");
const sent: { url: string; body: Record<string, unknown> }[] = [];
const DRAFT = JSON.stringify({ title: "Holi greetings", hooks: ["Happy Holi from our team"], body: "Happy Holi to every business we work with. Ask for prices on WhatsApp.", facebook: "Happy Holi from The Unique Choice.", instagram: "Happy Holi!" });
const product = (id: string, stock = "in_stock") => ({ id, title: `Product ${id}`, description: "A useful product for shops. ".repeat(6), image_urls: [`https://cdn.example/${id}.jpg`], moq: "100", lead_time: "15 days", category_name: "Kitchen", category_id: "k", created_at: "2027-01-01T00:00:00Z", stock_status: stock });

beforeEach(() => {
  process.env.ADMIN_SESSION_SECRET = SECRET;
  products.list = [product("a"), product("b")];
  db.files = {};
  db.tables = {
    inbox_settings: [{ id: "default", whatsapp_token: "WA", whatsapp_phone_id: "123", meta_page_token: "PAGE", instagram_id: "555" }],
    social_settings: [{ id: "default", platforms: { facebook: { on: true }, instagram: { on: true } }, approval_whatsapp: OWNER, wa_approve_on: true, alerts_on: true, key_alerts_on: true, rewrite_on: true, ideas: { festival: true, shipped: true, back_in_stock: true }, ideas_per_week: 3, festivals: "2027-03-22 Holi", daily_limit: 1, weekly_report_on: true }],
    social_posts: [],
    social_comments: [],
    social_stock_seen: [],
    social_customer_photos: [],
    shipments: [],
    testimonials: [],
    platform_settings: [{ id: "default", feature_flags: { socialPosts: true } }],
    analytics_events: [],
    quote_requests: [],
    social_followers: [],
  };
  sent.length = 0;
  ai.answer.mockReset();
  ai.answer.mockResolvedValue({ text: DRAFT, provider: "test" });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    if (String(url).startsWith("https://cdn.example/")) return new Response(new Uint8Array(await (await import("sharp")).default({ create: { width: 40, height: 40, channels: 3, background: "#123456" } }).jpeg().toBuffer()), { headers: { "content-type": "image/jpeg" } });
    sent.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : {} });
    return new Response("{}", { status: 200 });
  }));
});

const draft = (over: Record<string, unknown> = {}) => {
  const row: Record<string, unknown> & { id: string } = { id: crypto.randomUUID(), status: "draft", body: "A post", title: "T", platforms: ["facebook"], media_urls: [], kind: "text", post_at: "2027-03-17T13:00:00Z", results: {}, risk: "", made_by: "agent", reject_reason: "", rewritten: false, rewrite_of: null, created_at: new Date(NOW - 86_400_000).toISOString(), ...over };
  db.tables.social_posts.push(row);
  return row;
};
const press = (id: string, from = OWNER) => ({ object: "whatsapp_business_account", entry: [{ changes: [{ value: { messages: [{ from, type: "interactive", interactive: { button_reply: { id } } }] } }] }] });

describe("Approve and Turn down on WhatsApp", () => {
  it("approves a draft only from the owner's number with a signed button", async () => {
    const p = draft();
    expect(await handleButtonPresses(press(buttonId("approve", p.id, SECRET), "911111111111"))).toBe(0);
    expect(await handleButtonPresses(press(buttonId("approve", p.id, "wrong".repeat(10))))).toBe(0);
    expect(p.status).toBe("draft");
    expect(await handleButtonPresses(press(buttonId("approve", p.id, SECRET)))).toBe(1);
    expect(p.status).toBe("approved");
    // A second press changes nothing.
    expect(await handleButtonPresses(press(buttonId("approve", p.id, SECRET)))).toBe(0);
  });
  it("never approves a draft that cannot go out as it is", async () => {
    const p = draft({ platforms: [] });
    await handleButtonPresses(press(buttonId("approve", p.id, SECRET)));
    expect(p.status).toBe("draft");
  });
  it("never approves a draft with a risky claim, and turns one down when asked", async () => {
    const risky = draft({ risk: "a guarantee" });
    await handleButtonPresses(press(buttonId("approve", risky.id, SECRET)));
    expect(risky.status).toBe("draft");
    await handleButtonPresses(press(buttonId("reject", risky.id, SECRET)));
    expect(risky.status).toBe("rejected");
  });
  it("does nothing while the buttons are switched off", async () => {
    db.tables.social_settings[0].wa_approve_on = false;
    const p = draft();
    expect(await handleButtonPresses(press(buttonId("approve", p.id, SECRET)))).toBe(0);
    expect(p.status).toBe("draft");
  });
});

describe("alerts to the owner", () => {
  it("tells him about an upset comment once", async () => {
    db.tables.social_comments.push({ id: "c1", platform: "instagram", author: "x", body: "Worst service, still no reply", urgent: true, alerted: false });
    expect(await alertUrgentComments()).toBe(1);
    expect(await alertUrgentComments()).toBe(0);
    expect(sent[0].body.to).toBe(OWNER);
  });
  it("tells him once when a post passes his number of views", async () => {
    const row = draft({ status: "posted", results: { facebook: { ok: true, stats: { views: 5000 } } }, viral_notified: false });
    expect(await alertViralPosts([readPost(row)])).toBe(1);
    expect(row.viral_notified).toBe(true);
  });
  it("tells him about a broken key once a day per place", async () => {
    const s = await socialSettings();
    await alertKeyProblem(s, "facebook", "token expired", NOW);
    await alertKeyProblem(await socialSettings(), "facebook", "token expired", NOW);
    await alertKeyProblem(await socialSettings(), "instagram", "token expired", NOW);
    expect(sent).toHaveLength(2);
  });
  it("sends the Sunday report only on Sunday evening, once", async () => {
    const sunday = Date.parse("2027-03-21T13:00:00Z");
    expect(await runWeeklyReport(await socialSettings(), Date.parse("2027-03-20T13:00:00Z"))).toBe(false);
    expect(await runWeeklyReport(await socialSettings(), sunday)).toBe(true);
    expect(await runWeeklyReport(await socialSettings(), sunday + 60_000)).toBe(false);
    expect(String((sent[0].body.text as { body: string }).body)).toContain("Posts: 0");
  });
});

describe("other kinds of post", () => {
  it("writes a festival draft with a picture card a week ahead, once a day", async () => {
    const r = await runIdeas(await socialSettings(), NOW);
    expect(r.made).toHaveLength(1);
    const post = db.tables.social_posts[0];
    expect(post).toMatchObject({ idea: "festival:2027-03-22", status: "draft", made_by: "agent", kind: "photo" });
    expect(String((post.media_urls as string[])[0])).toMatch(/^https:\/\/store\.example\/social-videos\/card-/);
    expect((await runIdeas(await socialSettings(), NOW)).made).toEqual([]);
  });
  it("uses the real number of shipments sent this week", async () => {
    db.tables.social_settings[0].ideas = { shipped: true };
    for (let i = 0; i < 4; i++) db.tables.shipments.push({ id: `s${i}`, milestone_shipped_at: new Date(NOW - 86_400_000).toISOString() });
    await runIdeas(await socialSettings(), NOW);
    const facts = String(ai.answer.mock.calls[0][0][1].content);
    expect(facts).toContain("Shipments sent in the last 7 days: 4");
  });
  it("notices a product that came back in stock, and only after it was seen out of stock", async () => {
    expect(await backInStock([{ id: "a", stock_status: "out_of_stock" }])).toEqual([]);
    expect(await backInStock([{ id: "a", stock_status: "in_stock" }])).toEqual(["a"]);
    expect(await backInStock([{ id: "a", stock_status: "in_stock" }])).toEqual([]);
  });
  it("stays quiet when every kind is off", async () => {
    db.tables.social_settings[0].ideas = {};
    expect((await runIdeas(await socialSettings(), NOW)).made).toEqual([]);
    expect(ai.answer).not.toHaveBeenCalled();
  });
});

describe("rewrites of turned-down drafts", () => {
  it("writes a new draft once, with the reason, and leaves turn-downs without a reason alone", async () => {
    const a = draft({ status: "rejected", reject_reason: "Too long" });
    const b = draft({ status: "rejected", reject_reason: "" });
    const made = await rewriteTurnedDown(await socialSettings(), NOW);
    expect(made).toHaveLength(1);
    expect(db.tables.social_posts.find((p) => p.id === made[0])).toMatchObject({ rewrite_of: a.id, status: "draft" });
    expect(String(ai.answer.mock.calls[0][0][0].content)).toContain("Too long");
    expect([a.rewritten, b.rewritten]).toEqual([true, false]);
    expect(await rewriteTurnedDown(await socialSettings(), NOW)).toEqual([]);
  });
});

describe("the daily limit", () => {
  it("moves an approved post to the next day when a place already had its posts today", async () => {
    const today = new Date().toISOString();
    draft({ status: "posted", post_at: today, results: { facebook: { ok: true, at: today } } });
    const waiting = draft({ status: "approved", post_at: new Date(Date.now() - 60_000).toISOString() });
    expect(await runSocialPosts()).toBe(0);
    expect(waiting.status).toBe("approved");
    expect(Date.parse(String(waiting.post_at))).toBeGreaterThan(Date.now());
  });
});
