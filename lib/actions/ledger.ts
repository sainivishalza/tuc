"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { readEntry, readLines, type Entry } from "@/lib/finance";

const PAGE = "/admin/finance";

export async function getLedger(): Promise<{ entries: Entry[]; problem?: string }> {
  await requireAdminAction();
  const { data, error } = await getSupabaseAdminClient().from("ledger_entries").select("*").order("happened_on", { ascending: false }).order("created_at", { ascending: false }).limit(2000);
  if (error) return { entries: [], problem: "The money table could not be read. It may not be set up yet." };
  return { entries: (data ?? []).map((r) => ({ ...(r as Entry), amount: Number(r.amount) })) };
}

export async function addEntry(input: { happened_on: string; kind: string; amount: string; currency: string; category: string; party: string; note: string }): Promise<{ error?: string }> {
  await requireAdminAction();
  const read = readEntry(input);
  if ("error" in read) return read;
  const { error } = await getSupabaseAdminClient().from("ledger_entries").insert(read.entry);
  if (error) return { error: "The entry could not be saved." };
  revalidatePath(PAGE);
  return {};
}

/** All pasted lines or none, so a half-read paste cannot be entered twice. */
export async function addLines(text: string): Promise<{ added: number; errors: string[] }> {
  await requireAdminAction();
  const { entries, errors } = readLines(String(text).slice(0, 60_000));
  if (errors.length || !entries.length) return { added: 0, errors };
  const { error } = await getSupabaseAdminClient().from("ledger_entries").insert(entries);
  if (error) return { added: 0, errors: ["The lines could not be saved."] };
  revalidatePath(PAGE);
  return { added: entries.length, errors: [] };
}

export async function deleteEntry(id: string): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("ledger_entries").delete().eq("id", String(id));
  revalidatePath(PAGE);
}
