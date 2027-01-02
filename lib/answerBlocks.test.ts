import { describe, it, expect } from "vitest";
import { answerSchema, headingFrom, mergeAnswers, normalizePath, suggestFromRows, type SearchRow } from "@/lib/answerBlocks";

const locales = ["en", "zh", "ru", "hi", "ar"] as const;
const row = (query: string, path: string, impressions: number, position: number, clicks = 0): SearchRow => ({ keys: [`https://theuniquechoice.com${path}`, query], impressions, position, clicks });
const opts = { host: "theuniquechoice.com", brand: "The Unique Choice", locales };

describe("answer blocks", () => {
  it("reads one page however its address is written", () => {
    expect(normalizePath("https://www.theuniquechoice.com/en/Shipping/?x=1", locales)).toBe("/shipping");
    expect(normalizePath("shipping/", locales)).toBe("/shipping");
    expect(normalizePath("/hi", locales)).toBe("/");
  });

  it("keeps the page's own answers first, drops repeats and empty answers, and keeps five", () => {
    const merged = mergeAnswers([{ question: "Can I buy from China?", answer: "A." }, null], [
      { question: "can i buy from china", answer: "B." },
      { question: "Empty?", answer: " " },
      ...["Q1?", "Q2?", "Q3?", "Q4?", "Q5?"].map((q) => ({ question: q, answer: "x" })),
    ]);
    expect(merged).toHaveLength(5);
    expect(merged[0].answer).toBe("A.");
    expect(merged.map((a) => a.question)).not.toContain("Empty?");
    expect(mergeAnswers([{ question: "Own?", answer: "o" }], [{ question: "Stored?", answer: "s" }], true)[0].question).toBe("Stored?");
  });

  it("marks up exactly the visible text, and nothing when there is none", () => {
    expect(answerSchema([])).toBeNull();
    const schema = answerSchema([{ question: "Q?", answer: "A." }])!;
    expect(schema.mainEntity[0]).toEqual({ "@type": "Question", name: "Q?", acceptedAnswer: { "@type": "Answer", text: "A." } });
  });

  it("turns a search into a heading", () => {
    expect(headingFrom("can i ship to india from china")).toBe("Can I ship to india from china?");
    expect(headingFrom("sourcing agent fees china")).toBe("Sourcing agent fees china");
  });

  it("suggests searches with few clicks near the top, and skips spam, our name, private pages and clicked ones", () => {
    const rows = [
      row("how much does a sourcing agent charge in china", "/en/blog/how-much-does-a-sourcing-agent-cost", 30, 9),
      row("how much does a sourcing agent charge in china", "/hi/blog/how-much-does-a-sourcing-agent-cost", 5, 11),
      row("how much do you get a sourcing agent charge in china", "/en/blog/how-much-does-a-sourcing-agent-cost", 4, 9),
      row("what is the unique choice sourcing", "/en", 50, 6),
      row("how do i log in to the portal today", "/portal", 50, 6),
      row("how long does shipping to india take", "/en/shipping", 100, 8, 10),
      row("how long does sea freight to india take from china", "/en/shipping", 40, 35),
      row("china sourcing", "/en", 500, 9),
      ...["cheap", "odd", "weird", "random", "strange"].map((w) => row(`where to buy ${w} gadgets`, "/en/sourcing", 20, 8)),
    ];
    const s = suggestFromRows(rows, opts);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ path: "/blog/how-much-does-a-sourcing-agent-cost", question: "How much does a sourcing agent charge in china?", impressions: 39 });
  });

  it("keeps at most three new questions per page", () => {
    const rows = ["a", "b", "c", "d"].map((w, i) => row(`how does ${w} work for small shops`, "/en/sourcing", 40 - i, 9));
    expect(suggestFromRows(rows, opts)).toHaveLength(3);
  });
});
