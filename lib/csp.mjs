/** One place for the page's script and connection rules. next.config.mjs uses it for public pages; proxy.ts for signed-in ones. */
export function contentSecurityPolicy(supabaseHost, scripts) {
  return [
    "default-src 'self'",
    // plausible.io is the visitor counter, challenges.cloudflare.com the "are you human" box.
    `script-src 'self' ${scripts} https://plausible.io https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: https://${supabaseHost}`,
    "font-src 'self' data:",
    `connect-src 'self' https://plausible.io https://${supabaseHost} https://challenges.cloudflare.com`,
    "frame-src https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/** Signed-in areas and private links. Their pages are built per visit, so each script can carry a one-time code. */
export const PRIVATE_AREAS = ["admin", "portal", "supplier-portal", "quote", "review", "alerts", "unsubscribe"];
