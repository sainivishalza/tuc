import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, safeCompare } from "@/lib/adminAuth";
import { flagOn } from "@/lib/flagStore";
import { connectGsc } from "@/lib/gscStore";
import { GSC_COOKIE } from "@/lib/gsc";

export const dynamic = "force-dynamic";

/** Google's return: only for a signed-in owner, with the one-time state set by the connect step. */
export async function GET(request: NextRequest) {
  const state = request.cookies.get(GSC_COOKIE)?.value ?? "";
  const code = request.nextUrl.searchParams.get("code");
  const ok = (await isAdminRequest()) && Boolean(state && code && safeCompare(state, request.nextUrl.searchParams.get("state") ?? "")) && (await flagOn("searchConsole")) && (await connectGsc(code!));
  const response = NextResponse.redirect(`https://theuniquechoice.com/admin/seo?google=${ok ? "connected" : "failed"}`);
  response.cookies.set(GSC_COOKIE, "", { path: "/api/admin/gsc", maxAge: 0 });
  return response;
}
