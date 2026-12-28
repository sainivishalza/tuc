import { describe, expect, it } from "vitest";
import { campaignOf, cannotSend, captionFor, sendPost, trackedLink, xText, type Http, type Keys, type PostToSend } from "@/lib/socialPlatforms";

const keys: Keys = { metaPageToken: "PAGE", instagramId: "555", youtubeAccessToken: "YT", youtubePrivacy: "private", pinterestToken: "PIN", pinterestBoardId: "B1", tiktokToken: "TT", linkedinToken: "LI", linkedinOrgId: "77", xToken: "XT" };
const post: PostToSend = { id: "abcd1234-0000-0000-0000-000000000000", kind: "photo", body: "Steel water bottles", title: "Bottles", link: "https://theuniquechoice.com/en/products/p1", media_urls: ["https://cdn.example/1.jpg", "https://cdn.example/2.jpg"], video_url: "https://cdn.example/v.mp4", captions: {} };

type Call = { url: string; method?: string; headers?: Record<string, string>; body?: unknown };
function fakeNet(answers: (url: string, n: number) => { ok?: boolean; status?: number; data?: unknown; location?: string } = () => ({})) {
  const calls: Call[] = [];
  const http: Http = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: typeof init.body === "string" ? (init.headers?.["Content-Type"]?.includes("json") ? JSON.parse(init.body) : init.body) : init.body });
    const a = answers(url, calls.length);
    return { ok: a.ok ?? true, status: a.status ?? 200, json: async () => a.data ?? { id: `id${calls.length}` }, headers: { get: (n: string) => (n.toLowerCase() === "location" ? a.location ?? null : n.toLowerCase() === "x-restli-id" ? "urn:li:share:9" : null) } };
  };
  return { calls, tools: { http, wait: async () => undefined, download: async () => new Uint8Array([1, 2, 3]) } };
}

describe("tracked links", () => {
  it("marks our own links with the place and the post", () => {
    const url = new URL(trackedLink(post.link, "instagram", post.id));
    expect(url.searchParams.get("utm_source")).toBe("instagram");
    expect(url.searchParams.get("utm_medium")).toBe("social");
    expect(url.searchParams.get("utm_campaign")).toBe(campaignOf(post.id));
    expect(campaignOf(post.id)).toBe("post-abcd1234");
  });
  it("leaves other sites unmarked and refuses anything that is not https", () => {
    expect(trackedLink("https://example.com/a", "facebook", "x")).toBe("https://example.com/a");
    expect(trackedLink("http://theuniquechoice.com/a", "facebook", "x")).toBe("");
    expect(trackedLink("javascript:alert(1)", "facebook", "x")).toBe("");
    expect(trackedLink("", "facebook", "x")).toBe("");
  });
  it("puts the link where each place can use it", () => {
    expect(captionFor(post, "facebook")).toContain("utm_source=facebook");
    expect(captionFor(post, "instagram")).toContain("Link in bio");
    expect(captionFor(post, "instagram")).not.toContain("utm_");
    expect(captionFor({ ...post, kind: "text" }, "facebook")).toBe("Steel water bottles");
    expect(captionFor({ ...post, captions: { pinterest: "Own words" } }, "pinterest")).toMatch(/^Own words\n\nhttps:/);
  });
});

describe("what each place can take", () => {
  it("refuses a post that does not fit before anything is sent", () => {
    expect(cannotSend(post, "youtube")).toMatch(/does not take a photo/);
    expect(cannotSend({ ...post, kind: "text" }, "instagram")).toMatch(/does not take/);
    expect(cannotSend({ ...post, media_urls: [] }, "facebook")).toBe("add a photo");
    expect(cannotSend({ ...post, kind: "carousel", media_urls: ["https://a/1.jpg"] }, "facebook")).toMatch(/at least 2/);
    expect(cannotSend({ ...post, kind: "video", video_url: "" }, "tiktok")).toBe("add the video address");
    expect(cannotSend({ ...post, media_urls: ["http://a/1.jpg"] }, "facebook")).toMatch(/https/);
    expect(cannotSend({ ...post, body: " " }, "facebook")).toBe("write the post");
    expect(cannotSend(post, "facebook")).toBeNull();
  });
});

