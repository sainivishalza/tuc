/** One round of the agent: draft answers for new requests and look for companies. Everything waits for approval; nothing is sent. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { source, writeDraft, type ReplyKind } from "@/lib/ai/replySource";
import { searchCompanies } from "@/lib/finder/search";
import { fetchMail } from "@/lib/inbox/store";
import { nextSearch, searchLines } from "@/lib/agent/plan";

const DRAFTS_PER_RUN = 5;
const REQUESTS: { kind: ReplyKind; table: string; status: string }[] = [
  { kind: "quote", table: "quote_requests", status: "new" },
  { kind: "sourcing", table: "sourcing_requests", status: "pending" },
];

export interface AgentRun {
  off?: boolean;
  drafts: number;
  companies: number;
  problem?: string;
}

async function draftNewRequests(): Promise<number> {
  const supabase = getSupabaseAdminClient();
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  let made = 0;
  for (const { kind, table, status } of REQUESTS) {
    const { data } = await supabase.from(table).select("id").eq("status", status).gte("created_at", since).order("created_at").limit(50);
    const ids = (data ?? []).map((r) => String(r.id));
    if (!ids.length) continue;
    const { data: seen } = await supabase.from("agent_items").select("ref").eq("kind", "reply").in("ref", ids.map((id) => `${kind}:${id}`));
    const known = new Set((seen ?? []).map((r) => String(r.ref)));
    for (const id of ids) {
      if (made >= DRAFTS_PER_RUN) return made;
      if (known.has(`${kind}:${id}`)) continue;
      const request = await source(kind, id);
      if (!request?.email) continue;
      const draft = await writeDraft(request);
      const { error } = await supabase.from("agent_items").insert({ kind: "reply", ref: `${kind}:${id}`, title: `${request.name}: ${request.subject}`.slice(0, 200), data: { requestKind: kind, requestId: id, ...draft } });
      if (!error) made++;
    }
  }
  return made;
}

async function findFromSearches(searches: string, cursor: number): Promise<{ companies: number; problem?: string }> {
  const next = nextSearch(searchLines(searches), cursor);
  if (!next) return { companies: 0 };
  const supabase = getSupabaseAdminClient();
  await supabase.from("platform_settings").update({ agent_search_cursor: next.cursor }).eq("id", "default");
  const found = await searchCompanies(next.query);
  if (found.error) return { companies: 0, problem: found.error };
  const rows = found.results.filter((r) => r.email && !r.already).map((r) => ({ kind: "company", ref: r.domain, title: r.name, data: { email: r.email, page: r.page, query: next.query } }));
  if (!rows.length) return { companies: 0 };
  // A company already listed, approved or dismissed is left as it is.
  const { data } = await supabase.from("agent_items").upsert(rows, { onConflict: "kind,ref", ignoreDuplicates: true }).select("id");
  return { companies: data?.length ?? 0 };
}

export async function runAgent(): Promise<AgentRun> {
  const { data: settings } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").single();
  if (settings?.agent_enabled !== true) return { off: true, drafts: 0, companies: 0 };
  // New mail lands in the inbox on the same round. A mailbox not yet connected is not a fault.
  await fetchMail().catch(() => undefined);
  const drafts = await draftNewRequests();
  const search = await findFromSearches(String(settings.agent_searches ?? ""), Number(settings.agent_search_cursor ?? 0));
  return { drafts, ...search };
}
