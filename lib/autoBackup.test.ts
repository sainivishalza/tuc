import { describe, it, expect, vi, beforeEach } from "vitest";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const home = mkdtempSync(path.join(tmpdir(), "uc-backup-"));
const stored = new Map<string, string>();
let downloads: "ok" | "empty" | "missing" = "ok";

vi.mock("node:os", async (real) => {
  const os = await real<typeof import("node:os")>();
  return { ...os, default: { ...os, homedir: () => home }, homedir: () => home };
});
vi.mock("@/lib/supabase/adminClient", () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({ select: () => ({ range: async () => ({ data: [{ id: 1, api_key: "x" }], error: null }) }) }),
    storage: {
      from: () => ({
        upload: async (name: string, body: Buffer) => (stored.set(name, body.toString()), { error: null }),
        list: async () => ({ data: [...stored.keys()].map((name) => ({ name })) }),
        remove: async () => ({}),
        download: async (name: string) => ({ data: downloads === "missing" ? null : { text: async () => (downloads === "empty" ? "" : stored.get(name)!) } }),
      }),
    },
  }),
}));

import { storeBackup } from "@/lib/autoBackup";
import { BACKUP_TABLES, NOT_COPIED, copyProblem } from "@/lib/backup";

beforeEach(() => {
  process.env.ADMIN_SESSION_SECRET = "test-only-secret";
  downloads = "ok";
});

describe("nightly backup", () => {
  it("writes both copies and passes only when both read back", async () => {
    await storeBackup();
    const [name] = readdirSync(path.join(home, "backups", "uc-auto"));
    expect(readFileSync(path.join(home, "backups", "uc-auto", name), "utf8")).toBe(stored.get(name));
  });

  it("reports failure when the stored copy is missing or empty", async () => {
    downloads = "missing";
    await expect(storeBackup()).rejects.toThrow("private storage: the copy is missing");
    downloads = "empty";
    await expect(storeBackup()).rejects.toThrow("private storage: the copy is empty");
    expect(copyProblem("web server", null, "a")).toBe("web server: the copy is missing");
    expect(copyProblem("web server", "b", "a")).toContain("does not match");
  });

  it("names every table the database files create, as copied or as left out on purpose", () => {
    const made = readdirSync("supabase/migrations").flatMap((f) => [...readFileSync(`supabase/migrations/${f}`, "utf8").matchAll(/create table (?:if not exists )?(?:public\.)?"?([a-z0-9_]+)/gi)].map((m) => m[1]));
    expect(made.filter((t) => !BACKUP_TABLES.includes(t) && !NOT_COPIED.includes(t))).toEqual([]);
  });
});
