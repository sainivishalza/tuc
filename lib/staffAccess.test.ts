import { describe, it, expect } from "vitest";
import { createSessionToken, createStaffToken, verifySessionToken, verifyStaffToken } from "@/lib/adminAuth";
import { staffMayOpen } from "@/lib/staffAccess";
import { hashPassword, passwordMatches } from "@/lib/password";

describe("staff sign-in", () => {
  it("never counts as the owner, and the owner's is not a staff one", () => {
    const staff = createStaffToken("abc-123", "secret");
    expect(verifySessionToken(staff, "secret")).toBe(false);
    expect(verifyStaffToken(staff, "secret")).toBe("abc-123");
    expect(verifyStaffToken(createSessionToken("secret"), "secret")).toBeNull();
    expect(verifyStaffToken(staff.replace("abc", "abd"), "secret")).toBeNull();
    expect(verifyStaffToken(staff, "other")).toBeNull();
  });

  it("opens only the staff pages", () => {
    expect(staffMayOpen("/admin/deals")).toBe(true);
    expect(staffMayOpen("/admin/inbox/x")).toBe(true);
    for (const path of ["/admin", "/admin/staff", "/admin/dealsX", "/admin/ai"]) expect(staffMayOpen(path), path).toBe(false);
  });

  it("checks passwords against the stored hash", () => {
    const hash = hashPassword("correct horse");
    expect(passwordMatches("correct horse", hash)).toBe(true);
    expect(passwordMatches("wrong", hash)).toBe(false);
    expect(passwordMatches("x", "")).toBe(false);
  });
});
