import { describe, expect, it } from "vitest";
import { bestHook, hookFeatures, learnHookWeights, productIdFromPath, rankProducts, riskyClaims, scoreHook, type ProductSignals } from "@/lib/socialSmart";

const NOW = Date.parse("2026-12-28T00:00:00Z");
const product = (id: string, created: string, photos = 1, category = "Kitchen") => ({ id, image_urls: Array(photos).fill("https://a/x.jpg"), created_at: created, category_name: category });
const sig = (s: Partial<ProductSignals>): ProductSignals => ({ views: 0, clicks: 0, questions: 0, postVisits: 0, posts: 0, ...s });

describe("which products to post next", () => {
  it("puts what visitors looked at, asked about and saved first, and skips products without photos or posted lately", () => {
    const products = [product("a", "2026-10-01T00:00:00Z"), product("b", "2026-10-01T00:00:00Z"), product("c", "2026-12-27T00:00:00Z", 0), product("d", "2026-10-01T00:00:00Z"), product("e", "2026-10-01T00:00:00Z")];
    const signals = new Map([["a", sig({ views: 2 })], ["b", sig({ questions: 3 })], ["d", sig({ views: 100 })], ["e", sig({ saves: 2 })]]);
    expect(rankProducts(products, signals, new Set(["d"]), NOW, 5).map((p) => p.id)).toEqual(["b", "e", "a"]);
  });
  it("gives a new product and one never posted a small lift", () => {
    const products = [product("old", "2026-01-01T00:00:00Z"), product("new", "2026-12-26T00:00:00Z")];
    expect(rankProducts(products, new Map([["old", sig({ posts: 1 })]]), new Set(), NOW, 1)[0].id).toBe("new");
  });
  it("reads product ids from page addresses", () => {
    const id = "0b8e2f8a-1111-4c2d-9a7e-1234567890ab";
    expect(productIdFromPath(`/en/products/${id}`)).toBe(id);
    expect(productIdFromPath(`/hi/products/${id}?utm_source=x`)).toBe(id);
    expect(productIdFromPath("/en/products")).toBeNull();
  });
});

describe("opening lines", () => {
  const even = learnHookWeights([]);
  it("scores plain, useful lines above clickbait", () => {
    expect(hookFeatures("Need 500 bottles with your logo?")).toEqual(expect.arrayContaining(["number", "question", "short", "you"]));
    expect(scoreHook("You won't believe this bottle", even)).toBe(0);
    expect(scoreHook("", even)).toBe(0);
    expect(scoreHook("Custom bottles with your logo, ready in 15 days", even)).toBeGreaterThan(scoreHook("Bottle", even));
    expect(bestHook(["Shocking deal", "Your logo on 500 steel bottles?"], even)?.hook).toBe("Your logo on 500 steel bottles?");
  });
  it("learns from its own posts only once there are five, and keeps weights within bounds", () => {
    expect(learnHookWeights([{ hook: "Your logo here?", site_visits: 50 }])).toEqual(even);
    const posts = [
      { hook: "Your logo on 100 cups?", site_visits: 40 },
      { hook: "Your brand on 50 bags?", site_visits: 30 },
      { hook: "Steel bottles", site_visits: 1 },
      { hook: "Lamps for offices", site_visits: 1 },
      { hook: "Desk lamps", site_visits: 2 },
    ];
    const w = learnHookWeights(posts);
    expect(w.question).toBeGreaterThan(1);
    expect(Object.values(w).every((v) => v >= 0.3 && v <= 3)).toBe(true);
  });
});

describe("risky claims", () => {
  const facts = "Steel bottle Keeps water cold 100 15 days";
  it("flags health, guarantees, best-in-the-world, prices, delivery promises, brand names and made-up numbers", () => {
    expect(riskyClaims("Cures back pain", facts)).toContain("a health or medical claim");
    expect(riskyClaims("100% guaranteed quality", facts)).toContain("a guarantee");
    expect(riskyClaims("The best in India", facts)).toContain("a claim to be the best or cheapest");
    expect(riskyClaims("Only $5 each", facts)).toContain("a price, discount or free shipping");
    expect(riskyClaims("Next-day delivery", facts)).toContain("a delivery promise");
    expect(riskyClaims("Works like Apple", facts)).toContain("a brand name the product may not carry");
    expect(riskyClaims("Keeps cold for 48 hours", facts)).toContain("a number that is not in the product's details");
  });
  it("lets a plain post through, and numbers from the facts or in hashtags", () => {
    expect(riskyClaims("Steel bottles from 100 pieces, made in 15 days. #Top10", facts)).toEqual([]);
  });
});
