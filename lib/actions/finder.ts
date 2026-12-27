"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { seal } from "@/lib/secretBox";
import { searchCompanies, searchKey, type Found } from "@/lib/finder/search";

export type { Found };

export async function hasSearchKey(): Promise<boolean> {
  await requireAdminAction();
  return (await searchKey()) !== "";
}

export async function saveSearchKey(key: string): Promise<{ error?: string }> {
  await requireAdminAction();
  if (!key.trim()) return { error: "Paste the key first." };
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ search_api_key: seal(key.trim()) }).eq("id", "default");
  if (error) return { error: error.message };
  revalidatePath("/admin/finder");
  return {};
}

export async function findCompanies(query: string): Promise<{ results: Found[]; error?: string }> {
  await requireAdminAction();
  return searchCompanies(query);
}
