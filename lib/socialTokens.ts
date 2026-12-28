/** Short-lived keys for YouTube, Pinterest and TikTok, made fresh from the long-lived ones saved in Admin. */
import type { Http } from "@/lib/socialPlatforms";

export const YOUTUBE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-youtube_state" : "youtube_state";
export const YOUTUBE_RETURN = "https://theuniquechoice.com/api/admin/youtube/callback";
export const YOUTUBE_SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";

export function youtubeConnectUrl(clientId: string, state: string): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: clientId, redirect_uri: YOUTUBE_RETURN, response_type: "code", scope: YOUTUBE_SCOPES, access_type: "offline", prompt: "consent", state, include_granted_scopes: "true" })}`;
}

const form = (fields: Record<string, string>, headers: Record<string, string> = {}) => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers }, body: new URLSearchParams(fields).toString() });

/* eslint-disable @typescript-eslint/no-explicit-any -- token answers are read field by field */
async function read(http: Http, url: string, init: Parameters<Http>[1], place: string): Promise<any> {
  const res = await http(url, init);
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${place} refused the saved key (HTTP ${res.status})${data?.error_description || data?.message ? `: ${String(data.error_description ?? data.message).slice(0, 160)}` : ""}. Connect it again in Social agent settings`);
  return data;
}

export async function youtubeCodeToRefresh(code: string, clientId: string, clientSecret: string, http: Http): Promise<string> {
  const data = await read(http, "https://oauth2.googleapis.com/token", form({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: YOUTUBE_RETURN, grant_type: "authorization_code" }), "Google");
  if (typeof data.refresh_token !== "string" || !data.refresh_token) throw new Error("Google gave no lasting key. Remove the site's access in your Google account and connect again");
  return data.refresh_token;
}

export async function youtubeAccess(clientId: string, clientSecret: string, refresh: string, http: Http): Promise<string> {
  if (!clientId || !clientSecret || !refresh) return "";
  const data = await read(http, "https://oauth2.googleapis.com/token", form({ client_id: clientId, client_secret: clientSecret, refresh_token: refresh, grant_type: "refresh_token" }), "Google");
  return String(data.access_token ?? "");
}

/** A fresh Pinterest key, and the new lasting key when Pinterest gives one. */
export async function pinterestRefresh(appId: string, appSecret: string, refresh: string, http: Http): Promise<{ access: string; refresh: string } | null> {
  if (!appId || !appSecret || !refresh) return null;
  const data = await read(http, "https://api.pinterest.com/v5/oauth/token", form({ grant_type: "refresh_token", refresh_token: refresh }, { Authorization: `Basic ${Buffer.from(`${appId}:${appSecret}`).toString("base64")}` }), "Pinterest");
  return { access: String(data.access_token ?? ""), refresh: String(data.refresh_token ?? refresh) };
}

export async function tiktokRefresh(clientKey: string, clientSecret: string, refresh: string, http: Http): Promise<{ access: string; refresh: string } | null> {
  if (!clientKey || !clientSecret || !refresh) return null;
  const data = await read(http, "https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: clientKey, client_secret: clientSecret, grant_type: "refresh_token", refresh_token: refresh }), "TikTok");
  return { access: String(data.access_token ?? ""), refresh: String(data.refresh_token ?? refresh) };
}
/** A fresh X key. X replaces the lasting key too, so both are returned. */
export async function xRefresh(clientId: string, clientSecret: string, refresh: string, http: Http): Promise<{ access: string; refresh: string } | null> {
  if (!clientId || !refresh) return null;
  const headers: Record<string, string> = clientSecret ? { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}` } : {};
  const data = await read(http, "https://api.x.com/2/oauth2/token", form({ grant_type: "refresh_token", refresh_token: refresh, client_id: clientId }, headers), "X");
  return { access: String(data.access_token ?? ""), refresh: String(data.refresh_token ?? refresh) };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
