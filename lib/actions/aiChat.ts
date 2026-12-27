"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export interface ChatLine {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  body: string;
}

export async function getChatAdmin(): Promise<{ enabled: boolean; lines: ChatLine[] }> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const [{ data: settings }, { data: lines }] = await Promise.all([
    supabase.from("platform_settings").select("*").eq("id", "default").single(),
    supabase.from("chat_messages").select("id, session_id, role, body").order("created_at", { ascending: false }).limit(60),
  ]);
  return { enabled: settings?.chat_enabled === true, lines: ((lines ?? []) as ChatLine[]).reverse() };
}

export async function setChatEnabled(on: boolean): Promise<{ error?: string }> {
  await requireAdminAction();
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ chat_enabled: on }).eq("id", "default");
  if (error) return { error: error.message };
  revalidatePath("/admin/ai");
  return {};
}
