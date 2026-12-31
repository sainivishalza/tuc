import { describe, expect, it } from "vitest";
import { splitContact } from "@/lib/quickQuote";
import { retailMessage, retailPage, retailSlugs } from "@/lib/retailPages";

describe("email or WhatsApp box", () => {
  it("takes an address or a phone number and refuses the rest", () => {
    expect(splitContact(" Buyer@Example.com ")).toEqual({ email: "buyer@example.com", whatsapp: "" });
    expect(splitContact("+63 917 123 4567")).toEqual({ email: "", whatsapp: "+63 917 123 4567" });
    for (const bad of ["", "call me", "12345", "a@b"]) expect(splitContact(bad)).toBeNull();
  });
});

describe("retailer pages", () => {
  it("has four, each with an FAQ, a WhatsApp message naming it, and no prices or figures", () => {
    expect(retailSlugs).toHaveLength(4);
    for (const slug of retailSlugs) {
      const page = retailPage(slug)!;
      expect(page.faq.length).toBeGreaterThan(1);
      expect(retailMessage(slug)).toContain(page.name.toLowerCase());
      expect(JSON.stringify(page).replace(/"(id|published_at|created_at|updated_at)":"[^"]*"/g, "").replace(/within 24 hours/g, "")).not.toMatch(/\d|\$/);
    }
    expect(retailPage("electronics-gadgets")).toBeNull();
    expect(retailMessage("")).toBeNull();
  });
});
