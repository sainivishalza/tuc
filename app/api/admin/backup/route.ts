import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { recordCronRun } from "@/lib/cronHealth";
import { BACKUP_TABLES, withoutSecrets } from "@/lib/backup";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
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
  // Kept in the cron table so the System page can say when the last copy was taken.
  await recordCronRun("backup", missing.length === 0, missing.join("; ").slice(0, 500) || undefined);
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify({ takenAt: new Date().toISOString(), missing, tables }), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="unique-choice-backup-${day}.json"`, "Cache-Control": "no-store" },
  });
}
