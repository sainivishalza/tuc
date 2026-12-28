/** Where a post can go, and the one call each place needs. Kept apart from the database so every call can be tested with a fake network. */

export const PLATFORMS = ["facebook", "instagram", "youtube", "pinterest", "tiktok", "linkedin", "x"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_NAMES: Record<Platform, string> = { facebook: "Facebook Page", instagram: "Instagram", youtube: "YouTube Shorts", pinterest: "Pinterest", tiktok: "TikTok", linkedin: "LinkedIn", x: "X (Twitter)" };
export const isPlatform = (value: unknown): value is Platform => typeof value === "string" && (PLATFORMS as readonly string[]).includes(value);

export type PostKind = "text" | "photo" | "carousel" | "video";

/** What each place can take. A post that does not fit is refused before anything is sent. */
export const ACCEPTS: Record<Platform, PostKind[]> = {
  facebook: ["text", "photo", "carousel", "video"],
  instagram: ["photo", "carousel", "video"],
  youtube: ["video"],
  pinterest: ["photo", "carousel"],
  tiktok: ["video"],
  linkedin: ["text", "photo", "carousel"],
  x: ["text", "photo", "carousel"],
};

export interface PlatformResult {
  ok: boolean;
  id?: string;
  error?: string;
  at?: string;
  stats?: Record<string, number>;
}

export interface PostToSend {
  id: string;
  kind: PostKind;
  body: string;
  title: string;
  link: string;
  media_urls: string[];
  video_url: string;
  captions: Partial<Record<Platform, string>>;
  /** A cover picture for a video, when one was made. */
  cover_url?: string;
}

export interface Keys {
  metaPageToken: string;
  instagramId: string;
  youtubeAccessToken: string;
  youtubePrivacy: "private" | "unlisted" | "public";
  pinterestToken: string;
  pinterestBoardId: string;
  tiktokToken: string;
  linkedinToken: string;
  linkedinOrgId: string;
  xToken: string;
}

export const SITE = "https://theuniquechoice.com";

/** A link on our own site, marked with where the visitor came from, so the site's own visit records can tell which post brought them. */
export function trackedLink(link: string, platform: Platform, postId: string, medium = "social"): string {
  if (!link) return "";
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return "";
  }
  if (url.protocol !== "https:") return "";
  if (url.hostname === "theuniquechoice.com" || url.hostname === "www.theuniquechoice.com") {
    url.searchParams.set("utm_source", platform);
    url.searchParams.set("utm_medium", medium);
    url.searchParams.set("utm_campaign", campaignOf(postId));
  }
  return url.toString();
}

/** The short name a post's visits are counted under. */
export const campaignOf = (postId: string): string => `post-${postId.replace(/-/g, "").slice(0, 8)}`;

/** The words for one place: its own text if one was written, else the shared text, with the link where that place can use it. */
export function captionFor(post: PostToSend, platform: Platform): string {
  const text = (post.captions[platform]?.trim() || post.body.trim());
  const link = trackedLink(post.link, platform, post.id);
  // Instagram and TikTok do not make links in captions clickable.
  if (platform === "instagram" || platform === "tiktok") return link ? `${text}\n\nLink in bio` : text;
  // Facebook and LinkedIn get the link as a card of its own when there is no photo; otherwise it goes in the text.
  if (!link) return text;
  if ((platform === "facebook" || platform === "linkedin") && post.kind === "text") return text;
  return `${text}\n\n${link}`;
}

export type Http = (url: string, init: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array | FormData }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown>; headers?: { get(name: string): string | null } }>;
export type Wait = (ms: number) => Promise<void>;
export type Download = (url: string) => Promise<Uint8Array>;

const GRAPH = "https://graph.facebook.com";

/* eslint-disable @typescript-eslint/no-explicit-any -- each service answers in its own shape; only the fields read below are used */
async function call(http: Http, url: string, init: Parameters<Http>[1], place: string): Promise<any> {
  const res = await http(url, init);
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const why = data?.error?.message ?? data?.message ?? data?.error_description ?? (typeof data?.error === "string" ? data.error : "");
    throw new Error(`${place} did not accept it (HTTP ${res.status})${why ? `: ${String(why).slice(0, 200)}` : ""}`);
  }
  return data;
}

