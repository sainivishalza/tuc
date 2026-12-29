/** Fetches new Meta lead ad forms and puts them on the owner's task list. Off until switched on in Admin, Switches. Nothing is sent to the person. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { inboxSettings } from "@/lib/inbox/store";
import { getFlags } from "@/lib/flagStore";
import { leadIds, readLeadFields } from "@/lib/teamWork";

export async function saveMetaLeads(payload: unknown): Promise<number> {
  const ids = leadIds(payload);
  if (!ids.length) return 0;
  if (!(await getFlags()).metaLeadAds) return 0;
  const db = getSupabaseAdminClient();
  const { meta_page_token: token } = await inboxSettings();
  if (!token) return 0;
  let saved = 0;
  for (const { leadgen_id, form_id } of ids) {
    const res = await fetch(`https://graph.facebook.com/${leadgen_id}?fields=field_data`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!res?.ok) {
      console.warn(`[meta leads] ${leadgen_id} could not be read (${res?.status ?? "no answer"})`);
      continue;
    }
    const lead = readLeadFields(await res.json().catch(() => null));
    const { data } = await db.from("meta_leads").upsert({ leadgen_id, form_id, ...lead }, { onConflict: "leadgen_id", ignoreDuplicates: true }).select("id");
    if (!data?.length) continue;
    saved++;
    await db.from("tasks").insert({ title: `New ad lead: ${lead.name || lead.email || lead.phone || leadgen_id}`.slice(0, 200), assignee: "Owner", person: lead.email || lead.phone, note: Object.entries(lead.answers).map(([k, v]) => `${k}: ${v}`).join("\n").slice(0, 2000), link: "/admin/tasks" });
  }
  return saved;
}
