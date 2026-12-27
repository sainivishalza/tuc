"use server";

import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { requireAdminAction } from "@/lib/adminAuth";
import { logChange } from "@/lib/adminLog";
import { startFullCheck, startPasteCheck } from "@/lib/ddu56/sync";
import { parsePaste } from "@/lib/ddu56/paste";
import { checkWarning, type TrackingCheck } from "@/lib/ddu56/check";

const BUSY = "A check is running already. Wait a minute and try again.";
const MOST = 200;

export interface CheckStart {
  /** The check to wait for, or null when none was started. */
  id: string | null;
  message: string;
}

export async function getTrackingChecks(): Promise<TrackingCheck[]> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("tracking_checks").select("*").order("started_at", { ascending: false }).limit(20);
  return (data ?? []) as TrackingCheck[];
}

export async function isCheckFinished(id: string): Promise<boolean> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("tracking_checks").select("finished_at").eq("id", id).maybeSingle();
  return !data || !!data.finished_at;
}

export async function checkAllNow(): Promise<CheckStart> {
  await requireAdminAction();
  const id = await startFullCheck();
  if (id) await logChange("Checked all shipments on DDU56");
  return { id, message: id ? "" : BUSY };
}

export async function updateFromPaste(text: string): Promise<CheckStart> {
  await requireAdminAction();
  const pasted = parsePaste(String(text));
  if (!pasted.length) return { id: null, message: "No tracking number found in this text." };
  if (pasted.length > MOST) return { id: null, message: `Paste at most ${MOST} shipments at a time.` };
  const id = await startPasteCheck(pasted);
  if (id) await logChange("Updated shipments from a pasted list", pasted.map((p) => p.number).join(", "));
  return { id, message: id ? "" : BUSY };
}

/** For the bell: lines waiting for a person, and one more when the last check went wrong. */
export async function getTrackingAlertCount(): Promise<number> {
  const [checks, { count }] = await Promise.all([getTrackingChecks(), getSupabaseAdminClient().from("tracking_reviews").select("id", { count: "exact", head: true }).eq("status", "new")]);
  return (count ?? 0) + (checkWarning(checks, Date.now()) ? 1 : 0);
}
