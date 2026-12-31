import { expect, it, vi } from "vitest";

const row = { source: "quote_form", status: "pending", category_id: null, title: "Phone case", description: "x" };
const update = vi.fn();
vi.mock("@/lib/adminAuth", () => ({ requireAdminAction: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/supabase/adminClient", () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row }), single: async () => ({ data: row }) }) }), update }),
  }),
}));

it("never lets a quote enquiry onto the public board or out to suppliers", async () => {
  const { updateSourcingRequest, pushToSuppliers } = await import("@/lib/actions/sourcingRequests");
  await expect(updateSourcingRequest("1", { title: "Phone case", description: "x", status: "approved" } as never)).rejects.toThrow("private");
  await expect(pushToSuppliers("1", ["s1"])).rejects.toThrow("private");
  expect(update).not.toHaveBeenCalled();
});
