import { describe, it, expect } from "vitest";
import { cleanError } from "@/lib/errorLog";

describe("error log", () => {
  it("removes addresses, keys and query strings", () => {
    const clean = cleanError("failed for a.b@example.com with sk-abcdefghijklmnop at /x?token=1");
    expect(clean).toBe("failed for [email] with [key] at /x?…");
  });
});
