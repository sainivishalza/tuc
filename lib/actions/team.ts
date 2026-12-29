"use server";

import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { awaitingReply } from "@/lib/agent/plan";
import { monthTotals, unusual, type Entry } from "@/lib/finance";

export interface Job {
  text: string;
  /** null: could not be read */
  count: number | null;
  href: string;
}

export interface Role {
  name: string;
  does: string;
  jobs: Job[];
  note?: string;
}

const found = ({ count, error }: { count: number | null; error: unknown }): number | null => (error ? null : (count ?? 0));

/** What is waiting for the owner today, by role. Only reads: nothing is sent, posted or changed here. */
export async function getTeamDay(): Promise<Role[]> {
  await requireAdminAction();
  const db = getSupabaseAdminClient();
  const today = new Date().toISOString().slice(0, 10);
  const day = new Date(Date.now() - 86_400_000).toISOString();
  const count = (table: string) => db.from(table).select("*", { count: "exact", head: true });

  const [openTasks, lateTasks, companies, replies, newQuotes, posts, comments, videos, errors, mail, money] = await Promise.all([
    count("tasks").eq("status", "open"),
    count("tasks").eq("status", "open").lt("due_on", today),
    count("agent_items").eq("status", "pending").eq("kind", "company"),
    count("agent_items").eq("status", "pending").eq("kind", "reply"),
    count("quote_requests").eq("status", "new"),
    count("social_posts").eq("status", "draft"),
    count("social_comments").in("status", ["new", "drafted"]),
    count("social_videos").eq("status", "failed"),
    count("site_errors").gte("created_at", day),
    db.from("inbox_messages").select("channel, thread, direction, created_at").gte("created_at", new Date(Date.now() - 14 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(500),
    db.from("ledger_entries").select("*").order("happened_on", { ascending: false }).limit(2000),
  ]);

  const entries = ((money.data ?? []) as Entry[]).map((e) => ({ ...e, amount: Number(e.amount) }));
  const month = monthTotals(entries).filter((t) => t.month === today.slice(0, 7));

  return [
    { name: "Atlas", does: "Operations: what has to be done", jobs: [{ text: "open tasks", count: found(openTasks), href: "/admin/tasks" }, { text: "of them late", count: found(lateTasks), href: "/admin/tasks" }] },
    { name: "Scout", does: "Research: finds businesses", jobs: [{ text: "companies to look at", count: found(companies), href: "/admin/agent" }] },
    { name: "Hunter", does: "Sales: drafts replies and follow-ups", jobs: [{ text: "drafts to approve", count: found(replies), href: "/admin/agent" }, { text: "new quote requests", count: found(newQuotes), href: "/admin/quote-requests" }] },
    { name: "Nova", does: "Marketing: drafts posts", jobs: [{ text: "posts to approve", count: found(posts), href: "/admin/posts" }, { text: "comments to answer", count: found(comments), href: "/admin/social" }] },
    { name: "Pixel", does: "Design: pictures and videos for posts", jobs: [{ text: "videos that failed", count: found(videos), href: "/admin/social" }] },
    { name: "Forge", does: "Website: watches for faults", jobs: [{ text: "errors in the last day", count: found(errors), href: "/admin/system" }], note: "It only watches. Fixing the site is done by your developer." },
    { name: "Ledger", does: "Finance: your money record", jobs: [{ text: "entries worth a second look", count: money.error ? null : unusual(entries).length, href: "/admin/finance" }], note: month.map((t) => `This month ${t.currency}: in ${t.income}, out ${t.expense}`).join(". ") || undefined },
    { name: "Echo", does: "Support: customer messages", jobs: [{ text: "conversations waiting for an answer", count: mail.error ? null : awaitingReply((mail.data ?? []) as { channel: string; thread: string; direction: string; created_at: string }[]).length, href: "/admin/inbox" }] },
  ];
}
