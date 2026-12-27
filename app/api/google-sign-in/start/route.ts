import { NextResponse } from "next/server";
import { inboxSettings } from "@/lib/inbox/store";
import { GOOGLE_COOKIE, googleUrl } from "@/lib/googleSignIn";

export const dynamic = "force-dynamic";

export async function GET() {
  const { google_client_id: id, google_client_secret: secret } = await inboxSettings();
  if (!id || !secret) return NextResponse.redirect("https://theuniquechoice.com/portal/login");
  const state = `${crypto.randomUUID()}.${crypto.randomUUID()}`;
  const response = NextResponse.redirect(googleUrl(id, state));
  response.cookies.set(GOOGLE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return response;
}
