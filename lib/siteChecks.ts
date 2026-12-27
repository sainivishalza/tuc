/** Checks that run by themselves and leave a task when something is wrong. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { BACKUP_TABLES } from "@/lib/backup";
import { pageLinks } from "@/lib/pageLinks";

const SITE = "https://theuniquechoice.com";
const today = () => new Date().toISOString().slice(0, 10);

/** Once a month: can every table still be copied, and a reminder to keep a copy elsewhere. */
export async function checkBackup(): Promise<void> {
  const supabase = getSupabaseAdminClient();
  const failed: string[] = [];
  for (const table of BACKUP_TABLES) {
    const { error } = await supabase.from(table).select("*").limit(1);
    if (error) failed.push(table);
  }
  await supabase.from("tasks").insert({ title: failed.length ? `Backup cannot read: ${failed.join(", ")}`.slice(0, 200) : "Download this month's backup and keep it outside the website", link: "/admin/system", source: "backup", due_on: today() });
}

async function status(url: string): Promise<number> {
  const res = await fetch(url, { headers: { "User-Agent": "UniqueChoiceLinkCheck" }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  await res?.body?.cancel();
  return res?.status ?? 0;
}

/** Once a week: opens the English pages and every link on them to our own site. */
export async function checkLinks(): Promise<string[]> {
  const map = await fetch(`${SITE}/sitemap.xml`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.text());
  const pages = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(`${SITE}/en`)).slice(0, 80);
  const links = new Map<string, string>();
  for (const page of pages) {
    const res = await fetch(page, { headers: { "User-Agent": "UniqueChoiceLinkCheck" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (!res?.ok) {
      await res?.body?.cancel();
      links.set(page, "sitemap");
      continue;
    }
    for (const link of pageLinks(await res.text(), SITE)) if (!links.has(link)) links.set(link, page);
  }
  const broken: string[] = [];
  for (const [link, from] of [...links].slice(0, 400)) {
    const code = await status(link);
    // A busy or guarded answer is not a broken page.
    if (code === 404 || code === 410 || code >= 500) broken.push(`${link.replace(SITE, "")} (${code}, on ${from.replace(SITE, "")})`);
  }
  if (broken.length) await getSupabaseAdminClient().from("tasks").insert({ title: `${broken.length} broken link(s): ${broken.join("; ")}`.slice(0, 200), link: "/admin/redirects", source: "links", due_on: today() });
  return broken;
}
