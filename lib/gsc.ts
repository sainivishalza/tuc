/** Search Console, the pure parts: the sign-in address and which pages are seen often but rarely opened. */
export const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export const GSC_RETURN = "https://theuniquechoice.com/api/admin/gsc/callback";
export const GSC_PROPERTY = "sc-domain:theuniquechoice.com";
export const GSC_COOKIE = "gsc_state";

export function gscSignInUrl(clientId: string, state: string): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: clientId, redirect_uri: GSC_RETURN, response_type: "code", scope: GSC_SCOPE, access_type: "offline", prompt: "consent", state })}`;
}

export type GscRow = { keys: string[]; clicks: number; impressions: number; position: number };
export type GscPage = { page: string; impressions: number; clicks: number; position: number; queries: string[] };

/** Pages shown at least `seen` times and opened by under 2 in 100, with the searches that showed them most. */
export function weakPages(rows: GscRow[], seen = 50): GscPage[] {
  const pages = new Map<string, { impressions: number; clicks: number; weighted: number; queries: [string, number][] }>();
  for (const r of rows) {
    const [page, query] = r.keys;
    const p = pages.get(page) ?? { impressions: 0, clicks: 0, weighted: 0, queries: [] };
    p.impressions += r.impressions;
    p.clicks += r.clicks;
    p.weighted += r.position * r.impressions;
    p.queries.push([query, r.impressions]);
    pages.set(page, p);
  }
  return [...pages]
    .filter(([, p]) => p.impressions >= seen && p.clicks / p.impressions < 0.02)
    .sort((a, b) => b[1].impressions - a[1].impressions)
    .slice(0, 25)
    .map(([page, p]) => ({ page, impressions: p.impressions, clicks: p.clicks, position: Math.round((p.weighted / p.impressions) * 10) / 10, queries: p.queries.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([q]) => q) }));
}
