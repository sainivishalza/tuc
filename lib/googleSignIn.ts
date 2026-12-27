/** Sign in with Google for clients. Google is asked only for the email address and name. */
export const GOOGLE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-google_state" : "google_state";
export const GOOGLE_RETURN = "https://theuniquechoice.com/api/google-sign-in/callback";

export function googleUrl(clientId: string, state: string): string {
  const [stateKey, nonce] = state.split(".");
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: clientId, redirect_uri: GOOGLE_RETURN, response_type: "code", scope: "openid email profile", state: stateKey, nonce, prompt: "select_account" })}`;
}

/** The token comes straight from Google over HTTPS, so its content is checked and not its signature. */
export function readIdToken(token: unknown, clientId: string, nonce: string, now = Date.now()): { email: string; name: string } | null {
  if (typeof token !== "string") return null;
  try {
    const c = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    const fromGoogle = c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com";
    if (!fromGoogle || c.aud !== clientId || !nonce || c.nonce !== nonce || Number(c.exp) * 1000 < now || c.email_verified !== true || typeof c.email !== "string" || !c.email) return null;
    return { email: c.email.toLowerCase(), name: String(c.name ?? "").slice(0, 100) };
  } catch {
    return null;
  }
}
