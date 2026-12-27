import { describe, it, expect } from "vitest";
import { pageDescription, pageTitle, withLanguages } from "@/lib/seo";

describe("seo", () => {
  it("keeps titles and descriptions to what search shows", () => {
    expect(pageTitle("Short")).toBe("Short — The Unique Choice");
    expect(pageTitle("x".repeat(60))).toBe("x".repeat(60));
    const long = pageDescription("word ".repeat(60));
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long.endsWith("word…")).toBe(true);
    expect(pageDescription("  a \n b ")).toBe("a b");
  });

  it("links only languages that exist", () => {
    const [en, zh, only] = withLanguages([{ url: "https://theuniquechoice.com/en/about" }, { url: "https://theuniquechoice.com/zh/about" }, { url: "https://theuniquechoice.com/en/blog/x" }]) as { alternates?: { languages: Record<string, string> } }[];
    expect(Object.keys(en.alternates!.languages)).toEqual(["en", "zh"]);
    expect(zh.alternates).toBeTruthy();
    expect(only.alternates).toBeUndefined();
  });
});
