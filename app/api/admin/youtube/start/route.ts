import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { inboxSettings } from "@/lib/inbox/store";
import { socialSettings } from "@/lib/socialStore";
import { YOUTUBE_COOKIE, youtubeConnectUrl } from "@/lib/socialTokens";

export const dynamic = "force-dynamic";

/** Sends the owner to Google to let the site upload to their YouTube channel. */
export async function GET() {
  if (!(await isAdminRequest())) return new Response("Not authenticated", { status: 401 });
  const settings = await socialSettings();
  const clientId = settings.youtube_client_id || (await inboxSettings()).google_client_id;
  if (!clientId) return NextResponse.redirect("https://theuniquechoice.com/admin/social?youtube=no-client");
  const state = crypto.randomUUID();
  const response = NextResponse.redirect(youtubeConnectUrl(clientId, state));
  response.cookies.set(YOUTUBE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return response;
}
