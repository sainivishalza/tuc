import { describe, it, expect, beforeAll } from "vitest";
import { createClientToken, verifyClientToken, whatsappDigits, isReferralCode } from "@/lib/clientLinks";

beforeAll(() => {
  process.env.PORTAL_SESSION_SECRET = "test-secret";
});

describe("client links", () => {
  it("opens only what it was made for, unaltered and in time", () => {
    const token = createClientToken("quote", "abc", 0)!;
    expect(verifyClientToken("quote", token, 1000)).toBe("abc");
    expect(verifyClientToken("review", token, 1000)).toBeNull();
    expect(verifyClientToken("quote", token.replace(".abc.", ".abd."), 1000)).toBeNull();
    expect(verifyClientToken("quote", token, 91 * 86_400_000)).toBeNull();
    expect(verifyClientToken("quote", "nonsense", 0)).toBeNull();
  });

  it("reads phone numbers and referral codes strictly", () => {
    expect(whatsappDigits("+91 98967-39100")).toBe("919896739100");
    expect(whatsappDigits("0091 98967 39100")).toBe("919896739100");
    for (const bad of [null, "12345", "09896739100"]) expect(whatsappDigits(bad)).toBeNull();
    expect(isReferralCode("0a1b2c3d")).toBe(true);
    expect(isReferralCode("../x")).toBe(false);
  });
});
