import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, verifySessionToken, verifyStaffToken } from "@/lib/adminAuth";
import { staffMayOpen } from "@/lib/staffAccess";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
  matcher: ["/admin/:path*"],
};
