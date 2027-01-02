import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/test/fakeDb";

vi.mock("@/lib/supabase/adminClient", async () => { const fake = await import("@/test/fakeDb"); return { getSupabaseAdminClient: () => fake.fakeClient }; });

import { liveAnswers, saveSuggestions } from "@/lib/answerBlockStore";

const row = (query: string, path: string, impressions: number, position: number) => ({ keys: [`https://theuniquechoice.com${path}`, query], impressions, position, clicks: 0 });

describe("answer block store", () => {
  beforeEach(() => { db.tables = {}; });

  it("shows only the switched-on answers for that page and language", async () => {
    db.tables.answer_blocks = [
      { path: "/shipping", locale: "en", question: "On?", answer: "Yes.", is_live: true, sort: 0, created_at: "1" },
      { path: "/shipping", locale: "en", question: "Off?", answer: "No.", is_live: false, sort: 0, created_at: "2" },
      { path: "/shipping", locale: "hi", question: "हिंदी?", answer: "हाँ।", is_live: true, sort: 0, created_at: "3" },
    ];
    expect(await liveAnswers("/en/shipping/", "en")).toEqual([{ question: "On?", answer: "Yes." }]);
  });

  it("adds a suggestion switched off once, then only refreshes its numbers", async () => {
    const rows = [row("how long does shipping from china to india take", "/en/shipping", 30, 9)];
    expect(await saveSuggestions(rows)).toBe(1);
    const [made] = db.tables.answer_blocks;
    expect(made).toMatchObject({ path: "/shipping", locale: "en", is_live: false, source: "search", answer: "", impressions: 30 });

    made.answer = "Written by the owner.";
    expect(await saveSuggestions([row("how long does shipping from china to india take", "/en/shipping", 50, 8)])).toBe(0);
    expect(db.tables.answer_blocks).toHaveLength(1);
    expect(db.tables.answer_blocks[0]).toMatchObject({ impressions: 50, answer: "Written by the owner.", is_live: false });
  });
});
