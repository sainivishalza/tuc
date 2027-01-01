import { describe, it, expect, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FAQ from "@/components/FAQ";
import { getDictionary, locales } from "@/lib/i18n";
import { EN_TITLES, retailTitle } from "@/lib/seoTitles";
import { retailSlugs } from "@/lib/retailPages";
import { getEntityJsonLd, getWebsiteJsonLd, OFFICES } from "@/lib/organizationSchema";
import { withDates } from "@/lib/sitemapDates";
import { classifySource } from "@/lib/trafficSource";
import { heardColumn, HEARD_FROM } from "@/lib/heardFrom";
import { wasUpdated } from "@/lib/seoDates";
import { youtubeId } from "@/lib/youtube";
import { daysTo } from "@/lib/shipmentStats";
import { relatedPages } from "@/lib/related";
import { weakPages } from "@/lib/gsc";
import { llmsText } from "@/lib/llms";
import { filledDetails } from "@/lib/sourcingDetails.shared";
import { announceChanges, changedUrls, type Seen } from "@/lib/indexnowDeploy";
import nextConfig from "@/next.config.mjs";
import { jsonLdHtml } from "@/lib/jsonLd";
import AnimatedStats, { shouldCount } from "@/components/AnimatedStats";
import Hero from "@/components/Hero";
import Footer from "@/components/Footer";
import BuyerQuestions, { BUYER_QUESTIONS } from "@/components/BuyerQuestions";
import { reviewLinksLine, validReviewLink } from "@/lib/reviewLinks";

vi.mock("@/lib/actions/theme", () => ({ getSiteTheme: async () => ({}) }));
vi.mock("@/lib/emptySections", () => ({ emptySections: async () => ({}) }));

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));

describe("pages", () => {
  it("send every FAQ answer in the server's HTML, with only the first one open", async () => {
    const dict = await getDictionary("en");
    const html = renderToStaticMarkup(createElement(FAQ, { dict }));
    for (const item of dict.faq.items) expect(html).toContain(renderToStaticMarkup(createElement("p", null, item.a)).slice(3, -4));
    expect(html.match(/<details/g)).toHaveLength(dict.faq.items.length);
    expect(html.match(/<details[^>]* open=""/g)).toHaveLength(1);
  });

  it("have one H1 each", () => {
    for (const page of ["about", "contact", "sourcing", "sourcing/[slug]", "shipping", "shipping/[slug]", "blog/[slug]"]) expect(readFileSync(`app/[locale]/${page}/page.tsx`, "utf8").match(/<h1[\s>]/g), page).toHaveLength(1);
    expect(readFileSync("components/Hero.tsx", "utf8").match(/<(motion\.)?h1[\s>]/g)).toHaveLength(1);
  });

  it("have titles of their own", () => {
    const titles = [...Object.values(EN_TITLES), ...retailSlugs.map((s) => retailTitle(s)!)];
    expect(new Set(titles).size).toBe(titles.length);
    for (const title of titles) expect(title).toMatch(/ — The Unique Choice$/);
  });

  it("claim no review rating for this business", () => {
    // The supplier pages keep their rating: those are that supplier's own saved reviews.
    for (const file of [...sources("app").filter((f) => !f.includes("suppliers/[id]")), ...sources("components"), "lib/organizationSchema.ts"]) expect(readFileSync(file, "utf8"), file).not.toMatch(/"@type": "(Review|AggregateRating)"/);
  });
});

describe("structured data", () => {
  it("is one organization and one business for each office, with the Contact page's addresses", async () => {
    const graph = JSON.parse(jsonLdHtml(getEntityJsonLd("x", { areaServed: ["Canada"], sameAs: ["https://www.linkedin.com/company/x"] })))["@graph"];
    expect(graph.filter((n: { "@type": string }) => n["@type"] === "Organization")).toHaveLength(1);
    expect(graph.filter((n: { "@type": string }) => n["@type"] === "LocalBusiness")).toHaveLength(4);
    expect(graph[0].areaServed).toEqual(["Canada"]);
    expect(graph[0].sameAs).toContain("https://www.linkedin.com/company/x");
    expect(graph[0].logo).toMatch(/^https:/);
    const shown = (await getDictionary("en")).security.licenses.items.map((i: { address: string }) => i.address).join(" | ");
    for (const office of OFFICES) expect(shown).toContain(office.address.streetAddress);
  });
  it("names the site's other spellings", () => {
    expect(getWebsiteJsonLd().alternateName).toEqual(["Unique Choice", "TheUniqueChoice", "theuniquechoice.com"]);
  });
});

