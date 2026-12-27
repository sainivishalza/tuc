import { describe, it, expect } from "vitest";
import { inquiryDraft } from "@/lib/finder/inquiry";

describe("company inquiry", () => {
  it("keeps line breaks out of the subject", () => {
    expect(inquiryDraft("supplier", "A\nB", "lamps\r\nBcc: x@y.z").subject).toBe("Enquiry about lamps Bcc: x@y.z");
    expect(inquiryDraft("client", "Acme", "").body).toContain("your products");
  });
});
