import { describe, it, expect } from "vitest";
import { base32, codeAt, codeMatches, newSecret } from "@/lib/totp";

// The secret and codes published in RFC 6238, so phone apps will agree with us.
const secret = base32(Buffer.from("12345678901234567890"));

describe("2-step codes", () => {
  it("matches the published examples", () => {
    expect(codeAt(secret, 59_000, 8)).toBe("94287082");
    expect(codeAt(secret, 1_111_111_109_000, 8)).toBe("07081804");
  });

  it("allows one step of clock drift and no more", () => {
    const now = 1_111_111_109_000;
    expect(codeMatches(secret, codeAt(secret, now - 30_000), now)).toBe(true);
    expect(codeMatches(secret, codeAt(secret, now - 90_000), now)).toBe(false);
    expect(codeMatches(secret, "", now)).toBe(false);
    expect(newSecret()).toHaveLength(32);
  });
});
