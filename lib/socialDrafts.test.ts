import { describe, expect, it } from "vitest";
import { approvalRequest, draftMessages, istDay, istHour, kindFor, nextPostTime, parseDraft, pickProducts, platformsFor } from "@/lib/socialDrafts";
import { commentReplyRequest, isUrgent, parseComments } from "@/lib/socialComments";
import { bestPosts, readStats, statsCall } from "@/lib/socialStats";
import { pinterestRefresh, youtubeAccess, youtubeCodeToRefresh, youtubeConnectUrl } from "@/lib/socialTokens";
import { readSettings } from "@/lib/socialStore";
import { readPost } from "@/lib/social";
import type { Http } from "@/lib/socialPlatforms";

const product = (id: string, photos: number, day: string) => ({ id, title: `Item ${id}`, description: "Steel", image_urls: Array.from({ length: photos }, (_, i) => `https://cdn/${id}/${i}.jpg`), moq: "100 pcs", lead_time: "15 days", created_at: `${day}T00:00:00Z` });

describe("when drafts are made and posted", () => {
  // 28 Dec 2026, 04:00 UTC is 09:30 in India.
  const now = Date.parse("2026-12-28T04:00:00Z");
  it("uses India time", () => {
    expect(istDay(now)).toBe("2026-12-28");
    expect(istHour(now)).toBe(9);
    expect(istDay(Date.parse("2026-12-28T19:00:00Z"))).toBe("2026-12-29");
  });
  it("posts at the chosen India time, today if it is still ahead, one day apart", () => {
    expect(nextPostTime(now, "18:30")).toBe("2026-12-28T13:00:00.000Z");
    expect(nextPostTime(now, "08:00")).toBe("2026-12-29T02:30:00.000Z");
    expect(nextPostTime(now, "18:30", 2)).toBe("2026-12-30T13:00:00.000Z");
    expect(nextPostTime(now, "nonsense")).toBe("2026-12-28T13:00:00.000Z");
  });
});

describe("which products and places", () => {
  it("takes products with photos not posted lately, newest first", () => {
    const list = [product("a", 2, "2026-12-01"), product("b", 0, "2026-12-20"), product("c", 1, "2026-12-10"), product("d", 3, "2026-12-15")];
    expect(pickProducts(list, new Set(["d"]), 5).map((p) => p.id)).toEqual(["c", "a"]);
    expect(pickProducts(list, new Set(), 1).map((p) => p.id)).toEqual(["d"]);
    expect(pickProducts(list, new Set(), 0)).toEqual([]);
  });
  it("makes a carousel from several photos, and goes only where that kind fits and is switched on", () => {
    expect(kindFor(product("a", 3, "2026-12-01"))).toBe("carousel");
    expect(kindFor(product("a", 1, "2026-12-01"))).toBe("photo");
    const on = new Set(["facebook", "youtube", "pinterest", "tiktok"]);
    expect(platformsFor("photo", (p) => on.has(p))).toEqual(["facebook", "pinterest"]);
    expect(platformsFor("video", (p) => on.has(p))).toEqual(["facebook", "youtube", "tiktok"]);
  });
});

describe("the AI's draft", () => {
  it("asks for facts only, no price, and learns from turned-down drafts", () => {
    const [system, user] = draftMessages(product("a", 1, "2026-12-01"), { language: "both", tone: "warm", hashtags: "#TUC", banned_words: "" }, ["facebook", "instagram"], ["too long"]);
    expect(system.content).toMatch(/No price/);
    expect(system.content).toMatch(/simple Hindi/);
    expect(system.content).toMatch(/too long/);
    expect(system.content).toMatch(/"instagram":/);
    expect(system.content).not.toMatch(/"youtube":/);
    expect(user.content).toMatch(/Minimum order: 100 pcs/);
  });
  it("reads JSON, drops links the AI wrote, and refuses banned words or a bad answer", () => {
    const answer = 'Sure! {"title":"Bottles","body":"Great bottles. Visit https://evil.example now","facebook":"FB text","youtube":"not asked"}';
    expect(parseDraft(answer, ["facebook"], "")).toEqual({ title: "Bottles", body: "Great bottles. Visit  now", captions: { facebook: "FB text" }, hooks: [] });
    expect(parseDraft(answer, ["facebook"], "cheap, great")).toBeNull();
    expect(parseDraft("no json here", ["facebook"], "")).toBeNull();
    expect(parseDraft('{"title":"x"}', ["facebook"], "")).toBeNull();
    expect(parseDraft('{"body": broken', ["facebook"], "")).toBeNull();
  });
});

