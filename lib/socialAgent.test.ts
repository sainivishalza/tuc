import { beforeEach, describe, expect, it, vi } from "vitest";

/** A small in-memory stand-in for the database, enough for the social agent's reads and writes. */
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("@/lib/supabase/adminClient", () => {
  const table = (name: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let action: { kind: "select" | "update" | "insert" | "upsert"; patch?: Row | Row[]; returning?: boolean } = { kind: "select" };
    const orderBy: { key: string; asc: boolean }[] = [];
    let max = Infinity;
    let single = false;
    let headCount = false;
    const rows = () => (db.tables[name] ??= []);
    const b = {
      select: (_cols?: string, opts?: { head?: boolean; count?: string }) => { if (action.kind !== "select") action.returning = true; if (opts?.head) headCount = true; return b; },
      eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return b; },
      neq: (k: string, v: unknown) => { filters.push((r) => r[k] !== v); return b; },
      lte: (k: string, v: string) => { filters.push((r) => String(r[k]) <= v); return b; },
      gte: (k: string, v: string) => { filters.push((r) => String(r[k]) >= v); return b; },
      in: (k: string, v: unknown[]) => { filters.push((r) => v.includes(r[k])); return b; },
      not: (k: string) => { filters.push((r) => r[k] !== null && r[k] !== undefined); return b; },
      like: (k: string, pattern: string) => { const parts = pattern.split("%"); filters.push((r) => { const v = String(r[k] ?? ""); return v.startsWith(parts[0]) && v.endsWith(parts.at(-1) ?? "") && parts.slice(1, -1).every((x) => v.includes(x)); }); return b; },
      order: (key: string, o?: { ascending?: boolean }) => { orderBy.push({ key, asc: o?.ascending !== false }); return b; },
      limit: (n: number) => { max = n; return b; },
      maybeSingle: () => { single = true; return b; },
      single: () => { single = true; return b; },
      update: (patch: Row) => { action = { kind: "update", patch }; return b; },
      insert: (patch: Row | Row[]) => { action = { kind: "insert", patch }; return b; },
      upsert: (patch: Row | Row[]) => { action = { kind: "upsert", patch }; return b; },
      then: (resolve: (v: unknown) => void) => {
        const match = rows().filter((r) => filters.every((f) => f(r)));
        if (action.kind === "insert" || action.kind === "upsert") {
          for (const p of [action.patch].flat() as Row[]) {
            const found = action.kind === "upsert" ? rows().find((r) => (p.id && r.id === p.id) || (p.comment_id && r.comment_id === p.comment_id)) : undefined;
            if (found) Object.assign(found, p);
            else rows().push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), status: "draft", results: {}, ...p });
          }
          return resolve({ data: [], error: null });
        }
        if (action.kind === "update") {
          for (const r of match) Object.assign(r, action.patch);
          return resolve({ data: action.returning ? match.map((r) => ({ id: r.id })) : null, error: null });
        }
        let out = [...match];
        for (const o of [...orderBy].reverse()) out.sort((a, c) => (String(a[o.key]) < String(c[o.key]) ? -1 : String(a[o.key]) > String(c[o.key]) ? 1 : 0) * (o.asc ? 1 : -1));
        out = out.slice(0, max);
        if (headCount) return resolve({ count: out.length, data: null, error: null });
        return resolve({ data: single ? out[0] ?? null : out, error: null });
      },
    };
    return b;
  };
  return { getSupabaseAdminClient: () => ({ from: table }) };
});
const ai = vi.hoisted(() => ({ answer: vi.fn() }));
vi.mock("@/lib/ai/store", () => ({ askAi: ai.answer }));
vi.mock("@/lib/actions/supplierProducts", () => ({
  getPublicProducts: async () => [
    { id: "p1", title: "Steel bottle", description: "Keeps water cold", image_urls: ["https://cdn.example/b1.jpg", "https://cdn.example/b2.jpg"], moq: "100", lead_time: "15 days", category_name: "Kitchen", created_at: "2026-12-20T00:00:00Z" },
    { id: "p2", title: "Desk lamp", description: "LED", image_urls: ["https://cdn.example/l1.jpg"], moq: "50", lead_time: "10 days", category_name: "Lighting", created_at: "2026-12-10T00:00:00Z" },
    { id: "p3", title: "No photo", description: "", image_urls: [], moq: null, lead_time: null, category_name: null, created_at: "2026-12-25T00:00:00Z" },
  ],
}));

import { runSocialDrafts } from "@/lib/socialAgent";
import { runSocialPosts } from "@/lib/social";

const net: { calls: { url: string; body: unknown }[] } = { calls: [] };
beforeEach(() => {
  db.tables = {
    platform_settings: [{ id: "default", feature_flags: { socialPosts: true } }],
    inbox_settings: [{ id: "default", meta_page_token: "PAGE", instagram_id: "555", whatsapp_token: "WA", whatsapp_phone_id: "123" }],
    social_settings: [{ id: "default", platforms: { facebook: { on: true }, instagram: { on: true }, pinterest: { on: false } }, drafts_on: true, drafts_per_day: 5, draft_hour: 9, post_time: "18:30", notify_on: true, approval_whatsapp: "919896739100", last_draft_day: "" }],
    social_posts: [],
    social_comments: [],
    analytics_events: [],
  };
  net.calls = [];
  ai.answer.mockReset();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    net.calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify({ id: `id${net.calls.length}` }), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});

