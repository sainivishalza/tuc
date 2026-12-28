/** The social agent's settings and keys, as saved in Admin. Server only. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { seal, unseal } from "@/lib/secretBox";
import { inboxSettings } from "@/lib/inbox/store";
import { PLATFORMS, type Http, type Keys, type Platform } from "@/lib/socialPlatforms";
import { pinterestRefresh, tiktokRefresh, youtubeAccess } from "@/lib/socialTokens";

export interface PlatformSetting {
  on: boolean;
}

export interface SocialSettings {
  platforms: Record<Platform, PlatformSetting>;
  drafts_on: boolean;
  drafts_per_day: number;
  draft_hour: number;
  post_time: string;
  language: "en" | "hi" | "both";
  tone: string;
  hashtags: string;
  banned_words: string;
  approval_whatsapp: string;
  approval_template: string;
  notify_on: boolean;
  comments_on: boolean;
  stats_on: boolean;
  youtube_client_id: string;
  youtube_client_secret: string;
  youtube_refresh_token: string;
  youtube_privacy: "private" | "unlisted" | "public";
  pinterest_app_id: string;
  pinterest_app_secret: string;
  pinterest_token: string;
  pinterest_refresh_token: string;
  pinterest_board_id: string;
  tiktok_client_key: string;
  tiktok_client_secret: string;
  tiktok_token: string;
  tiktok_refresh_token: string;
  linkedin_token: string;
  linkedin_org_id: string;
  last_draft_day: string;
  video_mode: "off" | "github" | "server";
  video_worker_token: string;
  videos_with_drafts: boolean;
  video_seconds: number;
}

export const SECRET_FIELDS = ["youtube_client_secret", "youtube_refresh_token", "pinterest_app_secret", "pinterest_token", "pinterest_refresh_token", "tiktok_client_secret", "tiktok_token", "tiktok_refresh_token", "linkedin_token", "video_worker_token"] as const;
export type SecretField = (typeof SECRET_FIELDS)[number];

/** Everything starts switched off. */
export function readSettings(row: Record<string, unknown> | null | undefined): SocialSettings {
  const r = row ?? {};
  const str = (k: string, fallback = "") => (typeof r[k] === "string" ? (r[k] as string) : fallback);
  const saved = (r.platforms ?? {}) as Record<string, { on?: unknown }>;
  const platforms = Object.fromEntries(PLATFORMS.map((p) => [p, { on: saved[p]?.on === true }])) as Record<Platform, PlatformSetting>;
  const language = str("language", "en");
  const privacy = str("youtube_privacy", "private");
  const secrets = Object.fromEntries(SECRET_FIELDS.map((k) => [k, unseal(r[k])])) as Record<SecretField, string>;
  return {
    platforms,
    drafts_on: r.drafts_on === true,
    drafts_per_day: Math.min(20, Math.max(1, Number(r.drafts_per_day) || 3)),
    draft_hour: Math.min(23, Math.max(0, Number.isFinite(Number(r.draft_hour)) ? Number(r.draft_hour) : 9)),
    post_time: /^\d{1,2}:\d{2}$/.test(str("post_time")) ? str("post_time") : "18:30",
    language: language === "hi" || language === "both" ? language : "en",
    tone: str("tone"),
    hashtags: str("hashtags"),
    banned_words: str("banned_words"),
    approval_whatsapp: str("approval_whatsapp"),
    approval_template: str("approval_template"),
    notify_on: r.notify_on === true,
    comments_on: r.comments_on === true,
    stats_on: r.stats_on === true,
    youtube_client_id: str("youtube_client_id"),
    youtube_privacy: privacy === "public" || privacy === "unlisted" ? privacy : "private",
    pinterest_app_id: str("pinterest_app_id"),
    pinterest_board_id: str("pinterest_board_id"),
    tiktok_client_key: str("tiktok_client_key"),
    linkedin_org_id: str("linkedin_org_id"),
    last_draft_day: str("last_draft_day"),
    video_mode: r.video_mode === "github" || r.video_mode === "server" ? (r.video_mode as "github" | "server") : "off",
    videos_with_drafts: r.videos_with_drafts === true,
    video_seconds: Math.min(6, Math.max(2, Number(r.video_seconds) || 3)),
    ...secrets,
  };
}

