import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, safeCompare } from "@/lib/adminAuth";
import { logChange } from "@/lib/adminLog";
import { inboxSettings } from "@/lib/inbox/store";
import { realHttp, socialSettings, writeSettings } from "@/lib/socialStore";
import { YOUTUBE_COOKIE, youtubeCodeToRefresh } from "@/lib/socialTokens";

export const dynamic = "force-dynamic";

/** Google sends the owner back here. The lasting key is saved locked, and the owner returns to Social agent. */
export async function GET(request: NextRequest) {
  if (!(await isAdminRequest())) return new Response("Not authenticated", { status: 401 });
  const state = request.cookies.get(YOUTUBE_COOKIE)?.value ?? "";
  const code = request.nextUrl.searchParams.get("code");
  let outcome = "failed";
  if (state && code && safeCompare(state, request.nextUrl.searchParams.get("state") ?? "")) {
    const settings = await socialSettings();
    const inbox = await inboxSettings();
    const clientId = settings.youtube_client_id || inbox.google_client_id;
    const clientSecret = settings.youtube_client_secret || inbox.google_client_secret;
    try {
      const refresh = await youtubeCodeToRefresh(code, clientId, clientSecret, realHttp);
      if (!(await writeSettings({ youtube_refresh_token: refresh }))) {
        outcome = "connected";
        await logChange("Connected YouTube for the social agent", "");
      }
    } catch {
      outcome = "failed";
    }
  }
  const response = NextResponse.redirect(`https://theuniquechoice.com/admin/social?youtube=${outcome}`);
  response.cookies.set(YOUTUBE_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
