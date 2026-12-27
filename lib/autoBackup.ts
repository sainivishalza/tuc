/** A locked copy of the business tables, kept in private storage for two weeks. It is in the same Supabase project as the
 * data, so it helps after a wrong edit or delete, not if the whole project is lost. */
import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { BACKUP_TABLES, withoutSecrets } from "@/lib/backup";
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
  if (copy.missing.length) throw new Error(copy.missing.join("; ").slice(0, 500));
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
