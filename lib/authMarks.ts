/** Remembers what may not be used again: login links, 2-step codes and ended sessions. Only hashes are stored. */
import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

const DAY = 86_400_000;
const hash = (text: string) => createHash("sha256").update(text).digest("base64url");
const later = (ms: number) => new Date(Date.now() + ms).toISOString();

/** True the first time only. Any database problem counts as "already used". */
export async function useOnce(what: string, keepMs = DAY): Promise<boolean> {
  const { error } = await getSupabaseAdminClient().from("auth_marks").insert({ key: `once:${hash(what)}`, expires_at: later(keepMs) });
  return !error;
}

/** Ends one session. */
export async function endSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const { error } = await getSupabaseAdminClient().from("auth_marks").upsert({ key: `out:${hash(token)}`, expires_at: later(31 * DAY) });
  if (error) console.error("[session]", error.message);
}

/** Ends every session or private link of this owner that was made before now. */
export async function endAllSessions(subject: string): Promise<{ error?: string }> {
  const { error } = await getSupabaseAdminClient().from("auth_marks").upsert({ key: `all:${subject}`, at: new Date().toISOString(), expires_at: null });
  return error ? { error: error.message } : {};
}

/** Whether a correctly signed session has not been ended. Asked once per page. */
export const stillOpen = cache(async (token: string, subject: string, issuedAt: number): Promise<boolean> => {
  const out = `out:${hash(token)}`;
  const { data, error } = await getSupabaseAdminClient().from("auth_marks").select("key, at").in("key", [out, `all:${subject}`]);
  if (error || !data) return false;
  return data.every((row) => row.key !== out && new Date(row.at).getTime() <= issuedAt);
});

export async function forgetOldMarks(): Promise<void> {
  await getSupabaseAdminClient().from("auth_marks").delete().lt("expires_at", new Date().toISOString());
}