describe("sending", () => {
  it("Facebook: photo, carousel, text with link, and a Reel", async () => {
    const a = fakeNet();
    await sendPost(post, ["facebook"], {}, () => true, keys, a.tools);
    expect(a.calls.map((c) => c.url)).toEqual(["https://graph.facebook.com/me/photos"]);
    expect(a.calls[0].headers?.Authorization).toBe("Bearer PAGE");

    const b = fakeNet();
    await sendPost({ ...post, kind: "carousel" }, ["facebook"], {}, () => true, keys, b.tools);
    expect(b.calls.map((c) => c.url.split("/").pop())).toEqual(["photos", "photos", "feed"]);
    expect(b.calls[0].body).toMatchObject({ published: false });
    expect(b.calls[2].body).toMatchObject({ attached_media: [{ media_fbid: "id1" }, { media_fbid: "id2" }] });

    const c = fakeNet();
    await sendPost({ ...post, kind: "text" }, ["facebook"], {}, () => true, keys, c.tools);
    expect(c.calls[0].body).toMatchObject({ message: "Steel water bottles" });
    expect((c.calls[0].body as { link: string }).link).toContain("utm_source=facebook");

    const d = fakeNet((url) => (url.endsWith("video_reels") ? { data: { video_id: "V9", success: true } } : {}));
    const r = await sendPost({ ...post, kind: "video" }, ["facebook"], {}, () => true, keys, d.tools);
    expect(r.facebook).toMatchObject({ ok: true, id: "V9" });
    expect(d.calls.map((x) => x.url)).toEqual(["https://graph.facebook.com/me/video_reels", "https://rupload.facebook.com/video-upload/v21.0/V9", "https://graph.facebook.com/me/video_reels"]);
    expect(d.calls[1].headers?.file_url).toBe(post.video_url);
    expect(d.calls[2].body).toMatchObject({ upload_phase: "finish", video_state: "PUBLISHED" });
  });

  it("Instagram: carousel, and a Reel that waits until Instagram has prepared it", async () => {
    const a = fakeNet();
    await sendPost({ ...post, kind: "carousel" }, ["instagram"], {}, () => true, keys, a.tools);
    expect(a.calls.map((c) => c.body)).toEqual([
      { image_url: post.media_urls[0], is_carousel_item: true },
      { image_url: post.media_urls[1], is_carousel_item: true },
      expect.objectContaining({ media_type: "CAROUSEL", children: "id1,id2" }),
      { creation_id: "id3" },
    ]);

    let checks = 0;
    const b = fakeNet((url) => (url.includes("status_code") ? { data: { status_code: ++checks < 3 ? "IN_PROGRESS" : "FINISHED" } } : { data: { id: "C1" } }));
    const r = await sendPost({ ...post, kind: "video" }, ["instagram"], {}, () => true, keys, b.tools);
    expect(r.instagram?.ok).toBe(true);
    expect(checks).toBe(3);
    expect(b.calls[0].body).toMatchObject({ media_type: "REELS", video_url: post.video_url });
    expect(b.calls.at(-1)?.body).toEqual({ creation_id: "C1" });

    const c = fakeNet((url) => (url.includes("status_code") ? { data: { status_code: "ERROR" } } : { data: { id: "C1" } }));
    expect((await sendPost({ ...post, kind: "video" }, ["instagram"], {}, () => true, keys, c.tools)).instagram).toMatchObject({ ok: false, error: expect.stringMatching(/could not use the video/) });
    expect(c.calls.some((x) => x.url.endsWith("media_publish"))).toBe(false);

    const d = fakeNet((url) => (url.includes("status_code") ? { data: { status_code: "IN_PROGRESS" } } : { data: { id: "C1" } }));
    expect((await sendPost({ ...post, kind: "video" }, ["instagram"], {}, () => true, keys, d.tools)).instagram?.error).toMatch(/still preparing/);
  });

  it("YouTube: opens an upload, then sends the video there, as a private Short", async () => {
    const a = fakeNet((url, n) => (n === 1 ? { location: "https://upload.example/session1" } : { data: { id: "YT1" } }));
    const r = await sendPost({ ...post, kind: "video" }, ["youtube"], {}, () => true, keys, a.tools);
    expect(r.youtube).toMatchObject({ ok: true, id: "YT1" });
    expect(a.calls[0].body).toMatchObject({ snippet: { title: "Bottles #Shorts" }, status: { privacyStatus: "private" } });
    expect(a.calls[1]).toMatchObject({ url: "https://upload.example/session1", method: "PUT" });
    const b = fakeNet(() => ({ ok: false, status: 403, data: { error: { message: "quota" } } }));
    expect((await sendPost({ ...post, kind: "video" }, ["youtube"], {}, () => true, keys, b.tools)).youtube?.error).toMatch(/HTTP 403.*quota/);
  });

  it("Pinterest, TikTok and LinkedIn send the right shape", async () => {
    const a = fakeNet();
    await sendPost({ ...post, kind: "carousel" }, ["pinterest"], {}, () => true, keys, a.tools);
    expect(a.calls[0].body).toMatchObject({ board_id: "B1", media_source: { source_type: "multiple_image_urls" } });
    expect((a.calls[0].body as { link: string }).link).toContain("utm_source=pinterest");

    const b = fakeNet(() => ({ data: { data: { publish_id: "T1" } } }));
    const t = await sendPost({ ...post, kind: "video" }, ["tiktok"], {}, () => true, keys, b.tools);
    expect(t.tiktok).toMatchObject({ ok: true, id: "T1" });
    expect(b.calls[0].body).toMatchObject({ post_info: { privacy_level: "SELF_ONLY" }, source_info: { source: "PULL_FROM_URL" } });

    const c = fakeNet();
    const l = await sendPost({ ...post, kind: "text" }, ["linkedin"], {}, () => true, keys, c.tools);
    expect(l.linkedin).toMatchObject({ ok: true, id: "urn:li:share:9" });
    expect(c.calls[0].body).toMatchObject({ author: "urn:li:organization:77", content: { article: { source: expect.stringContaining("utm_source=linkedin") } } });
  });

  it("never sends again where it already went, skips places switched off, and keeps each failure apart", async () => {
    const a = fakeNet((url) => (url.includes("pinterest") ? { ok: false, status: 401, data: { message: "bad token" } } : {}));
    const done = { facebook: { ok: true, id: "old" } };
    const r = await sendPost(post, ["facebook", "instagram", "pinterest", "linkedin"], done, (p) => p !== "linkedin", keys, a.tools);
    expect(r.facebook).toEqual({ ok: true, id: "old" });
    expect(a.calls.some((c) => c.url.includes("me/photos"))).toBe(false);
    expect(r.instagram?.ok).toBe(true);
    expect(r.pinterest).toMatchObject({ ok: false, error: expect.stringMatching(/Pinterest did not accept it \(HTTP 401\): bad token/) });
    expect(r.linkedin).toMatchObject({ ok: false, error: expect.stringMatching(/switched off/) });
    expect(a.calls.some((c) => c.url.includes("linkedin"))).toBe(false);
  });

  it("says which key is missing", async () => {
    const a = fakeNet();
    const r = await sendPost(post, ["instagram", "pinterest"], {}, () => true, { ...keys, instagramId: "", pinterestBoardId: "" }, a.tools);
    expect(r.instagram?.error).toMatch(/Instagram account ID/);
    expect(r.pinterest?.error).toMatch(/board ID/);
    expect(a.calls).toEqual([]);
  });
});