export async function socialSettings(): Promise<SocialSettings> {
  const { data } = await getSupabaseAdminClient().from("social_settings").select("*").eq("id", "default").maybeSingle();
  return readSettings(data);
}

/** Writes the given fields. Secret fields are stored locked. */
export async function writeSettings(patch: Partial<Record<string, unknown>>): Promise<string | null> {
  const row = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, (SECRET_FIELDS as readonly string[]).includes(k) && typeof v === "string" ? seal(v) : v]));
  const { error } = await getSupabaseAdminClient().from("social_settings").upsert({ id: "default", ...row, updated_at: new Date().toISOString() });
  return error?.message ?? null;
}

export const realHttp: Http = async (url, init) => {
  const res = await fetch(url, { ...init, body: init.body as BodyInit | undefined, signal: AbortSignal.timeout(120_000) });
  return { ok: res.ok, status: res.status, json: () => res.json(), headers: res.headers };
};

export const realWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const MAX_VIDEO = 200 * 1024 * 1024;
export async function realDownload(url: string): Promise<Uint8Array> {
  if (!url.startsWith("https://")) throw new Error("the video address must start with https://");
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`the video could not be fetched (HTTP ${res.status})`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_VIDEO) throw new Error("the video is bigger than 200 MB");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_VIDEO) throw new Error("the video is bigger than 200 MB");
  return bytes;
}

/** The keys for this round. Short-lived keys are made fresh, and a new lasting key is saved when a service gives one. */
export async function keysFor(settings: SocialSettings, needed: Set<Platform>, http: Http = realHttp): Promise<{ keys: Keys; problems: Partial<Record<Platform, string>> }> {
  const inbox = await inboxSettings();
  const problems: Partial<Record<Platform, string>> = {};
  const keys: Keys = { metaPageToken: inbox.meta_page_token, instagramId: inbox.instagram_id, youtubeAccessToken: "", youtubePrivacy: settings.youtube_privacy, pinterestToken: settings.pinterest_token, pinterestBoardId: settings.pinterest_board_id, tiktokToken: settings.tiktok_token, linkedinToken: settings.linkedin_token, linkedinOrgId: settings.linkedin_org_id };
  const clientId = settings.youtube_client_id || inbox.google_client_id;
  const clientSecret = settings.youtube_client_secret || inbox.google_client_secret;
  const attempt = async (p: Platform, work: () => Promise<void>) => {
    if (!needed.has(p)) return;
    try {
      await work();
    } catch (err) {
      problems[p] = err instanceof Error ? err.message : "the saved key did not work";
    }
  };
  await attempt("youtube", async () => {
    keys.youtubeAccessToken = await youtubeAccess(clientId, clientSecret, settings.youtube_refresh_token, http);
  });
  await attempt("pinterest", async () => {
    const fresh = await pinterestRefresh(settings.pinterest_app_id, settings.pinterest_app_secret, settings.pinterest_refresh_token, http);
    if (fresh?.access) {
      keys.pinterestToken = fresh.access;
      await writeSettings({ pinterest_token: fresh.access, pinterest_refresh_token: fresh.refresh });
    }
  });
  await attempt("tiktok", async () => {
    const fresh = await tiktokRefresh(settings.tiktok_client_key, settings.tiktok_client_secret, settings.tiktok_refresh_token, http);
    if (fresh?.access) {
      keys.tiktokToken = fresh.access;
      await writeSettings({ tiktok_token: fresh.access, tiktok_refresh_token: fresh.refresh });
    }
  });
  return { keys, problems };
}
