/** Links on a page to the same site, without files behind a sign-in, page parts or tracking. */
export function pageLinks(html: string, site: string): string[] {
  const out = new Set<string>();
  for (const [, raw] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/gi)) {
    try {
      const url = new URL(raw.replaceAll("&amp;", "&"), site);
      url.hash = "";
      if (url.origin === new URL(site).origin && !/^\/(admin|api|portal|supplier-portal)(\/|$)/.test(url.pathname)) out.add(url.href);
    } catch {
      // Not an address.
    }
  }
  return [...out];
}
