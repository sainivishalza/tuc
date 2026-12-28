import { describe, expect, it } from "vitest";
import {
  DEFAULT_FESTIVALS, abWinners, adCandidate, auditByKind, bestHour, bundlePairs, collectionFor, comparePair, festivalsDue, finishCaption, hashtagsFor, looksLikeKeyProblem,
  nextIdea, parseFestivals, postsOnDay, productsThatSell, repeatedQuestions, weakPlatforms, weekOf, weeklyReport, IDEA_KINDS, type PostResult,
} from "@/lib/socialIdeas";

const product = (id: string, cat: string | null, photos = 1) => ({ id, title: `P ${id}`, description: "", image_urls: Array(photos).fill(`https://a/${id}.jpg`), category_name: cat, category_id: cat, moq: null, lead_time: null, created_at: "2026-12-01T00:00:00Z" });
const result = (over: Partial<PostResult>): PostResult => ({ id: "x", title: "t", kind: "photo", idea: "", hook: "", variant: "", ab_group: null, product_id: null, post_at: "2026-12-20T13:00:00Z", platforms: ["facebook"], site_visits: 0, actions: 0, engagement: {}, ...over });

describe("festivals", () => {
  it("reads the calendar, skips bad lines, and finds dates up to a week ahead that have no post yet", () => {
    const list = parseFestivals("2027-10-29 Diwali\nnot a date\n2027-03-22 Holi\n2027-13-40 Bad");
    expect(list.map((f) => f.name)).toEqual(["Holi", "Diwali"]);
    expect(festivalsDue(list, "2027-03-16", new Set()).map((f) => f.name)).toEqual(["Holi"]);
    expect(festivalsDue(list, "2027-03-14", new Set())).toEqual([]);
    expect(festivalsDue(list, "2027-03-16", new Set(["festival:2027-03-22"]))).toEqual([]);
    expect(parseFestivals(DEFAULT_FESTIVALS).length).toBeGreaterThan(10);
  });
  it("knows the week a day falls in", () => {
    expect(weekOf("2026-12-28")).toBe("2026-12-28");
    expect(weekOf("2027-01-03")).toBe("2026-12-28");
  });
});

describe("choosing the next kind of post", () => {
  it("takes a kind that is on and has material, used least lately", () => {
    const on = Object.fromEntries(IDEA_KINDS.map((k) => [k, false])) as Record<(typeof IDEA_KINDS)[number], boolean>;
    on.review = on.compare = on.faq = true;
    expect(nextIdea(on, new Set(["review", "compare", "festival"]), { review: "2026-12-20", compare: "2026-12-01" })).toBe("compare");
    expect(nextIdea(on, new Set(["festival"]), {})).toBeNull();
  });
  it("pairs two products of one category, and finds a category with three", () => {
    const products = [product("a", "Kitchen"), product("b", "Lights"), product("c", "Kitchen"), product("d", "Kitchen", 0), product("e", "Kitchen")];
    expect(comparePair(products, new Set())!.map((p) => p.id)).toEqual(["a", "c"]);
    expect(comparePair(products, new Set(["a", "c", "e"]))).toBeNull();
    expect(collectionFor(products, new Set())?.category).toBe("Kitchen");
    expect(collectionFor(products, new Set(["Kitchen"]))).toBeNull();
  });
  it("finds products asked about together at least twice", () => {
    expect(bundlePairs([["Cup", "Lid"], ["lid", "cup ", "Box"], ["Cup"], ["Box", "Bag"]])).toEqual([{ a: "cup", b: "lid", times: 2 }]);
  });
  it("groups questions asked again and again", () => {
    const q = repeatedQuestions(["What is the MOQ for bottles?", "what is the moq for bottles", "MOQ for bottles?", "Nice!", "Do you ship to Kenya?"]);
    expect(q[0].times).toBe(3);
    expect(q.every((x) => x.times >= 2)).toBe(true);
  });
});