describe("search and answer engines", () => {
  it("dates only the addresses with a known change", () => {
    const out = withDates([{ url: "https://a.test/en/blog/x" }, { url: "https://a.test/en/about" }], new Map([["/en/blog/x", "2027-01-02T00:00:00Z"]]), "https://a.test");
    expect(out).toEqual([{ url: "https://a.test/en/blog/x", lastModified: "2027-01-02T00:00:00Z" }, { url: "https://a.test/en/about" }]);
  });
  it("counts AI assistants apart from search", () => {
    for (const url of ["https://chatgpt.com/", "https://www.perplexity.ai/x", "https://gemini.google.com/", "https://claude.ai/", "https://copilot.microsoft.com/"]) expect(classifySource(url, null), url).toBe("AI assistant");
    expect(classifySource(null, "chatgpt.com")).toBe("AI assistant");
    expect(classifySource("https://www.google.com/", null)).toBe("Organic Search");
    expect(classifySource(null, "newsletter")).toBe("Campaign: newsletter");
  });
  it("lists only headings that have links", () => {
    const text = llmsText([["Guides", [{ title: "A", path: "/en/blog/a", note: "two\nlines" }]], ["Empty", []]]);
    expect(text).toContain("- [A](https://theuniquechoice.com/en/blog/a): two lines");
    expect(text).not.toContain("## Empty");
  });
  it("lists pages seen often and rarely opened", () => {
    const row = (page: string, clicks: number, impressions: number) => ({ keys: [page, "q"], clicks, impressions, position: 8 });
    expect(weakPages([row("/a", 0, 100), row("/b", 10, 100), row("/c", 0, 10)]).map((p) => p.page)).toEqual(["/a"]);
  });
});

describe("page facts", () => {
  it("saves only a listed answer about how someone heard of us", () => {
    for (const [saved] of HEARD_FROM) expect(heardColumn(saved)).toEqual({ heard_from: saved });
    expect(heardColumn("<script>")).toEqual({});
    expect(heardColumn(null)).toEqual({});
  });
  it("has the answer labels in every language", async () => {
    for (const locale of locales) for (const [, key] of HEARD_FROM) expect((await getDictionary(locale)).seo[key]).toBeTruthy();
  });
  it("shows an update date only after a day", () => {
    expect(wasUpdated("2027-01-01", "2027-01-01T20:00:00Z")).toBe(false);
    expect(wasUpdated("2027-01-01", "2027-01-03T00:00:00Z")).toBe(true);
    expect(wasUpdated(null, "2027-01-03")).toBe(false);
  });
  it("shows nothing when no fact is filled in", () => {
    expect(filledDetails(null)).toEqual([]);
    expect(filledDetails({ moq: " ", lead_time: "", price_range: "", included: "", not_included: "", suits: "", not_suits: "" } as never)).toEqual([]);
  });
  it("takes only YouTube addresses", () => {
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://evil.test/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("")).toBeNull();
  });
  it("gives shipment days only from five deliveries", () => {
    const trip = (d: number) => ({ destination_country: "Johannesburg - South Africa", milestone_shipped_at: "2026-01-01", milestone_delivered_at: `2026-01-${String(1 + d).padStart(2, "0")}` });
    expect(daysTo("South Africa", [10, 12, 14, 16].map(trip))).toBeNull();
    expect(daysTo("South Africa", [10, 12, 14, 16, 30].map(trip))).toEqual({ median: 14, min: 10, max: 30, count: 5 });
    expect(daysTo("Canada", [10, 12, 14, 16, 30].map(trip))).toBeNull();
  });
  it("links two or three matching pages", () => {
    const page = (href: string, title: string) => ({ href, title, words: "" });
    const fallback = [page("/s", "Sourcing list"), page("/sh", "Shipping list")];
    expect(relatedPages("Chargers and cables for phone shops", [page("/p", "Phone accessories"), page("/t", "Textiles")], fallback).map((p) => p.href)).toEqual(["/p", "/s"]);
    expect(relatedPages("nothing alike", [], fallback)).toHaveLength(2);
  });
});

describe("IndexNow after a deploy", () => {
  const list = [{ url: "a", lastModified: "2027-01-02T00:00:00Z" }, { url: "b" }, { url: "c" }];
  const run = async (previous: Seen | null, accepted = true) => {
    const sent: string[][] = [];
    const saved: Seen[] = [];
    const result = await announceChanges({ load: async () => previous, list: async () => list, send: async (u) => (sent.push(u), accepted), save: async (s) => void saved.push(s) });
    return { result, sent, saved };
  };

  it("picks only new and changed addresses", () => {
    expect(changedUrls({ a: "2027-01-01T00:00:00.000Z", b: "" }, list).send).toEqual(["a", "c"]);
    expect(changedUrls({ a: "2027-01-02T00:00:00.000Z", b: "2027-01-01T00:00:00.000Z", c: "" }, list).send).toEqual([]);
  });
  it("remembers addresses that are missing today", () => {
    expect(changedUrls({ gone: "" }, list).seen).toHaveProperty("gone");
  });
  it("only saves the list the first time", async () => {
    const first = await run({});
    expect(first.sent).toEqual([]);
    expect(Object.keys(first.saved[0])).toEqual(["a", "b", "c"]);
  });
  it("does nothing when the saved list cannot be read", async () => {
    const none = await run(null);
    expect([none.sent, none.saved]).toEqual([[], []]);
  });
  it("keeps the old list when the send is refused", async () => {
    const refused = await run({ b: "" }, false);
    expect(refused.sent).toEqual([["a", "c"]]);
    expect(refused.saved).toEqual([]);
  });
});

