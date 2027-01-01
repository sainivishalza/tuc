/** A locked copy of the business tables, kept for two weeks in two places: private storage next to the database, and a
 * folder on the web server, which survives if the database project is lost. */
import "server-only";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { BACKUP_TABLES, copyProblem, withoutSecrets } from "@/lib/backup";
import { seal, unseal } from "@/lib/secretBox";

const BUCKET = "backups";
const KEEP = 14;

export async function collectBackup(): Promise<{ takenAt: string; missing: string[]; tables: Record<string, unknown[]> }> {
  const supabase = getSupabaseAdminClient();
  const tables: Record<string, unknown[]> = {};
  const missing: string[] = [];
  for (const table of BACKUP_TABLES) {
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from(table).select("*").range(from, from + 999);
      if (error) {
        missing.push(`${table}: ${error.message}`);
        break;
      }
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    tables[table] = rows.map(withoutSecrets);
  }
  return { takenAt: new Date().toISOString(), missing, tables };
}

export async function storeBackup(): Promise<void> {
  const copy = await collectBackup();
  const locked = seal(gzipSync(JSON.stringify(copy)).toString("base64"));
  if (!locked.startsWith("sealed:")) throw new Error("ADMIN_SESSION_SECRET is not set, so the copy could not be locked.");
  const storage = getSupabaseAdminClient().storage.from(BUCKET);
  const { error } = await storage.upload(`${copy.takenAt.slice(0, 10)}.bin`, Buffer.from(locked), { contentType: "application/octet-stream", upsert: true });
  if (error) throw new Error(error.message);
  const { data } = await storage.list("", { limit: 100, sortBy: { column: "name", order: "desc" } });
  const old = (data ?? []).slice(KEEP).map((f) => f.name);
  if (old.length) await storage.remove(old);
  // A second copy away from the database company: on the web server, outside the public folder. On Hostinger the
  // site's home is its domain folder, so this is ~/domains/theuniquechoice.com/backups/uc-auto.
  const folder = path.join(homedir(), "backups", "uc-auto");
  await mkdir(folder, { recursive: true, mode: 0o700 });
  await writeFile(path.join(folder, `${copy.takenAt.slice(0, 10)}.bin`), locked, { mode: 0o600 });
  const kept = (await readdir(folder)).filter((f) => /^\d{4}-\d\d-\d\d\.bin$/.test(f)).sort();
  for (const name of kept.slice(0, -KEEP)) await unlink(path.join(folder, name));
  // "Success" means both places give the copy back, and it opens.
  const name = `${copy.takenAt.slice(0, 10)}.bin`;
  const stored = await storage.download(name);
  const onServer = await readFile(path.join(folder, name), "utf8").catch(() => null);
  const problems = [
    ...copy.missing,
    copyProblem("private storage", stored.data ? await stored.data.text() : null, locked),
    copyProblem("web server", onServer, locked),
    opens(onServer) ? null : "the copy cannot be opened",
  ].filter(Boolean);
  if (problems.length) throw new Error(problems.join("; ").slice(0, 500));
}

/** Unlocked, unpacked and read, with rows in it. */
function opens(sealed: string | null): boolean {
  try {
    const { tables } = JSON.parse(gunzipSync(Buffer.from(unseal(sealed ?? ""), "base64")).toString("utf8"));
    return Object.values(tables as Record<string, unknown[]>).some((rows) => rows.length > 0);
  } catch {
    return false;
  }
}

/** The newest stored copy, opened, or null. */
export async function latestBackup(): Promise<{ name: string; json: string } | null> {
  const storage = getSupabaseAdminClient().storage.from(BUCKET);
  const { data } = await storage.list("", { limit: 1, sortBy: { column: "name", order: "desc" } });
  if (!data?.[0]) return null;
  const file = await storage.download(data[0].name);
  if (!file.data) return null;
  const packed = unseal(await file.data.text());
  return packed ? { name: data[0].name.slice(0, 10), json: gunzipSync(Buffer.from(packed, "base64")).toString("utf8") } : null;
}
