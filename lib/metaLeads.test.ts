import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ on: false, token: "t", leads: [] as Record<string, unknown>[], tasks: [] as Record<string, unknown>[] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/flagStore", () => ({ getFlags: async () => ({ metaLeadAds: state.on }) }));
vi.mock("@/lib/inbox/store", () => ({ inboxSettings: async () => ({ meta_page_token: state.token }) }));
vi.mock("@/lib/supabase/adminClient", () => ({
  getSupabaseAdminClient: () => ({
    from: (table: string) => ({
      upsert: (row: Record<string, unknown>) => ({
        select: async () => {
          if (state.leads.some((l) => l.leadgen_id === row.leadgen_id)) return { data: [] };
          state.leads.push(row);
          return { data: [{ id: "1" }] };
        },
      }),
      insert: async (row: Record<string, unknown>) => {
        if (table === "tasks") state.tasks.push(row);
        return { error: null };
      },
    }),
  }),
}));

import { saveMetaLeads } from "./metaLeads";

const call = { object: "page", entry: [{ changes: [{ field: "leadgen", value: { leadgen_id: "1234567", form_id: "9" } }] }] };

describe("Meta lead ads", () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ field_data: [{ name: "full_name", values: ["Asha"] }, { name: "email", values: ["a@b.co"] }] })));

  beforeEach(() => {
    state.on = true;
    state.leads = [];
    state.tasks = [];
    fetcher.mockClear();
    vi.stubGlobal("fetch", fetcher);
  });

  it("does nothing while switched off or without a token", async () => {
    state.on = false;
    expect(await saveMetaLeads(call)).toBe(0);
    state.on = true;
    state.token = "";
    expect(await saveMetaLeads(call)).toBe(0);
    state.token = "t";
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("saves a lead once and makes one task", async () => {
    expect(await saveMetaLeads(call)).toBe(1);
    expect(await saveMetaLeads(call)).toBe(0);
    expect(state.leads).toHaveLength(1);
    expect(state.tasks).toMatchObject([{ title: "New ad lead: Asha", person: "a@b.co" }]);
  });
});
