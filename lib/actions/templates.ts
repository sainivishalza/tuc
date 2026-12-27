"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export interface ReplyTemplate {
  id: string;
  title: string;
  body: string;
}

export async function getTemplates(): Promise<ReplyTemplate[]> {
  await requireStaffAction();
  const { data } = await getSupabaseAdminClient().from("reply_templates").select("id, title, body").order("title");
  return (data ?? []) as ReplyTemplate[];
}

export async function saveTemplate(id: string | null, title: string, body: string): Promise<{ error?: string }> {
  await requireAdminAction();
  const row = { title: title.trim().slice(0, 120), body: body.trim().slice(0, 4000) };
  if (!row.title || !row.body) return { error: "Give the reply a name and a text." };
  const table = getSupabaseAdminClient().from("reply_templates");
  const { error } = id ? await table.update(row).eq("id", id) : await table.insert(row);
  if (error) return { error: error.message };
  revalidatePath("/admin/templates");
  return {};
}

export async function deleteTemplate(id: string): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("reply_templates").delete().eq("id", id);
  revalidatePath("/admin/templates");
}