describe("one address", () => {
  it("moves www to the bare name for good, keeping the path", async () => {
    const [first] = await nextConfig.redirects!();
    expect(first).toEqual({ source: "/:path*", has: [{ type: "host", value: "www.theuniquechoice.com" }], destination: "https://theuniquechoice.com/:path*", permanent: true });
  });
});

describe("counters", () => {
  // The server's HTML is also what the browser draws first, before any effect runs.
  it("carry the real numbers in the server's HTML", async () => {
    const dict = await getDictionary("en");
    const stats = renderToStaticMarkup(createElement(AnimatedStats, { dict }));
    for (const n of ["500+", "15+", "2,000+"]) expect(stats).toContain(`<span dir="ltr">${n}</span>`);
    const hero = renderToStaticMarkup(createElement(Hero, { dict, locale: "en" }));
    for (const n of ["10", "3"]) expect(hero).toContain(`<span dir="ltr">${n}</span>`);
  });

  it("count only once scrolled into view, and never with reduced motion", () => {
    expect(shouldCount(false, false, false)).toBe(false); // below the fold: the real number stays
    expect(shouldCount(true, false, false)).toBe(true);
    expect(shouldCount(true, true, false)).toBe(false); // on screen at load
    expect(shouldCount(true, false, true)).toBe(false);
    expect(readFileSync("components/AnimatedStats.tsx", "utf8")).not.toContain("setCount(0)");
  });
});

describe("footer", () => {
  it("shows all four office addresses and phones in every language", async () => {
    for (const locale of locales) {
      const dict = await getDictionary(locale);
      const html = renderToStaticMarkup(await Footer({ dict, locale }));
      for (const [i, office] of OFFICES.entries()) {
        // Chinese readers get the Guangzhou address as it is registered; everyone else the English one.
        const inChinese = locale === "zh" && office.code === "CN";
        expect(dict.security.licenses.items[i].address).toContain(inChinese ? "广州市越秀区东风东路713号，农林下路83号2001、2003、2005、2007、2009、2011、2015、2016房自编B26房" : office.address.streetAddress);
        expect(html).toContain(renderToStaticMarkup(createElement("p", null, dict.security.licenses.items[i].address)).slice(3, -4));
        expect(html).toContain(office.telephone);
      }
    }
  });
});

describe("office addresses", () => {
  it("are one set: structured data, footer and contact page", () => {
    const graph = getEntityJsonLd("x")["@graph"] as { legalName?: string; address?: { streetAddress: string } }[];
    expect(graph.slice(1).map((o) => o.address?.streetAddress)).toEqual(OFFICES.map((o) => o.address.streetAddress));
    expect(graph.slice(1).map((o) => o.legalName)).toEqual([undefined, "THE UNIQUE CHOICE GLOBAL LIMITED", "广州优妮乔斯进出口有限公司", undefined]);
    expect(OFFICES[2].address.streetAddress).toContain("Room B26 (Rooms 2001, 2003, 2005, 2007, 2009, 2011, 2015 & 2016), No. 713");
    // The contact page takes both from these two, and writes no address of its own.
    const page = readFileSync("app/[locale]/contact/page.tsx", "utf8");
    expect(page).toContain("getEntityJsonLd(");
    expect(page).toContain("<Footer ");
    expect(page).not.toMatch(/Dongfeng|Sincere Podium|Rama House|Jat Ground/);
  });
});

describe("buyer questions", () => {
  it("are linked from the English sourcing and shipping pages", () => {
    const html = renderToStaticMarkup(createElement(BuyerQuestions, { locale: "en" }));
    expect(BUYER_QUESTIONS).toHaveLength(8);
    for (const [, path] of BUYER_QUESTIONS) expect(html).toContain(`href="/en${path}"`);
    expect(renderToStaticMarkup(createElement(BuyerQuestions, { locale: "ar" }))).toBe("");
    for (const page of ["sourcing", "sourcing/[slug]", "shipping", "shipping/[slug]"]) expect(readFileSync(`app/[locale]/${page}/page.tsx`, "utf8")).toContain("<BuyerQuestions ");
  });

  it("answer whether the company is registered, in every language and without numbers", async () => {
    for (const locale of locales) {
      const { about } = await getDictionary(locale);
      expect(about.registeredQ).toBeTruthy();
      expect(about.registeredA).not.toMatch(/\d{4,}/);
    }
    expect(readFileSync("app/[locale]/about/page.tsx", "utf8")).toContain("dict.about.registeredA");
  });
});

describe("review links", () => {
  it("add nothing until a link is set, and take only https", () => {
    expect(reviewLinksLine("", "")).toBe("");
    expect(reviewLinksLine("https://g.page/r/x/review", "")).toBe("If you have a minute, you can also review us here:\nGoogle: https://g.page/r/x/review");
    expect(reviewLinksLine("", "https://www.trustpilot.com/review/x")).toContain("Trustpilot: ");
    expect([validReviewLink(""), validReviewLink("https://g.page/x"), validReviewLink("http://g.page/x"), validReviewLink("javascript:alert(1)")]).toEqual([true, true, false, false]);
  });
});