describe("X", () => {
  it("keeps a post within 280 characters, counting the link as 25", () => {
    const long = { ...post, body: "word ".repeat(100) };
    const text = xText(long);
    const [words, link] = text.split("\n\n");
    expect(words.length + 25).toBeLessThanOrEqual(280);
    expect(words.endsWith("…")).toBe(true);
    expect(link).toContain("utm_source=x");
    expect(xText({ ...post, link: "" })).toBe("Steel water bottles");
  });
  it("uploads up to four photos, then posts once, and says when the key is missing", async () => {
    const a = fakeNet((url) => (url.endsWith("/2/media/upload") ? { data: { data: { id: "M1" } } } : { data: { data: { id: "T1" } } }));
    const r = await sendPost({ ...post, kind: "carousel", media_urls: Array(6).fill("https://cdn.example/1.jpg") }, ["x"], {}, () => true, keys, a.tools);
    expect(r.x).toMatchObject({ ok: true, id: "T1" });
    expect(a.calls.filter((c) => c.url.endsWith("/2/media/upload"))).toHaveLength(4);
    expect(a.calls.at(-1)?.body).toMatchObject({ media: { media_ids: ["M1", "M1", "M1", "M1"] } });
    expect(a.calls.at(-1)?.headers?.Authorization).toBe("Bearer XT");
    const b = fakeNet();
    const missing = await sendPost({ ...post, kind: "text" }, ["x"], {}, () => true, { ...keys, xToken: "" }, b.tools);
    expect(missing.x?.ok).toBe(false);
    expect(b.calls).toHaveLength(0);
  });
});
