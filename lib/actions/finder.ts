"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { domainOf, readSite, skipped } from "@/lib/finder/site";

export interface Found {
  name: string;
  domain: string;
  email: string | null;
  page: string | null;
  already: boolean;
}

async function searchKey(): Promise<string> {
  const { data } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").single();
  return String(data?.search_api_key ?? "").trim();
}

export async function hasSearchKey(): Promise<boolean> {
  await requireAdminAction();
  return (await searchKey()) !== "";
}

export async function saveSearchKey(key: string): Promise<{ error?: string }> {
  await requireAdminAction();
  if (!key.trim()) return { error: "Paste the key first." };
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ search_api_key: key.trim() }).eq("id", "default");
  if (error) return { error: error.message };
  revalidatePath("/admin/finder");
  return {};
}

/** One web search, then a look at up to ten companies' own sites. Nothing is saved or sent here. */
export async function findCompanies(query: string): Promise<{ results: Found[]; error?: string }> {
  await requireAdminAction();
  const q = query.trim().slice(0, 150);
  if (q.length < 3) return { results: [], error: "Say what to search for." };
  const key = await searchKey();
  if (!key) return { results: [], error: "Save a search key first." };

  let rows: { title?: string; link?: string }[];
  try {
    const res = await fetch("https://google.serper.dev/search", { method: "POST", headers: { "X-API-KEY": key, "Content-Type": "application/json" }, body: JSON.stringify({ q, num: 20 }), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return { results: [], error: `The search service answered HTTP ${res.status}.` };
    rows = (await res.json()).organic ?? [];
  } catch {
    return { results: [], error: "The search service could not be reached." };
  }

  const companies = new Map<string, string>();
  for (const row of rows) {
    const domain = domainOf(row.link ?? "");
    if (!skipped(domain) && !companies.has(domain) && companies.size < 10) companies.set(domain, (row.title ?? domain).slice(0, 120));
  }

  const supabase = getSupabaseAdminClient();
  const read = await Promise.all([...companies].map(async ([domain, name]) => ({ domain, name, site: await readSite(domain) })));
  const emails = read.flatMap((r) => (r.site ? [r.site.email] : []));
  const known = new Set<string>();
  if (emails.length) {
    for (const table of ["email_prospects", "email_unsubscribes"]) {
      const { data } = await supabase.from(table).select("email").in("email", emails);
      for (const row of data ?? []) known.add(String(row.email).toLowerCase());
    }
  }
  return { results: read.map((r) => ({ name: r.name, domain: r.domain, email: r.site?.email ?? null, page: r.site?.page ?? null, already: !!r.site && known.has(r.site.email) })) };
}
