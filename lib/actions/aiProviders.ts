"use server";

import { logChange } from "@/lib/adminLog";
import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { seal } from "@/lib/secretBox";
import { publicAddress } from "@/lib/publicAddress";
import { askOne, recordResult } from "@/lib/ai/brain";
import { listAiProviders, recordAiProvider } from "@/lib/ai/store";

/** What the admin page receives. The key itself never leaves the server. */
export interface AiProviderView {
  id: string;
  name: string;
  base_url: string;
  model: string;
  key_preview: string | null;
  is_active: boolean;
  chat_only: boolean;
  can_see: boolean;
  sort: number;
  paused_until: string | null;
  last_ok_at: string | null;
  last_error: string | null;
}

export async function getAiProviders(): Promise<AiProviderView[]> {
  await requireAdminAction();
  return (await listAiProviders()).map((p) => ({
    id: p.id, name: p.name, base_url: p.base_url, model: p.model, key_preview: p.api_key ? `••••${p.api_key.slice(-4)}` : null,
    is_active: p.is_active, chat_only: p.chat_only, can_see: p.can_see, sort: p.sort, paused_until: p.paused_until, last_ok_at: p.last_ok_at, last_error: p.last_error,
  }));
}

export async function saveAiProvider(input: { id?: string; name: string; base_url: string; model: string; api_key?: string; is_active: boolean; chat_only: boolean; can_see: boolean; sort: number }): Promise<{ error?: string }> {
  await requireAdminAction();
  const name = input.name.trim();
  const base_url = input.base_url.trim();
  const model = input.model.trim();
  const key = input.api_key?.trim();
  if (!name || !model) return { error: "Give a name and a model." };
  if (!base_url.startsWith("https://") || /[{}]/.test(base_url)) return { error: "The address must start with https:// and have no {ACCOUNT_ID} left in it." };
  if (!(await publicAddress(base_url))) return { error: "This address is not on the public internet." };
  const row = { name, base_url, model, is_active: input.is_active, chat_only: input.chat_only, can_see: input.can_see, sort: Math.trunc(input.sort) || 0, ...(key ? { api_key: seal(key) } : {}) };
  const table = getSupabaseAdminClient().from("ai_providers");
  const { error } = input.id ? await table.update(row).eq("id", input.id) : await table.insert(row);
  if (error) return { error: error.code === "23505" ? "This service and model are already in the list." : error.message };
  await logChange(input.id ? "Changed an AI service" : "Added an AI service", `${name}, ${model}`);
  revalidatePath("/admin/ai");
  return {};
}

export async function deleteAiProvider(id: string): Promise<void> {
  await requireAdminAction();
  const { error } = await getSupabaseAdminClient().from("ai_providers").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await logChange("Deleted an AI service", id);
  revalidatePath("/admin/ai");
}

export async function testAiProvider(id: string): Promise<{ ok: boolean; message: string }> {
  await requireAdminAction();
  const provider = (await listAiProviders()).find((p) => p.id === id);
  if (!provider?.api_key) return { ok: false, message: "Save a key first." };
  const result = await askOne(provider, [{ role: "user", content: "Say ok." }]);
  await recordResult(id, result, recordAiProvider);
  revalidatePath("/admin/ai");
  return result.ok ? { ok: true, message: `${provider.name} works.` } : { ok: false, message: `${provider.name} did not work: it ${result.reason}.` };
}
