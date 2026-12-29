import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export type CspReportRow = { kind: string; directive: string; blocked: string; page: string; times: number; first_at: string; last_at: string };

const HOUR = 3_600_000;
const MAX_KINDS = 200;
// One database write per kind per hour per server run, so visitors and made-up reports cannot flood it.
const written = new Map<string, number>();

export async function recordCspReport(directive: string, blocked: string, page: string, now = Date.now()) {
  const kind = `${directive} ${blocked}`;
  const last = written.get(kind);
  if (last !== undefined ? now - last < HOUR : written.size >= MAX_KINDS) return;
  written.set(kind, now);

  try {
    const table = () => getSupabaseAdminClient().from("csp_reports");
    const at = new Date(now).toISOString();
    const { data, error } = await table().select("times").eq("kind", kind).maybeSingle();
    if (error) throw new Error(error.message);
    if (data) {
      await table().update({ times: Number(data.times) + 1, page, last_at: at }).eq("kind", kind);
      return;
    }
    await table().delete().lt("last_at", new Date(now - 30 * 24 * HOUR).toISOString());
    const { count } = await table().select("kind", { count: "exact", head: true });
    if ((count ?? 0) >= MAX_KINDS) return;
    await table().insert({ kind, directive, blocked, page, times: 1, first_at: at, last_at: at });
  } catch (error) {
    console.warn("CSP trial not saved:", directive, blocked, error instanceof Error ? error.message : error);
  }
}
