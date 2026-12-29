import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = new Map<string, Record<string, unknown>>();
vi.mock("@/lib/supabase/adminClient", () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({
      select: (_: string, opts?: { head?: boolean }) =>
        opts?.head ? Promise.resolve({ count: rows.size }) : { eq: (_c: string, kind: string) => ({ maybeSingle: async () => ({ data: rows.get(kind) ?? null, error: null }) }) },
      insert: async (row: Record<string, unknown>) => void rows.set(String(row.kind), { times: 1, ...row }),
      update: (patch: Record<string, unknown>) => ({ eq: async (_c: string, kind: string) => void Object.assign(rows.get(kind)!, patch) }),
      delete: () => ({ lt: async () => undefined }),
    }),
  }),
}));

describe("recording security reports", () => {
  beforeEach(() => rows.clear());

  it("writes a kind at most once an hour and caps how many kinds it keeps", async () => {
    vi.resetModules();
    const { recordCspReport } = await import("@/lib/cspReports");
    const start = Date.parse("2026-12-29T00:00:00Z");
    await recordCspReport("script-src-elem", "inline", "/en", start);
    await recordCspReport("script-src-elem", "inline", "/en", start + 60_000);
    expect(rows.get("script-src-elem inline")!.times).toBe(1);
    await recordCspReport("script-src-elem", "inline", "/hi", start + 3_700_000);
    expect(rows.get("script-src-elem inline")).toMatchObject({ times: 2, page: "/hi" });
    for (let i = 0; i < 250; i++) await recordCspReport("img-src", `https://x${i}.example`, "/en", start);
    expect(rows.size).toBe(200);
  });
});
