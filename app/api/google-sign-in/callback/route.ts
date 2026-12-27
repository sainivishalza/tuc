import { NextRequest, NextResponse } from "next/server";
import { safeCompare } from "@/lib/adminAuth";
import { inboxSettings } from "@/lib/inbox/store";
import { GOOGLE_COOKIE, GOOGLE_RETURN, readIdToken } from "@/lib/googleSignIn";
import { createPortalSessionToken, PORTAL_COOKIE_NAME } from "@/lib/portalAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export const dynamic = "force-dynamic";

const SITE_URL = "https://theuniquechoice.com";

async function person(request: NextRequest): Promise<{ email: string; name: string } | null> {
  const [state, nonce] = (request.cookies.get(GOOGLE_COOKIE)?.value ?? "").split(".");
  const code = request.nextUrl.searchParams.get("code");
  if (!state || !nonce || !code || !safeCompare(state, request.nextUrl.searchParams.get("state") ?? "")) return null;
  const { google_client_id, google_client_secret } = await inboxSettings();
  if (!google_client_id || !google_client_secret) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ code, client_id: google_client_id, client_secret: google_client_secret, redirect_uri: GOOGLE_RETURN, grant_type: "authorization_code" }), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) return null;
  return readIdToken((await res.json().catch(() => null))?.id_token, google_client_id, nonce);
}

export async function GET(request: NextRequest) {
  const secret = process.env.PORTAL_SESSION_SECRET;
  const who = secret ? await person(request) : null;
  const response = NextResponse.redirect(`${SITE_URL}${who ? "/portal" : "/portal/login?google=failed"}`);
  response.cookies.set(GOOGLE_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  if (!who || !secret) return response;
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("clients").select("id").ilike("email", who.email.replace(/[\\%_]/g, "\\$&")).maybeSingle();
  if (!data) await supabase.from("clients").insert({ email: who.email, name: who.name || who.email });
  response.cookies.set(PORTAL_COOKIE_NAME, createPortalSessionToken(who.email, secret), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return response;
}
