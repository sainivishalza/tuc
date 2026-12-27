import { describe, it, expect } from "vitest";
import { parseBlogDraft } from "@/lib/ai/blogDraft";

describe("blog draft", () => {
  it("builds editor blocks and cleans the address", () => {
    const draft = parseBlogDraft('```json\n{"title":"Sourcing lamps","slug":"Sourcing Lamps!","excerpt":"e","summary":"s","sections":[{"heading":"H","paragraphs":["P"],"list":["a","b"]}]}\n```')!;
    expect(draft.slug).toBe("sourcing-lamps");
    expect(draft.body.map((b) => b.type)).toEqual(["heading", "paragraph", "list"]);
  });

  it("refuses an answer it cannot use", () => {
    expect(parseBlogDraft("sorry")).toBeNull();
    expect(parseBlogDraft('{"title":"x","sections":[]}')).toBeNull();
    expect(parseBlogDraft("{broken}")).toBeNull();
  });
});
