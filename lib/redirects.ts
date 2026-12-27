export interface Redirect {
  id: string;
  from_path: string;
  to_path: string;
}

export function normalizePath(path: string): string {
  const clean = path.trim().split(/[?#]/)[0].replace(/\/+$/, "");
  return clean || "/";
}

/** Why a redirect cannot be saved, or null when it can. Targets stay on this site. */
export function redirectProblem(from: string, to: string): string | null {
  if (!/^\/[^/]/.test(from)) return "The old address must start with one / and name a page.";
  if (/^\/(admin|api|_next)(\/|$)/.test(from)) return "Admin and system addresses cannot be redirected.";
  if (!/^\/($|[^/\\])/.test(to) || /\s/.test(to)) return "The new address must be a page on this site, starting with /.";
  if (normalizePath(from) === normalizePath(to)) return "Both addresses are the same.";
  return null;
}

let cache: { at: number; map: Map<string, string> } = { at: 0, map: new Map() };
let loaded = false;

async function refresh(): Promise<void> {
  try {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/site_redirects?select=from_path,to_path`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      cache.map = new Map(((await res.json()) as Redirect[]).map((r) => [r.from_path, r.to_path]));
      loaded = true;
    }
  } catch {
    // Keep the last list; a database hiccup must not stop pages loading.
  }
}

/** Used by the proxy on each page view. Only the very first view waits for the list; after that it is refreshed behind the page. */
export async function findRedirect(pathname: string): Promise<string | null> {
  if (Date.now() - cache.at > 60_000) {
    cache = { ...cache, at: Date.now() };
    const update = refresh();
    if (!loaded) await update;
  }
  return cache.map.get(normalizePath(pathname)) ?? null;
}
