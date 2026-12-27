import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, adminSecret, verifySessionToken, verifyStaffToken } from "@/lib/adminAuth";
import { contentSecurityPolicy, PRIVATE_AREAS } from "@/lib/csp.mjs";
import { staffMayOpen } from "@/lib/staffAccess";
import { findRedirect } from "@/lib/redirects";
import { isUnknownAddress } from "@/lib/topFolders";
import { REFERRAL_COOKIE, isReferralCode } from "@/lib/clientLinks.shared";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PRIVATE_AREAS.includes(pathname.split("/")[1])) return privateArea(request);

  const target = await findRedirect(pathname);
  // An address no page can match: Next then answers with the full 404 page.
  if (!target && isUnknownAddress(pathname)) return NextResponse.rewrite(new URL("/en/unknown-address", request.url));
  const response = target ? NextResponse.redirect(new URL(target, request.url), 308) : NextResponse.next();
  const ref = request.nextUrl.searchParams.get("ref");
  if (isReferralCode(ref)) response.cookies.set(REFERRAL_COOKIE, ref, { maxAge: 30 * 86_400, sameSite: "lax", secure: true, httpOnly: true, path: "/" });
  return response;
}

/** A new one-time code on every visit: only scripts the server itself put in the page will run. */
function privateArea(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const staff = staffMayOpen(pathname) && verifyStaffToken(token, adminSecret());
    if (!staff && !verifySessionToken(token, adminSecret())) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://invalid.supabase.co").hostname;
  // 'unsafe-eval' only while developing, which React's tools need.
  const csp = contentSecurityPolicy(supabaseHost, `'nonce-${nonce}'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`);
  const headers = new Headers(request.headers);
  // Next reads the code from here and puts it on its own scripts.
  headers.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Admin for sign-in; other pages for redirects. Files, the API and Next's own assets are left alone.
  matcher: ["/admin/:path*", "/portal/:path*", "/supplier-portal/:path*", "/quote/:path*", "/review/:path*", "/alerts/:path*", "/unsubscribe/:path*", "/((?!api|_next|.*\\..*).*)"],
};