describe("captions", () => {
  it("uses a category's own hashtags, turned over so recent ones are not repeated", () => {
    const sets = { kitchen: "#kitchen #home #steel #bottle" };
    expect(hashtagsFor("Kitchen", sets, "#TUC", [], 2)).toEqual(["#kitchen", "#home"]);
    expect(hashtagsFor("Kitchen", sets, "#TUC", ["#kitchen", "#home"], 2)).toEqual(["#steel", "#bottle"]);
    expect(hashtagsFor("Lights", sets, "#TUC #Sourcing", [])).toEqual(["#TUC", "#Sourcing"]);
  });
  it("adds the owner's line and the WhatsApp link only where links work, within each place's hashtag limit", () => {
    const extras = { tags: ["#a", "#b", "#c", "#d"], footer: "Samples available.", whatsapp: "WhatsApp: https://wa.me/1" };
    const ig = finishCaption("Hello #x", "instagram", extras);
    expect(ig).toContain("Samples available.");
    expect(ig).not.toContain("wa.me");
    expect(ig).toContain("#a #b #c #d");
    const fb = finishCaption("Hello #x", "facebook", extras);
    expect(fb).toContain("wa.me");
    expect(fb.match(/#\w+/g)).toHaveLength(3);
    const x = finishCaption("Hi", "x", extras);
    expect(x).not.toContain("Samples");
    expect(x.match(/#\w+/g)).toHaveLength(2);
    expect(finishCaption("Pin", "pinterest", extras)).not.toContain("#a");
  });
});

describe("results", () => {
  const at = (h: number, day = 20) => new Date(Date.UTC(2026, 11, day, h - 6, 30)).toISOString();
  it("finds the best hour once a place has six posts", () => {
    const posts = [19, 19, 19, 10, 10, 10].map((h, i) => result({ id: String(i), post_at: at(h, 10 + i), engagement: { facebook: h === 19 ? 30 : 2 } }));
    expect(bestHour(posts, "facebook")).toBe(19);
    expect(bestHour(posts.slice(0, 5), "facebook")).toBeNull();
  });
  it("names places that brought nothing, and sums kinds and products", () => {
    const dead = Array.from({ length: 5 }, (_, i) => result({ id: `d${i}`, platforms: ["linkedin"] }));
    const live = [result({ id: "l", platforms: ["facebook"], site_visits: 4, actions: 1, product_id: "p1", kind: "video", engagement: { facebook: 6 } })];
    expect(weakPlatforms([...dead, ...live], ["linkedin", "facebook"])).toEqual(["linkedin"]);
    expect(auditByKind([...dead, ...live])[0]).toMatchObject({ kind: "video", posts: 1, visits: 4 });
    expect(productsThatSell(live)).toEqual([{ product_id: "p1", title: "t", visits: 4, actions: 1 }]);
  });
  it("suggests an ad only for a post that did clearly better", () => {
    const now = Date.parse("2026-12-28T00:00:00Z");
    const posts = [result({ id: "a", site_visits: 30 }), result({ id: "b", site_visits: 1 }), result({ id: "c", site_visits: 1 })];
    expect(adCandidate(posts, now)?.id).toBe("a");
    expect(adCandidate(posts.map((p) => ({ ...p, site_visits: 2 })), now)).toBeNull();
  });
  it("picks A/B winners after three days", () => {
    const now = Date.parse("2026-12-28T00:00:00Z");
    const pair = [result({ id: "a", ab_group: "g", site_visits: 5 }), result({ id: "b", ab_group: "g", site_visits: 1 })];
    expect(abWinners(pair, now)[0].winner.id).toBe("a");
    expect(abWinners(pair.map((p) => ({ ...p, post_at: "2026-12-27T00:00:00Z" })), now)).toEqual([]);
  });
  it("writes a short Sunday report", () => {
    const text = weeklyReport({ posts: 4, likes: 20, views: 900, visits: 12, actions: 3, enquiries: 2, best: "Steel bottles", followers: 140 }, "Steel bottles", ["LinkedIn"]);
    expect(text).toContain("Posts: 4");
    expect(text).toContain("LinkedIn");
    expect(text.length).toBeLessThanOrEqual(900);
  });
});

describe("posting limits and keys", () => {
  it("counts posts that went out on one India day per place", () => {
    const rows = [
      { post_at: "2026-12-28T13:00:00Z", results: { facebook: { ok: true, at: "2026-12-28T13:00:00Z" }, instagram: { ok: false } } },
      { post_at: "2026-12-27T20:00:00Z", results: { facebook: { ok: true, at: "2026-12-27T20:00:00Z" } } },
    ];
    expect(postsOnDay(rows, "2026-12-28")).toEqual({ facebook: 2 });
  });
  it("tells a key problem from other problems", () => {
    expect(looksLikeKeyProblem("Facebook: Error validating access token: Session has expired")).toBe(true);
    expect(looksLikeKeyProblem("invalid_grant")).toBe(true);
    expect(looksLikeKeyProblem("The video is bigger than 200 MB")).toBe(false);
  });
});
