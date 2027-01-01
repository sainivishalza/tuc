import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { flagOn } from "@/lib/flagStore";
import { gscSettings } from "@/lib/gscStore";
import { GSC_COOKIE, gscSignInUrl } from "@/lib/gsc";

export const dynamic = "force-dynamic";
const BACK = "https://theuniquechoice.com/admin/seo";

export async function GET() {
  if (!(await isAdminRequest())) return NextResponse.redirect("https://theuniquechoice.com/admin/login");
  const { clientId } = await gscSettings();
  if (!(await flagOn("searchConsole")) || !clientId) return NextResponse.redirect(BACK);
  const state = crypto.randomUUID();
  const response = NextResponse.redirect(gscSignInUrl(clientId, state));
  // lax: the cookie must come back when Google sends the owner here again.
  response.cookies.set(GSC_COOKIE, state, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/gsc", maxAge: 600 });
  return response;
}