describe("approval on WhatsApp", () => {
  const s = { token: "WA", phoneId: "123", template: "" };
  it("sends plain text, or the approved template when one is saved", () => {
    const text = approvalRequest(3, "+91 98967 39100", s);
    expect(text).toMatchObject({ url: "https://graph.facebook.com/123/messages", body: { to: "919896739100", type: "text" } });
    expect(JSON.stringify(text)).toContain("3 new social posts are waiting");
    expect(approvalRequest(1, "919896739100", { ...s, template: "posts_ready" })).toMatchObject({ body: { type: "template", template: { name: "posts_ready", components: [{ parameters: [{ text: "1" }] }] } } });
  });
  it("says what is missing", () => {
    expect(approvalRequest(1, "919896739100", { ...s, token: "" })).toHaveProperty("error");
    expect(approvalRequest(1, "12", s)).toMatchObject({ error: expect.stringMatching(/number/) });
  });
});

describe("comments", () => {
  it("reads new comments on the Page and on Instagram, and skips our own", () => {
    const page = { object: "page", entry: [{ id: "PAGE1", changes: [
      { field: "feed", value: { item: "comment", verb: "add", comment_id: "c1", post_id: "p1", from: { id: "u1", name: "Asha" }, message: "Price please?", created_time: 1766880000 } },
      { field: "feed", value: { item: "comment", verb: "add", comment_id: "c2", post_id: "p1", from: { id: "PAGE1", name: "Us" }, message: "Thanks" } },
      { field: "feed", value: { item: "reaction", verb: "add" } },
    ] }] };
    expect(parseComments(page)).toEqual([{ platform: "facebook", comment_id: "c1", post_ref: "p1", author: "Asha", body: "Price please?", urgent: false, created_at: "2025-12-28T00:00:00.000Z" }]);
    const ig = { object: "instagram", entry: [{ id: "IG1", time: 1766880000, changes: [{ field: "comments", value: { id: "k1", text: "This is a scam, I want a refund", from: { id: "u2", username: "raj" }, media: { id: "m1" } } }] }] };
    expect(parseComments(ig)[0]).toMatchObject({ platform: "instagram", comment_id: "k1", author: "raj", urgent: true });
    expect(parseComments({ object: "whatsapp_business_account", entry: [] })).toEqual([]);
    expect(parseComments(null)).toEqual([]);
  });
  it("marks anger and complaints, and builds the reply call", () => {
    expect(isUrgent("product never arrived")).toBe(true);
    expect(isUrgent("Nice one")).toBe(false);
    expect(commentReplyRequest("facebook", "c1", "Hi", "T")).toEqual({ url: "https://graph.facebook.com/c1/comments", body: { message: "Hi" } });
    expect(commentReplyRequest("instagram", "k1", "Hi", "T")).toMatchObject({ url: "https://graph.facebook.com/k1/replies" });
    expect(commentReplyRequest("facebook", "../me", "Hi", "T")).toHaveProperty("error");
    expect(commentReplyRequest("facebook", "c1", "Hi", "")).toHaveProperty("error");
  });
});

