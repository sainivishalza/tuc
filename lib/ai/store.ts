import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { unseal } from "@/lib/secretBox";
import { askInOrder, type AiMessage, type AiPictureMessage, type AiProviderRow, type AiRecord } from "@/lib/ai/brain";

export async function listAiProviders(): Promise<AiProviderRow[]> {
  const { data, error } = await getSupabaseAdminClient().from("ai_providers").select("*").order("sort").order("created_at");
  if (error) {
    console.warn(`[ai] providers could not be read: ${error.message}`);
    return [];
  }
  return ((data ?? []) as AiProviderRow[]).map((p) => ({ ...p, api_key: unseal(p.api_key) }));
}

export const recordAiProvider: AiRecord = async (id, patch) => {
  await getSupabaseAdminClient().from("ai_providers").update(patch).eq("id", id);
};

/** One answer from the first saved service that can give it, or null when none can. */
export async function askAi(messages: (AiMessage | AiPictureMessage)[], options: { chat?: boolean; timeoutMs?: number; budgetMs?: number } = {}) {
  return askInOrder(await listAiProviders(), messages, { ...options, record: recordAiProvider });
}
