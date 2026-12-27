import { loginDoor } from "@/lib/loginLink";
import { createPortalSessionToken, PORTAL_COOKIE_NAME, verifyLoginLinkToken } from "@/lib/portalAuth";

export const dynamic = "force-dynamic";

export const { GET, POST } = loginDoor({
  home: "/portal",
  cookie: PORTAL_COOKIE_NAME,
  secret: () => process.env.PORTAL_SESSION_SECRET,
  read: verifyLoginLinkToken,
  session: createPortalSessionToken,
});
