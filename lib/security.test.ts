import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/adminClient", () => ({ getSupabaseAdminClient: () => ({}) }));

import { readEvent } from "@/lib/analyticsEvent";
import { toCsv } from "@/lib/csv";
import { activePdf, sharedFileType } from "@/lib/fileTypes";
import { knownLink, plainName, readContact } from "@/lib/formFields";
import { reviewAfterEdit } from "@/lib/productReview";
import { contentSecurityPolicy } from "@/lib/csp.mjs";
import { lockedPage } from "@/lib/lockedFile";
import { privateAddress, publicAddress } from "@/lib/publicAddress";
import { readJson, readText } from "@/lib/readLimited";
import { isSealed, seal, unseal } from "@/lib/secretBox";

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const full = path.join(dir, name);
  return statSync(full).isDirectory() ? files(full) : /\.tsx?$/.test(name) && !name.includes(".test.") ? [full] : [];
});

describe("email look-ups", () => {
  it("never use pattern matching, where _ stands for any letter", () => {
    const bad = ["lib", "app"].flatMap(files).filter((f) => /ilike\(\s*["'`](customer_|reviewer_|recipient_)?email/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});

describe("saved keys", () => {
  it("are locked and open again, and old plain values still read", () => {
    process.env.ADMIN_SESSION_SECRET = "test-secret";
    const locked = seal("sk-example");
    expect(isSealed(locked)).toBe(true);
    expect(locked).not.toContain("sk-example");
    expect(unseal(locked)).toBe("sk-example");
    expect(unseal("plain")).toBe("plain");
  });
});

describe("addresses the server may call", () => {
  it("refuses its own machine and private networks", async () => {
    for (const ip of ["127.0.0.1", "10.1.1.1", "192.168.0.1", "169.254.169.254", "::1", "::ffff:127.0.0.1", "fd00::1"]) expect(privateAddress(ip), ip).toBe(true);
    expect(privateAddress("8.8.8.8")).toBe(false);
    expect(await publicAddress("https://127.0.0.1/v1")).toBeFalsy();
    expect(await publicAddress("https://[::1]/v1")).toBeFalsy();
  });
});

describe("oversized requests", () => {
  it("are refused while being read", async () => {
    const big = new Request("http://x", { method: "POST", body: "a".repeat(5000) });
    expect(await readText(big, 100)).toBeNull();
    expect(await readJson(new Request("http://x", { method: "POST", body: '{"a":1}' }))).toEqual({ a: 1 });
  });
});

describe("export files", () => {
  it("cannot start a spreadsheet formula", () => {
    expect(toCsv([{ name: "=cmd()" }], [{ key: "name", label: "Name" }])).toContain("'=cmd()");
    expect(toCsv([{ total: -5 }], [{ key: "total", label: "Total" }])).toContain("\n-5");
  });
});

describe("form fields", () => {
  it("need a real address and keep links out of names", () => {
    expect(readContact({ name: "A", email: "nobody" })).toBeNull();
    expect(readContact({ name: " Ann ", email: "ANN@Example.com" })).toMatchObject({ name: "Ann", email: "ann@example.com" });
    expect(plainName("Win http://bad.example now.com")).not.toMatch(/http|\.com/);
  });
  it("accepts only known https links", () => {
    expect(knownLink("https://www.youtube.com/watch?v=1")).toContain("youtube.com");
    for (const bad of ["http://youtube.com/x", "https://youtube.com.evil.example/x", "javascript:alert(1)"]) expect(knownLink(bad), bad).toBe("");
  });
});

describe("shared office files", () => {
  const zip = (names: string) => new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...Buffer.from(names)]);
  it("must really be that kind of file, without macros", () => {
    expect(sharedFileType("a.xlsx", zip("[Content_Types].xml xl/workbook.xml"))).not.toBeNull();
    expect(sharedFileType("a.xlsx", zip("random.txt"))).toBeNull();
    expect(sharedFileType("a.docx", zip("[Content_Types].xml word/vbaProject.bin"))).toBeNull();
  });
});

describe("product edits", () => {
  const before = { title: "A", description: null, image_urls: ["u"], moq: "10", review_status: "approved" as const };
  it("new words go back to review, the same words do not", () => {
    expect(reviewAfterEdit(before, { ...before })).toBe("approved");
    expect(reviewAfterEdit(before, { ...before, moq: "call me" })).toBe("pending");
  });
});

describe("visitor counts", () => {
  it("take only known fields", () => {
    expect(readEvent({ event_type: "pageview", path: "/en", extra: "x" })?.row).not.toHaveProperty("extra");
    expect(readEvent({ event_type: "delete", path: "/en" })).toBeNull();
    expect(readEvent({ kind: "inquiry", path: "/en", entity_type: "product", entity_id: "1" })).toBeNull();
  });
});

describe("downloads and pages", () => {
  it("a locked backup opens with the password only", async () => {
    const page = await lockedPage(Buffer.from("secret rows"), "b.json", "correct horse battery");
    expect(page).not.toContain("secret rows");
    const pick = (name: string) => Uint8Array.from(Buffer.from(page.match(new RegExp(`${name}="([^"]+)"`))![1], "base64"));
    const open = async (password: string) => {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: pick("salt"), iterations: 600000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: pick("iv") }, key, pick("data")));
    };
    expect(await open("correct horse battery")).toBe("secret rows");
    await expect(open("wrong password!")).rejects.toThrow();
  });
  it("refuses a PDF that runs script", () => {
    expect(activePdf(new TextEncoder().encode("%PDF-1.7 /OpenAction << /S /JavaScript >>"))).toBe(true);
    expect(activePdf(new TextEncoder().encode("%PDF-1.7 /Type /Page /JSName"))).toBe(false);
  });
  it("signed-in pages allow no unmarked inline script", () => {
    expect(contentSecurityPolicy("x.supabase.co", "'nonce-abc'").match(/script-src[^;]*/)![0]).not.toContain("unsafe-inline");
  });
});

describe("database clients", () => {
  it("start no timers, so a finished request can be freed", async () => {
    const { readFileSync } = await import("node:fs");
    for (const file of ["lib/supabase/adminClient.ts", "lib/supabase/publicClient.ts"]) expect(readFileSync(file, "utf8")).toContain("autoRefreshToken: false");
  });
});
