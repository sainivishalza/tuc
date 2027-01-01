/** One place for the page's script and connection rules. next.config.mjs uses it for public pages; proxy.ts for signed-in ones. */
export function contentSecurityPolicy(supabaseHost, scripts, publicPages = false) {
  // Meta's pixel, which loads on public pages only after a visitor allows it.
  const meta = publicPages ? " https://connect.facebook.net" : "";
  const metaSend = publicPages ? " https://www.facebook.com" : "";
  return [
    "default-src 'self'",
    // plausible.io is the visitor counter, challenges.cloudflare.com the "are you human" box.
    `script-src 'self' ${scripts} https://plausible.io https://challenges.cloudflare.com${meta}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: https://${supabaseHost}${metaSend}`,
    "font-src 'self' data:",
    `connect-src 'self' https://plausible.io https://${supabaseHost} https://challenges.cloudflare.com${metaSend}${meta}`,
    // youtube-nocookie.com only for a video the owner adds to a public page.
    `frame-src https://challenges.cloudflare.com${publicPages ? " https://www.youtube-nocookie.com" : ""}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/**
 * A stricter rule for public pages, tried without blocking anything: no inline scripts. Browsers only report what it
 * would block, to /api/csp-report.
 * @param {string} supabaseHost
 */
export function strictTrialPolicy(supabaseHost) {
  return `${contentSecurityPolicy(supabaseHost, "", true).replace("'self'  ", "'self' ")}; report-uri /api/csp-report`;
}

/** Signed-in areas and private links. Their pages are built per visit, so each script can carry a one-time code. */
export const PRIVATE_AREAS = ["admin", "portal", "supplier-portal", "quote", "review", "alerts", "unsubscribe"];
