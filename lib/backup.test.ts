import { describe, it, expect } from "vitest";
import { withoutSecrets } from "@/lib/backup";

describe("backup", () => {
  it("leaves out passwords, keys and tokens", () => {
    const row = { id: 1, email: "a@b.c", password_hash: "x", ai_api_key: "x", search_api_key: "x", admin_totp_secret: "x", page_token: "x", api_key: "x" };
    expect(withoutSecrets(row)).toEqual({ id: 1, email: "a@b.c" });
  });
});
