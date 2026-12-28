import { describe, it, expect } from "vitest";
import { matchesSearch, readSearch } from "@/lib/searchQuery";
import { altFor, inLanguage, readJson } from "@/lib/productText";
import { readIdToken, googleUrl } from "@/lib/googleSignIn";
import { templateRequest } from "@/lib/inbox/meta";
import { sendPost, type Http } from "@/lib/socialPlatforms";
import { productFeed } from "@/lib/feed";
import { pageLinks } from "@/lib/pageLinks";
import { queueFor } from "@/lib/ai/brain";

describe("search in plain words", () => {
  const lamp = { title: "LED desk lamp", description: "Aluminium body", category_name: "Lighting", stock_status: "in_stock", sample_available: true, customizable: false, price_tiers: [{ price: 4.5 }] };
  it("reads price, stock and sample", () => {
    expect(readSearch("Looking for LED lamps under $5 in stock with a sample")).toEqual({ words: ["led", "lamp"], maxPrice: 5, inStock: true, sample: true, custom: false });
    expect(readSearch("lamps до 5 долларов в наличии")).toMatchObject({ words: ["lamp"], maxPrice: 5, inStock: true });
    expect(readSearch("lamps 低于 5 美元 现货")).toMatchObject({ words: ["lamp"], maxPrice: 5, inStock: true });
    expect(readSearch("lamps $5 से कम स्टॉक में")).toMatchObject({ words: ["lamp"], maxPrice: 5, inStock: true });
    expect(readSearch("lamps أقل من 5 دولار")).toMatchObject({ words: ["lamp"], maxPrice: 5 });
  });
  it("does not read a size as a price", () => expect(readSearch("bottle 500 ml")).toMatchObject({ words: ["bottle", "500", "ml"], maxPrice: null }));
  it("matches", () => {
    expect(matchesSearch(lamp, "cheap lamps under $5 in stock")).toBe(true);
    expect(matchesSearch(lamp, "lamps under $4")).toBe(false);
    expect(matchesSearch(lamp, "customized lamps")).toBe(false);
    expect(matchesSearch(lamp, "")).toBe(true);
    expect(matchesSearch({ ...lamp, title: "Sample box", sample_available: false }, "sample box")).toBe(true);
  });
});

describe("product texts", () => {
  const p = { title: "Lamp", description: "Nice", image_alts: { a: "A lamp" }, translations: { source: { title: "Lamp", description: "Nice" }, texts: { ru: { title: "Лампа", description: "" } } } };
  it("translates only while the original is unchanged", () => {
    expect(inLanguage(p, "ru")).toMatchObject({ title: "Лампа", description: "Nice" });
    expect(inLanguage(p, "zh").title).toBe("Lamp");
    expect(inLanguage({ ...p, title: "New lamp" }, "ru").title).toBe("New lamp");
    expect(inLanguage({ ...p, translations: null }, "ru").title).toBe("Lamp");
  });
  it("falls back to the title for a photo", () => expect([altFor(p, "a"), altFor(p, "b")]).toEqual(["A lamp", "Lamp"]));
  it("reads JSON out of an answer", () => {
    expect(readJson('Sure: {"title":"x"} ok')).toEqual({ title: "x" });
    expect(readJson("{nope}")).toBeNull();
  });
});

describe("Google sign-in", () => {
  const token = (claims: object) => `h.${Buffer.from(JSON.stringify({ iss: "https://accounts.google.com", aud: "me", nonce: "n", exp: 2000, email_verified: true, email: "Ana@X.co", name: "Ana", ...claims })).toString("base64url")}.s`;
  it("accepts only a checked address meant for this site and this visit", () => {
    expect(readIdToken(token({}), "me", "n", 1_000_000)).toEqual({ email: "ana@x.co", name: "Ana" });
    for (const bad of [{ aud: "other" }, { nonce: "x" }, { email_verified: false }, { exp: 1 }, { iss: "https://evil.example" }, { email: "" }]) expect(readIdToken(token(bad), "me", "n", 1_000_000)).toBeNull();
    expect(readIdToken(token({ nonce: "" }), "me", "", 1_000_000)).toBeNull();
    expect(readIdToken("junk", "me", "n")).toBeNull();
  });
  it("keeps the nonce apart from the state", () => expect(googleUrl("me", "s.n")).toContain("state=s&nonce=n"));
});

describe("sending outside", () => {
  const settings = { imap_user: "", imap_password: "", meta_verify_token: "", meta_app_secret: "", meta_page_token: "", whatsapp_token: "t", whatsapp_phone_id: "12", whatsapp_template: "shipment_update", instagram_id: "", google_client_id: "", google_client_secret: "" };
  it("needs an approved WhatsApp template", () => {
    expect(templateRequest("447", ["UC1", "Shipped"], settings)?.body).toMatchObject({ type: "template", template: { name: "shipment_update" } });
    expect(templateRequest("447", ["UC1"], { ...settings, whatsapp_template: "" })).toBeNull();
  });
  it("posts to each chosen place and reports problems", async () => {
    const calls: string[] = [];
    const http: Http = async (url) => { calls.push(url.replace("https://graph.facebook.com/", "")); return { ok: true, status: 200, json: async () => ({ id: "9" }) }; };
    const keys = { metaPageToken: "t", instagramId: "5", youtubeAccessToken: "", youtubePrivacy: "private" as const, pinterestToken: "", pinterestBoardId: "", tiktokToken: "", linkedinToken: "", linkedinOrgId: "", xToken: "" };
    const tools = { http, wait: async () => undefined, download: async () => new Uint8Array() };
    const post = { id: "p1", kind: "photo" as const, body: "Hi", title: "", link: "", media_urls: ["https://x/y.jpg"], video_url: "", captions: {} };
    const done = await sendPost(post, ["facebook", "instagram"], {}, () => true, keys, tools);
    expect(done.facebook?.ok && done.instagram?.ok).toBe(true);
    expect(calls).toEqual(["me/photos", "5/media", "5/media_publish"]);
    const failed = await sendPost({ ...post, media_urls: [] }, ["facebook", "instagram"], {}, () => true, keys, { ...tools, http: async () => { throw new Error("no"); } });
    expect([failed.facebook?.error, failed.instagram?.error]).toEqual(["add a photo", "add a photo"]);
  });
  it("sends a picture only to a service that can see", () => {
    const row = { id: "1", name: "a", base_url: "", model: "", api_key: "k", is_active: true, chat_only: false, can_see: false, sort: 1, paused_until: null, last_ok_at: null, last_error: null, last_error_at: null };
    expect(queueFor([row, { ...row, id: "2", can_see: true }], false, new Date(), true).map((p) => p.id)).toEqual(["2"]);
    expect(queueFor([row], false)).toHaveLength(1);
  });
});

describe("feed and links", () => {
  it("escapes what suppliers typed", () => {
    const feed = productFeed([{ id: "1", title: "A & <b>", description: null, created_at: "2026-12-27T00:00:00Z" }]);
    expect(feed).toContain("<title>A &amp; &lt;b&gt;</title>");
    expect(feed).toContain("Sun, 27 Dec 2026");
  });
  it("collects links to our own open pages only", () => {
    expect(pageLinks('<a class="x" href="/en/faq#a">1</a><a href="https://x.co/">2</a><a href="/portal">3</a><a href="mailto:a@b.co">4</a><a href="/en?a=1&amp;b=2">5</a>', "https://s.co")).toEqual(["https://s.co/en/faq", "https://s.co/en?a=1&b=2"]);
  });
});
