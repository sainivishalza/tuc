"use server";

import { logChange } from "@/lib/adminLog";
import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { normalizePath, redirectProblem, type Redirect } from "@/lib/redirects";

export async function getRedirects(): Promise<Redirect[]> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("site_redirects").select("id, from_path, to_path").order("created_at", { ascending: false });
  return (data ?? []) as Redirect[];
}

export async function addRedirect(from: string, to: string): Promise<{ error?: string }> {
  await requireAdminAction();
  const problem = redirectProblem(from.trim(), to.trim());
  if (problem) return { error: problem };
  const { error } = await getSupabaseAdminClient().from("site_redirects").insert({ from_path: normalizePath(from), to_path: to.trim() });
  if (error) return { error: error.code === "23505" ? "That old address is already in the list." : error.message };
  await logChange("Added a redirect", `${from} to ${to}`);
  revalidatePath("/admin/redirects");
  return {};
}

export async function deleteRedirect(id: string): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("site_redirects").delete().eq("id", id);
  await logChange("Deleted a redirect", id);
  revalidatePath("/admin/redirects");
}