describe("how posts did", () => {
  it("asks each place read-only and reads the numbers", () => {
    expect(statsCall("youtube", "YT1", "2026-12-28", "2026-12-20")?.url).toContain("videos?part=statistics&id=YT1");
    expect(statsCall("pinterest", "P1", "2026-12-28", "2026-12-20")?.url).toContain("start_date=2026-12-20&end_date=2026-12-28");
    expect(statsCall("facebook", "bad id/../x", "", "")).toBeNull();
    expect(statsCall("tiktok", "T1", "", "")).toBeNull();
    expect(readStats("facebook", { reactions: { summary: { total_count: 4 } }, comments: { summary: { total_count: 2 } }, shares: { count: 1 } })).toEqual({ reactions: 4, comments: 2, shares: 1 });
    expect(readStats("instagram", { data: [{ name: "reach", values: [{ value: 120 }] }, { name: "saved", total_value: { value: 3 } }] })).toEqual({ reach: 120, saved: 3 });
    expect(readStats("youtube", { items: [{ statistics: { viewCount: "900", likeCount: "12" } }] })).toEqual({ views: 900, likes: 12, comments: 0 });
    expect(readStats("pinterest", { all: { lifetime_metrics: { IMPRESSION: 50, OUTBOUND_CLICK: 4 } } })).toEqual({ impressions: 50, saves: 0, clicks: 0, visits: 4 });
    expect(bestPosts([{ site_visits: 0 }, { site_visits: 5 }, { site_visits: 9 }]).map((p) => p.site_visits)).toEqual([9, 5]);
  });
});

describe("keys", () => {
  const net = (data: unknown, ok = true): { http: Http; bodies: string[] } => {
    const bodies: string[] = [];
    return { bodies, http: async (_url, init) => { bodies.push(String(init.body)); return { ok, status: ok ? 200 : 400, json: async () => data }; } };
  };
  it("asks Google for upload access that lasts", async () => {
    const url = new URL(youtubeConnectUrl("CID", "S1"));
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("scope")).toContain("youtube.upload");
    expect(url.searchParams.get("redirect_uri")).toBe("https://theuniquechoice.com/api/admin/youtube/callback");
    const a = net({ refresh_token: "R1" });
    expect(await youtubeCodeToRefresh("code", "CID", "SEC", a.http)).toBe("R1");
    await expect(youtubeCodeToRefresh("code", "CID", "SEC", net({}).http)).rejects.toThrow(/no lasting key/);
    expect(await youtubeAccess("CID", "SEC", "R1", net({ access_token: "A1" }).http)).toBe("A1");
    expect(await youtubeAccess("", "SEC", "R1", net({}).http)).toBe("");
    await expect(youtubeAccess("CID", "SEC", "R1", net({ error_description: "revoked" }, false).http)).rejects.toThrow(/refused the saved key.*revoked/);
  });
  it("makes a fresh Pinterest key and keeps the lasting one", async () => {
    expect(await pinterestRefresh("A", "S", "R", net({ access_token: "new" }).http)).toEqual({ access: "new", refresh: "R" });
    expect(await pinterestRefresh("", "S", "R", net({}).http)).toBeNull();
  });
});

describe("saved settings and older posts", () => {
  it("starts with every place and every outward step switched off", () => {
    const s = readSettings(null);
    expect(Object.values(s.platforms).every((p) => p.on === false)).toBe(true);
    expect([s.drafts_on, s.notify_on, s.comments_on, s.stats_on]).toEqual([false, false, false, false]);
    expect(s).toMatchObject({ language: "en", post_time: "18:30", drafts_per_day: 3, youtube_privacy: "private" });
    expect(readSettings({ platforms: { pinterest: { on: true }, myspace: { on: true } }, drafts_per_day: 999, language: "xx", youtube_privacy: "everyone" })).toMatchObject({ platforms: { pinterest: { on: true }, facebook: { on: false } }, drafts_per_day: 20, language: "en", youtube_privacy: "private" });
  });
  it("reads a post saved before this change", () => {
    const old = readPost({ id: "1", body: "Hi", image_url: "https://a/1.jpg", to_facebook: true, to_instagram: true, post_at: "2026-12-01T00:00:00Z", status: "draft" });
    expect(old).toMatchObject({ kind: "photo", media_urls: ["https://a/1.jpg"], platforms: ["facebook", "instagram"], results: {}, made_by: "admin" });
    expect(readPost({ id: "2", body: "Hi", image_url: "", platforms: ["linkedin", "nowhere"], post_at: "x", status: "draft" })).toMatchObject({ kind: "text", platforms: ["linkedin"] });
  });
});
