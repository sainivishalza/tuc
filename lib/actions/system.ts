"use server";

import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export interface SystemState {
  lastBackup: string | null;
  backupStale: boolean;
  errors: { id: string; path: string; message: string; created_at: string }[];
}

export async function getSystemState(): Promise<SystemState> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const [{ data: backup }, { data: errors }] = await Promise.all([
    supabase.from("cron_runs").select("last_run_at, last_ok").eq("name", "backup").maybeSingle(),
    supabase.from("site_errors").select("id, path, message, created_at").order("created_at", { ascending: false }).limit(30),
  ]);
  const last = backup?.last_run_at ? String(backup.last_run_at) : null;
  return { lastBackup: last, backupStale: !last || !backup?.last_ok || Date.now() - new Date(last).getTime() > 7 * 86_400_000, errors: errors ?? [] };
}