const json = (token: string, body: object) => ({ method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });

function need(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

async function facebook(post: PostToSend, keys: Keys, http: Http): Promise<string> {
  need(keys.metaPageToken, "add the Facebook Page token in Inbox settings");
  const t = keys.metaPageToken;
  const message = captionFor(post, "facebook");
  const link = trackedLink(post.link, "facebook", post.id);
  if (post.kind === "text") return String((await call(http, `${GRAPH}/me/feed`, json(t, link ? { message, link } : { message }), "Facebook")).id ?? "");
  if (post.kind === "photo") return String((await call(http, `${GRAPH}/me/photos`, json(t, { url: post.media_urls[0], message }), "Facebook")).id ?? "");
  if (post.kind === "carousel") {
    const ids: string[] = [];
    for (const url of post.media_urls.slice(0, 10)) ids.push(String((await call(http, `${GRAPH}/me/photos`, json(t, { url, published: false }), "Facebook")).id));
    return String((await call(http, `${GRAPH}/me/feed`, json(t, { message, attached_media: ids.map((media_fbid) => ({ media_fbid })) }), "Facebook")).id ?? "");
  }
  // A Reel: open an upload, let Facebook fetch the file from its address, then publish it.
  const start = await call(http, `${GRAPH}/me/video_reels`, json(t, { upload_phase: "start" }), "Facebook");
  const videoId = String(start.video_id ?? "");
  need(videoId, "Facebook did not open an upload");
  await call(http, `https://rupload.facebook.com/video-upload/v21.0/${videoId}`, { method: "POST", headers: { Authorization: `OAuth ${t}`, file_url: post.video_url } }, "Facebook");
  await call(http, `${GRAPH}/me/video_reels`, json(t, { upload_phase: "finish", video_id: videoId, video_state: "PUBLISHED", description: message }), "Facebook");
  return videoId;
}

async function instagram(post: PostToSend, keys: Keys, http: Http, wait: Wait): Promise<string> {
  need(keys.metaPageToken, "add the Facebook Page token in Inbox settings");
  need(/^\d+$/.test(keys.instagramId), "add the Instagram account ID in Inbox settings");
  const t = keys.metaPageToken;
  const base = `${GRAPH}/${keys.instagramId}`;
  const caption = captionFor(post, "instagram");
  let creation: string;
  if (post.kind === "photo") creation = String((await call(http, `${base}/media`, json(t, { image_url: post.media_urls[0], caption }), "Instagram")).id);
  else if (post.kind === "carousel") {
    const children: string[] = [];
    for (const image_url of post.media_urls.slice(0, 10)) children.push(String((await call(http, `${base}/media`, json(t, { image_url, is_carousel_item: true }), "Instagram")).id));
    creation = String((await call(http, `${base}/media`, json(t, { media_type: "CAROUSEL", children: children.join(","), caption }), "Instagram")).id);
  } else {
    creation = String((await call(http, `${base}/media`, json(t, { media_type: "REELS", video_url: post.video_url, caption, share_to_feed: true, ...(post.cover_url ? { cover_url: post.cover_url } : {}) }), "Instagram")).id);
    // Instagram has to fetch and prepare a video before it can be published.
    for (let i = 0; ; i++) {
      const state = await call(http, `${GRAPH}/${creation}?fields=status_code`, { headers: { Authorization: `Bearer ${t}` } }, "Instagram");
      if (state.status_code === "FINISHED") break;
      if (state.status_code === "ERROR" || state.status_code === "EXPIRED") throw new Error("Instagram could not use the video. Check that its address opens and it is an MP4 under 90 seconds");
      if (i >= 11) throw new Error("Instagram was still preparing the video. Approve it again in a few minutes");
      await wait(10_000);
    }
  }
  return String((await call(http, `${base}/media_publish`, json(t, { creation_id: creation }), "Instagram")).id ?? "");
}

async function youtube(post: PostToSend, keys: Keys, http: Http, download: Download): Promise<string> {
  need(keys.youtubeAccessToken, "connect YouTube in Social agent settings");
  const title = (post.title.trim() || post.body.trim().split("\n")[0]).slice(0, 90);
  const description = captionFor(post, "youtube").slice(0, 4900);
  const meta = { snippet: { title: /#shorts/i.test(title) ? title : `${title.slice(0, 91)} #Shorts`, description, categoryId: "22" }, status: { privacyStatus: keys.youtubePrivacy, selfDeclaredMadeForKids: false } };
  const open = await http("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { method: "POST", headers: { Authorization: `Bearer ${keys.youtubeAccessToken}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/*" }, body: JSON.stringify(meta) });
  const where = open.headers?.get("location");
  if (!open.ok || !where) {
    const data: any = await open.json().catch(() => ({}));
    throw new Error(`YouTube did not accept it (HTTP ${open.status})${data?.error?.message ? `: ${String(data.error.message).slice(0, 200)}` : ""}`);
  }
  const bytes = await download(post.video_url);
  const done = await call(http, where, { method: "PUT", headers: { Authorization: `Bearer ${keys.youtubeAccessToken}`, "Content-Type": "video/*" }, body: bytes }, "YouTube");
  const id = String(done.id ?? "");
  // YouTube takes a cover picture only from channels it has checked by phone, so a refusal here is not a failure.
  if (id && post.cover_url) {
    await download(post.cover_url)
      .then((image) => http(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(id)}`, { method: "POST", headers: { Authorization: `Bearer ${keys.youtubeAccessToken}`, "Content-Type": "image/jpeg" }, body: image }))
      .catch(() => undefined);
  }
  return id;
}

async function pinterest(post: PostToSend, keys: Keys, http: Http): Promise<string> {
  need(keys.pinterestToken, "add the Pinterest token in Social agent settings");
  need(keys.pinterestBoardId, "add the Pinterest board ID in Social agent settings");
  const link = trackedLink(post.link, "pinterest", post.id);
  const text = (post.captions.pinterest?.trim() || post.body.trim()).slice(0, 800);
  const media_source = post.kind === "carousel" && post.media_urls.length > 1
    ? { source_type: "multiple_image_urls", items: post.media_urls.slice(0, 5).map((url) => ({ url })) }
    : { source_type: "image_url", url: post.media_urls[0] };
  const body: Record<string, unknown> = { board_id: keys.pinterestBoardId, title: (post.title.trim() || text.split("\n")[0]).slice(0, 100), description: text, media_source };
  if (link) body.link = link;
  return String((await call(http, "https://api.pinterest.com/v5/pins", json(keys.pinterestToken, body), "Pinterest")).id ?? "");
}

async function tiktok(post: PostToSend, keys: Keys, http: Http): Promise<string> {
  need(keys.tiktokToken, "add the TikTok token in Social agent settings");
  // Until TikTok has checked the app, it only takes posts that just the account owner can see.
  const body = { post_info: { title: captionFor(post, "tiktok").slice(0, 2200), privacy_level: "SELF_ONLY", disable_comment: false }, source_info: { source: "PULL_FROM_URL", video_url: post.video_url } };
  const data = await call(http, "https://open.tiktokapis.com/v2/post/publish/video/init/", json(keys.tiktokToken, body), "TikTok");
  return String(data?.data?.publish_id ?? "");
}

async function linkedin(post: PostToSend, keys: Keys, http: Http): Promise<string> {
  need(keys.linkedinToken, "add the LinkedIn token in Social agent settings");
  need(/^\d+$/.test(keys.linkedinOrgId), "add the LinkedIn company page ID in Social agent settings");
  const link = trackedLink(post.link, "linkedin", post.id);
  const body: Record<string, unknown> = { author: `urn:li:organization:${keys.linkedinOrgId}`, commentary: captionFor(post, "linkedin").slice(0, 2900), visibility: "PUBLIC", distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false };
  if (link && post.kind === "text") body.content = { article: { source: link, title: (post.title.trim() || post.body.split("\n")[0]).slice(0, 200) } };
  const res = await http("https://api.linkedin.com/rest/posts", { method: "POST", headers: { Authorization: `Bearer ${keys.linkedinToken}`, "Content-Type": "application/json", "LinkedIn-Version": "202511", "X-Restli-Protocol-Version": "2.0.0" }, body: JSON.stringify(body) });
  if (!res.ok) {
    const data: any = await res.json().catch(() => ({}));
    throw new Error(`LinkedIn did not accept it (HTTP ${res.status})${data?.message ? `: ${String(data.message).slice(0, 200)}` : ""}`);
  }
  return res.headers?.get("x-restli-id") ?? "";
}
/** A post on X: up to four photos, then the words and the link within 280 characters. X counts any link as 23. */
export function xText(post: PostToSend): string {
  const link = trackedLink(post.link, "x", post.id);
  const words = (post.captions.x?.trim() || post.body.trim()).replace(/\s+\n/g, "\n");
  const room = 280 - (link ? 25 : 0);
  const cut = words.length > room ? `${words.slice(0, room - 1).replace(/\s+\S*$/, "")}…` : words;
  return link ? `${cut}\n\n${link}` : cut;
}

async function xPost(post: PostToSend, keys: Keys, http: Http, download: Download): Promise<string> {
  need(keys.xToken, "add the X keys in Social agent settings");
  const media_ids: string[] = [];
  if (post.kind === "photo" || post.kind === "carousel") {
    for (const url of post.media_urls.slice(0, post.kind === "photo" ? 1 : 4)) {
      const bytes = await download(url);
      const body = new FormData();
      body.append("media", new Blob([new Uint8Array(bytes)]), "photo.jpg");
      body.append("media_category", "tweet_image");
      const up = await call(http, "https://api.x.com/2/media/upload", { method: "POST", headers: { Authorization: `Bearer ${keys.xToken}` }, body }, "X");
      const id = String(up?.data?.id ?? up?.media_id_string ?? "");
      need(id, "X did not take the photo");
      media_ids.push(id);
    }
  }
  const data = await call(http, "https://api.x.com/2/tweets", json(keys.xToken, media_ids.length ? { text: xText(post), media: { media_ids } } : { text: xText(post) }), "X");
  return String(data?.data?.id ?? "");
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Why this post cannot go to this place, or null when it can. */
export function cannotSend(post: PostToSend, platform: Platform): string | null {
  if (!ACCEPTS[platform].includes(post.kind)) return `${PLATFORM_NAMES[platform]} does not take a ${post.kind} post`;
  if ((post.kind === "photo" || post.kind === "carousel") && !post.media_urls.length) return "add a photo";
  if (post.kind === "carousel" && post.media_urls.length < 2) return "a carousel needs at least 2 photos";
  if (post.kind === "video" && !post.video_url) return "add the video address";
  if (post.media_urls.some((u) => !u.startsWith("https://")) || (post.video_url && !post.video_url.startsWith("https://"))) return "photo and video addresses must start with https://";
  if (!post.body.trim() && !post.captions[platform]?.trim()) return "write the post";
  return null;
}

export async function sendTo(platform: Platform, post: PostToSend, keys: Keys, tools: { http: Http; wait: Wait; download: Download }): Promise<string> {
  const problem = cannotSend(post, platform);
  if (problem) throw new Error(problem);
  switch (platform) {
    case "facebook": return facebook(post, keys, tools.http);
    case "instagram": return instagram(post, keys, tools.http, tools.wait);
    case "youtube": return youtube(post, keys, tools.http, tools.download);
    case "pinterest": return pinterest(post, keys, tools.http);
    case "tiktok": return tiktok(post, keys, tools.http);
    case "linkedin": return linkedin(post, keys, tools.http);
    case "x": return xPost(post, keys, tools.http, tools.download);
  }
}

/** Sends to each chosen place that has not taken the post yet. A place that already took it is never sent to again. */
export async function sendPost(post: PostToSend, platforms: Platform[], done: Partial<Record<Platform, PlatformResult>>, isOn: (p: Platform) => boolean, keys: Keys, tools: { http: Http; wait: Wait; download: Download }, now = () => new Date().toISOString()): Promise<Partial<Record<Platform, PlatformResult>>> {
  const results: Partial<Record<Platform, PlatformResult>> = { ...done };
  for (const platform of platforms) {
    if (results[platform]?.ok) continue;
    if (!isOn(platform)) {
      results[platform] = { ok: false, error: `${PLATFORM_NAMES[platform]} is switched off in Social agent settings`, at: now() };
      continue;
    }
    try {
      results[platform] = { ok: true, id: await sendTo(platform, post, keys, tools), at: now() };
    } catch (err) {
      results[platform] = { ok: false, error: err instanceof Error ? err.message : "failed", at: now() };
    }
  }
  return results;
}
