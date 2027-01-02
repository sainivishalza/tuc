import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { flagOn } from "@/lib/flagStore";
import { seal, unseal } from "@/lib/secretBox";
import { GSC_PROPERTY, GSC_RETURN, weakPages, type GscPage, type GscRow } from "@/lib/gsc";
import { saveSuggestions } from "@/lib/answerBlockStore";

const table = () => getSupabaseAdminClient().from("platform_settings");

export async function gscSettings() {
  const { data } = await table().select("*").eq("id", "default").maybeSingle();
  return {
    clientId: String(data?.gsc_client_id ?? ""),
    clientSecret: unseal(data?.gsc_client_secret),
    refreshToken: unseal(data?.gsc_refresh_token),
    report: (data?.gsc_report ?? null) as GscPage[] | null,
    checkedAt: (data?.gsc_checked_at ?? null) as string | null,
  };
}

async function token(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams(params), signal: AbortSignal.timeout(15_000) }).catch(() => null);
  return res?.ok ? ((await res.json().catch(() => null)) as { access_token?: string; refresh_token?: string } | null) : null;
}

/** Trades Google's one-time code for the long-lived token and saves it sealed. */
export async function connectGsc(code: string): Promise<boolean> {
  const { clientId, clientSecret } = await gscSettings();
  const got = await token({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: GSC_RETURN, grant_type: "authorization_code" });
  if (!got?.refresh_token) return false;
  const { error } = await table().update({ gsc_refresh_token: seal(got.refresh_token) }).eq("id", "default");
  return !error;
}

/** Reads the last 28 days. Does nothing while the switch is off or Google is not connected. */
export async function refreshGsc(onlyWeekly = false): Promise<string> {
  if (!(await flagOn("searchConsole"))) return "Search Console is switched off.";
  const { clientId, clientSecret, refreshToken, checkedAt } = await gscSettings();
  if (!refreshToken) return "Google is not connected yet.";
  if (onlyWeekly && checkedAt && Date.now() - Date.parse(checkedAt) < 6.5 * 86_400_000) return "Not due yet.";
  const got = await token({ refresh_token: refreshToken, client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token" });
  if (!got?.access_token) return "Google refused the saved sign-in. Connect again.";
  const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_PROPERTY)}/searchAnalytics/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${got.access_token}`, "content-type": "application/json" },
    body: JSON.stringify({ startDate: day(31), endDate: day(3), dimensions: ["page", "query"], rowLimit: 5000 }),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!res?.ok) return res ? `Google answered HTTP ${res.status}.` : "Google could not be reached.";
  const { rows } = (await res.json()) as { rows?: GscRow[] };
  const report = weakPages(rows ?? []);
  await table().update({ gsc_report: report, gsc_checked_at: new Date().toISOString() }).eq("id", "default");
  // The same read suggests questions for Answer blocks, switched off. A failure there must not lose the report.
  const suggested = await saveSuggestions(rows ?? []).catch(() => 0);
  return `${report.length} page${report.length === 1 ? "" : "s"} listed${suggested ? `, ${suggested} new question${suggested === 1 ? "" : "s"} in Answer blocks` : ""}.`;
}
