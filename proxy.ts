import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, verifySessionToken, verifyStaffToken } from "@/lib/adminAuth";
import { staffMayOpen } from "@/lib/staffAccess";
import { findRedirect } from "@/lib/redirects";
import { isUnknownAddress } from "@/lib/topFolders";
import { REFERRAL_COOKIE, isReferralCode } from "@/lib/clientLinks.shared";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith("/admin")) {
    const target = await findRedirect(pathname);
    // An address no page can match: Next then answers with the full 404 page.
    if (!target && isUnknownAddress(pathname)) return NextResponse.rewrite(new URL("/en/unknown-address", request.url));
    const response = target ? NextResponse.redirect(new URL(target, request.url), 308) : NextResponse.next();
    const ref = request.nextUrl.searchParams.get("ref");
    if (isReferralCode(ref)) response.cookies.set(REFERRAL_COOKIE, ref, { maxAge: 30 * 86_400, sameSite: "lax", secure: true, httpOnly: true, path: "/" });
    return response;
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const staff = staffMayOpen(pathname) && verifyStaffToken(token, process.env.ADMIN_SESSION_SECRET);
    if (!staff && !verifySessionToken(token, process.env.ADMIN_SESSION_SECRET)) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // Admin for sign-in; other pages for redirects. Files, the API and Next's own assets are left alone.
  matcher: ["/admin/:path*", "/((?!api|_next|.*\\..*).*)"],
};
