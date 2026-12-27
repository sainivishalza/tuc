import { describe, it, expect } from "vitest";
import { cleanTerm } from "@/lib/searchTerms";

describe("search terms", () => {
  it("keeps products and drops contact details", () => {
    expect(cleanTerm("  LED   Lamps ")).toBe("led lamps");
    for (const bad of ["ab", "me@example.com", "+91 98765 43210", "x".repeat(61), 5]) expect(cleanTerm(bad), String(bad)).toBeNull();
  });
});