const nineThirtyIst = Date.parse("2026-12-28T04:00:00Z");

describe("the social agent, from draft to post", () => {
  it("writes drafts once a day after the hour, tells the owner, and posts nothing", async () => {
    ai.answer.mockResolvedValue({ text: '{"title":"Cold bottle","body":"A steel bottle for your shop. Ask us on WhatsApp for the price.","facebook":"FB words","instagram":"IG words"}', provider: "test" });
    expect(await runSocialDrafts(Date.parse("2026-12-28T02:00:00Z"))).toMatchObject({ drafts: 0 });

    const round = await runSocialDrafts(nineThirtyIst);
    expect(round).toMatchObject({ drafts: 2, notified: true });
    const posts = db.tables.social_posts;
    expect(posts.map((p) => [p.product_id, p.kind, p.status, p.made_by])).toEqual([["p1", "carousel", "draft", "agent"], ["p2", "photo", "draft", "agent"]]);
    expect(posts[0].platforms).toEqual(["facebook", "instagram"]);
    expect(posts[0].captions).toEqual({ facebook: "FB words", instagram: "IG words" });
    expect(posts[0].link).toBe("https://theuniquechoice.com/en/products/p1");
    expect([posts[0].post_at, posts[1].post_at]).toEqual(["2026-12-28T13:00:00.000Z", "2026-12-29T13:00:00.000Z"]);
    // The only call out is the WhatsApp note to the owner's own number.
    expect(net.calls.map((c) => c.url)).toEqual(["https://graph.facebook.com/123/messages"]);
    expect(net.calls[0].body).toMatchObject({ to: "919896739100", type: "text" });

    // The same day again makes nothing new.
    expect(await runSocialDrafts(nineThirtyIst + 3_600_000)).toMatchObject({ drafts: 0 });
    expect(db.tables.social_posts).toHaveLength(2);
  });

  it("posts nothing that is not approved, and an approved post goes once to each place switched on", async () => {
    ai.answer.mockResolvedValue({ text: '{"title":"T","body":"Body words here"}', provider: "test" });
    await runSocialDrafts(nineThirtyIst);
    net.calls = [];
    db.tables.social_posts.forEach((p) => (p.post_at = "2026-01-01T00:00:00.000Z"));
    expect(await runSocialPosts()).toBe(0);
    expect(net.calls).toEqual([]);

    const photo = db.tables.social_posts.find((p) => p.kind === "photo")!;
    photo.status = "approved";
    photo.platforms = ["facebook", "instagram", "pinterest"];
    expect(await runSocialPosts()).toBe(0);
    expect(photo.status).toBe("failed");
    const results = photo.results as Record<string, { ok: boolean; error?: string }>;
    expect(results.facebook.ok && results.instagram.ok).toBe(true);
    expect(results.pinterest).toMatchObject({ ok: false, error: expect.stringMatching(/switched off/) });
    expect(net.calls.map((c) => c.url.replace("https://graph.facebook.com/", ""))).toEqual(["me/photos", "555/media", "555/media_publish"]);
    expect(String((net.calls[0].body as { message: string }).message)).toContain("utm_source=facebook");

    // Approved again with Pinterest still off: Facebook and Instagram are not sent to twice.
    net.calls = [];
    photo.status = "approved";
    await runSocialPosts();
    expect(net.calls).toEqual([]);

    // With planned posts switched off, nothing at all goes out.
    photo.status = "approved";
    db.tables.platform_settings[0].feature_flags = { socialPosts: false };
    expect(await runSocialPosts()).toBe(0);
    expect(photo.status).toBe("approved");
  });

  it("makes no draft when everything is switched off", async () => {
    db.tables.social_settings[0].drafts_on = false;
    expect(await runSocialDrafts(nineThirtyIst)).toMatchObject({ drafts: 0 });
    expect(ai.answer).not.toHaveBeenCalled();
    expect(net.calls).toEqual([]);
  });

  it("drafts replies to comments but never sends them", async () => {
    db.tables.social_settings[0].drafts_on = false;
    db.tables.social_settings[0].comments_on = true;
    db.tables.social_comments = [{ id: "c1", platform: "facebook", comment_id: "fb1", author: "Asha", body: "Price?", urgent: false, status: "new", created_at: "2026-12-28T00:00:00Z" }];
    ai.answer.mockResolvedValue({ text: "Thanks Asha, please message us on WhatsApp for the price.", provider: "test" });
    expect(await runSocialDrafts(nineThirtyIst)).toMatchObject({ replies: 1 });
    expect(db.tables.social_comments[0]).toMatchObject({ status: "drafted", reply_draft: expect.stringContaining("WhatsApp") });
    expect(net.calls).toEqual([]);
  });
});
