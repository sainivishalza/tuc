"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendReply } from "@/lib/actions/replyDrafts";
import { sendInboxReply } from "@/lib/actions/inbox";
import type { Channel } from "@/lib/inbox/types";
import { addEmailProspect } from "@/lib/actions/emailCampaigns";
import { runAgent, type AgentRun } from "@/lib/agent/run";

export interface AgentItem {
  id: string;
  kind: "reply" | "company";
  title: string;
  data: { requestKind?: "quote" | "sourcing" | "inbox"; channel?: Channel; thread?: string; requestId?: string; to?: string; subject?: string; body?: string; writtenBy?: string; email?: string; page?: string; query?: string };
}

export async function getAgentAdmin(): Promise<{ enabled: boolean; searches: string; items: AgentItem[] }> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const [{ data: settings }, { data: items }] = await Promise.all([
    supabase.from("platform_settings").select("*").eq("id", "default").single(),
    supabase.from("agent_items").select("id, kind, title, data").eq("status", "pending").order("created_at", { ascending: false }).limit(100),
  ]);
  return { enabled: settings?.agent_enabled === true, searches: String(settings?.agent_searches ?? ""), items: (items ?? []) as AgentItem[] };
}

export async function saveAgentSettings(enabled: boolean, searches: string): Promise<{ error?: string }> {
  await requireAdminAction();
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ agent_enabled: enabled, agent_searches: searches.slice(0, 3000) }).eq("id", "default");
  if (error) return { error: error.message };
  revalidatePath("/admin/agent");
  return {};
}

export async function runAgentNow(): Promise<AgentRun> {
  await requireAdminAction();
  const run = await runAgent();
  revalidatePath("/admin/agent");
  return run;
}

async function close(id: string, status: "done" | "dismissed") {
  await getSupabaseAdminClient().from("agent_items").update({ status }).eq("id", id);
  revalidatePath("/admin/agent");
}

export async function dismissAgentItem(id: string): Promise<void> {
  await requireAdminAction();
  await close(id, "dismissed");
}

/** The owner's yes: send the reply as it now reads, or keep the company. */
export async function approveAgentItem(id: string, subject: string, body: string): Promise<{ ok: boolean; message: string }> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("agent_items").select("*").eq("id", id).eq("status", "pending").maybeSingle();
  if (!data) return { ok: false, message: "This was already handled." };
  const item = data as AgentItem;
  if (item.kind === "company") {
    await addEmailProspect(String(item.data.email), item.title, `agent: ${item.data.query ?? ""}`);
    await close(id, "done");
    return { ok: true, message: "Added to email prospects." };
  }
  const { requestKind, requestId, channel, thread } = item.data;
  const result = requestKind === "inbox" ? await sendInboxReply(channel!, thread!, body) : await sendReply(requestKind!, requestId!, subject, body);
  if (result.ok) await close(id, "done");
  return result;
}
