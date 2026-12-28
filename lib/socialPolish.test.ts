import { beforeEach, describe, expect, it, vi } from "vitest";

const updates: { values: Record<string, unknown>; id?: unknown }[] = [];
let stuck: { id: string; problem: string }[] = [];

vi.mock("@/lib/supabase/adminClient", () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ limit: async () => ({ data: stuck }) }) }),
      update: (values: Record<string, unknown>) => ({ eq: (_: string, id: unknown) => ({ eq: async () => { updates.push({ values, id }); return { error: null }; } }) }),
    }),
  }),
}));

import { releaseStuckPosts } from "@/lib/social";

const now = Date.parse("2026-12-28T12:00:00Z");

describe("a post cut off while going out", () => {
  beforeEach(() => { updates.length = 0; });

  it("goes back to the owner after half an hour, and not before", async () => {
    stuck = [{ id: "old", problem: "taken 2026-12-28T11:00:00.000Z" }, { id: "fresh", problem: "taken 2026-12-28T11:50:00.000Z" }, { id: "no-mark", problem: "" }];
    await releaseStuckPosts(now);
    expect(updates.map((u) => u.id)).toEqual(["old", "no-mark"]);
    expect(updates[0].values.status).toBe("failed");
  });
});
