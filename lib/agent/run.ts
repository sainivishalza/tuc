/** One round of the agent: draft answers for new requests and look for companies. Everything waits for approval; nothing is sent. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { source, writeDraft, type ReplyKind } from "@/lib/ai/replySource";
import { searchCompanies } from "@/lib/finder/search";
import { fetchMail } from "@/lib/inbox/store";
import { askAi } from "@/lib/ai/store";
import { FOLLOW_UP_SYSTEM, frameReply, replyMessages } from "@/lib/ai/replyDraft";
import { awaitingReply, nextSearch, quietDeals, searchLines } from "@/lib/agent/plan";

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

/** Drafts for inbox conversations still waiting. Mail from machines is left alone. */
async function draftInbox(limit: number): Promise<number> {
  const supabase = getSupabaseAdminClient();
  const since = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const { data } = await supabase.from("inbox_messages").select("channel, thread, sender_name, direction, body, external_id, created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(300);
  const rows = (data ?? []) as { channel: string; thread: string; sender_name: string; direction: string; body: string; external_id: string; created_at: string }[];
  const waiting = awaitingReply(rows).filter((m) => !/no-?reply|mailer-daemon|notification|newsletter|postmaster/i.test(m.thread));
  if (!waiting.length) return 0;
  const { data: seen } = await supabase.from("agent_items").select("ref").eq("kind", "reply").in("ref", waiting.map((m) => `inbox:${m.external_id}`));
  const known = new Set((seen ?? []).map((r) => String(r.ref)));
  let made = 0;
  for (const m of waiting) {
    if (made >= limit) break;
    if (known.has(`inbox:${m.external_id}`)) continue;
    const asked = rows.filter((r) => r.channel === m.channel && r.thread === m.thread).slice(0, 8).reverse().map((r) => `${r.direction === "in" ? "Customer" : "Us"}: ${r.body}`);
    const answer = await askAi(replyMessages({ customer: m.sender_name, asked }));
    if (!answer) break;
    const email = m.channel === "email";
    const { error } = await supabase.from("agent_items").insert({ kind: "reply", ref: `inbox:${m.external_id}`, title: `${m.sender_name || m.thread}: ${m.body}`.slice(0, 200), data: { requestKind: "inbox", channel: m.channel, thread: m.thread, to: m.sender_name || m.thread, body: email ? frameReply(m.sender_name, answer.text) : answer.text, writtenBy: answer.provider } });
    if (!error) made++;
  }
  return made;
}

/** A friendly nudge for customers who went quiet after our answer. Waits for approval like every other draft. */
async function draftFollowUps(limit: number): Promise<number> {
  if (limit <= 0) return 0;
  const supabase = getSupabaseAdminClient();
  const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
  const [{ data: deals }, { data: messages }] = await Promise.all([
    supabase.from("quote_requests").select("id, name, email, status, created_at").eq("status", "contacted").limit(300),
    supabase.from("inbox_messages").select("thread, direction, created_at").eq("channel", "email").gte("created_at", since).limit(1000),
  ]);
  const rows = messages ?? [];
  const quiet = quietDeals(deals ?? [], rows.filter((m) => m.direction === "out"), rows.filter((m) => m.direction === "in"), Date.now());
  if (!quiet.length) return 0;
  const { data: seen } = await supabase.from("agent_items").select("ref").eq("kind", "reply").in("ref", quiet.map((q) => q.ref));
  const known = new Set((seen ?? []).map((r) => String(r.ref)));
  let made = 0;
  for (const { deal, ref } of quiet) {
    if (made >= limit) break;
    if (known.has(ref)) continue;
    const request = await source("quote", deal.id);
    if (!request?.email) continue;
    const answer = await askAi(replyMessages({ customer: request.name, asked: request.asked }, FOLLOW_UP_SYSTEM));
    if (!answer) break;
    const { error } = await supabase.from("agent_items").insert({ kind: "reply", ref, title: `Follow up: ${request.name}`.slice(0, 200), data: { requestKind: "quote", requestId: deal.id, to: request.email, subject: `Re: ${request.subject}`, body: frameReply(request.name, answer.text), writtenBy: answer.provider } });
    if (!error) made++;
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
  const requests = await draftNewRequests();
  const answers = requests + (await draftInbox(Math.max(0, DRAFTS_PER_RUN - requests)));
  const drafts = answers + (await draftFollowUps(DRAFTS_PER_RUN - answers));
  const search = await findFromSearches(String(settings.agent_searches ?? ""), Number(settings.agent_search_cursor ?? 0));
  return { drafts, ...search };
}
