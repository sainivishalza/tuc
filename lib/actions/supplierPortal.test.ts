import { describe, it, expect, vi, beforeEach } from "vitest";

const session = vi.hoisted(() => ({ email: null as string | null }));
const from = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supplierAuth", () => ({
  createLoginLinkToken: vi.fn(),
  getSupplierEmailIfValid: async () => session.email,
  requireSupplierEmailAction: async () => {
    if (!session.email) throw new Error("Not authenticated");
    return session.email;
  },
}));
vi.mock("@/lib/supabase/adminClient", () => ({ getSupabaseAdminClient: () => ({ from }) }));

import { getSupplierBySelf, updateOwnSupplierProfile } from "@/lib/actions/supplierPortal";

const input = { company_name: "A", contact_name: "B", phone: "", product_categories: "", business_address: "", country: "", bio: "", notes: "", category_ids: [] };

describe("supplier profile", () => {
  beforeEach(() => {
    from.mockReset();
    session.email = null;
  });

  it("does not touch the database without a sign-in", async () => {
    await expect(updateOwnSupplierProfile(input)).rejects.toThrow("Not authenticated");
    expect(await getSupplierBySelf("someone@example.com")).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it("does not show one supplier another's record", async () => {
    session.email = "me@example.com";
    expect(await getSupplierBySelf("other@example.com")).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
});
