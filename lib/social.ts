/** Planned posts for Facebook, Instagram, YouTube, Pinterest, TikTok and LinkedIn. A post goes out once, after approval, only while the switch is on and only to the places switched on in Social agent. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { flagOn } from "@/lib/flagStore";
import { cannotSend, isPlatform, sendPost, type Platform, type PlatformResult, type PostKind, type PostToSend } from "@/lib/socialPlatforms";
import { keysFor, realDownload, realHttp, realWait, socialSettings } from "@/lib/socialStore";
import { alertKeyProblem } from "@/lib/socialAlerts";
import { looksLikeKeyProblem, postsOnDay } from "@/lib/socialIdeas";

export interface SocialPost {
  id: string;
  body: string;
  title: string;
  kind: PostKind;
  image_url: string;
  media_urls: string[];
  video_url: string;
  link: string;
  captions: Partial<Record<Platform, string>>;
  platforms: Platform[];
  product_id: string | null;
  post_at: string;
  status: "draft" | "approved" | "posting" | "posted" | "failed" | "rejected";
  problem: string;
  results: Partial<Record<Platform, PlatformResult>>;
  made_by: "admin" | "agent";
  reject_reason: string;
  site_visits: number;
  site_actions: number;
  created_at: string;
  hook: string;
  hook_score: number;
  /** Risky claims found in the words; the post cannot be approved without the owner's knowing yes. */
  risk: string;
  cover_url: string;
  rewrite_of: string | null;
  rewritten: boolean;
  viral_notified: boolean;
  idea: string;
  variant: string;
  ab_group: string | null;
}

/** A row as stored, made safe to read: older posts had only one photo and two tick boxes. */
/* eslint-disable @typescript-eslint/no-explicit-any -- a database row */
export function readPost(row: any): SocialPost {
  const media = Array.isArray(row.media_urls) ? row.media_urls.filter((u: unknown) => typeof u === "string" && u) : [];
  const older = [row.to_facebook && "facebook", row.to_instagram && "instagram"].filter(Boolean);
  const platforms = (Array.isArray(row.platforms) && row.platforms.length ? row.platforms : older).filter(isPlatform);
  const image = typeof row.image_url === "string" ? row.image_url : "";
  return {
    id: String(row.id),
    body: String(row.body ?? ""),
    title: String(row.title ?? ""),
    kind: ["text", "photo", "carousel", "video"].includes(row.kind) ? row.kind : image ? "photo" : "text",
    image_url: image,
    media_urls: media.length ? media : image ? [image] : [],
    video_url: String(row.video_url ?? ""),
    link: String(row.link ?? ""),
    captions: row.captions && typeof row.captions === "object" ? row.captions : {},
    platforms,
    product_id: row.product_id ?? null,
    post_at: String(row.post_at),
    status: row.status,
    problem: String(row.problem ?? ""),
    results: row.results && typeof row.results === "object" ? row.results : {},
    made_by: row.made_by === "agent" ? "agent" : "admin",
    reject_reason: String(row.reject_reason ?? ""),
    site_visits: Number(row.site_visits ?? 0),
    site_actions: Number(row.site_actions ?? 0),
    created_at: String(row.created_at ?? row.post_at),
    hook: String(row.hook ?? ""),
    hook_score: Number(row.hook_score ?? 0),
    risk: String(row.risk ?? ""),
    cover_url: String(row.cover_url ?? ""),
    rewrite_of: row.rewrite_of ?? null,
    rewritten: row.rewritten === true,
    viral_notified: row.viral_notified === true,
    idea: typeof row.idea === "string" ? row.idea : "",
    variant: typeof row.variant === "string" ? row.variant : "",
    ab_group: typeof row.ab_group === "string" ? row.ab_group : null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const toSend = (p: SocialPost): PostToSend => ({ id: p.id, kind: p.kind, body: p.body, title: p.title, link: p.link, media_urls: p.media_urls, video_url: p.video_url, captions: p.captions, cover_url: p.cover_url || undefined });

/** Why a saved post cannot be approved as it is, or null. The same checks as the owner's own Approve. */
export function approvalProblem(p: SocialPost): string | null {
  if (!p.body.trim()) return "The post has no words.";
  if (!p.platforms.length) return "No place is chosen for this post.";
  if (p.link && !p.link.startsWith("https://")) return "The link must start with https://.";
  for (const pl of p.platforms) {
    const problem = cannotSend(toSend(p), pl);
    if (problem) return `${pl}: ${problem}.`;
  }
  return null;
}

const TAKEN = "taken ";
const STUCK_AFTER = 30 * 60_000;

/** A round that was cut off (a restart, a time limit) leaves its post "going out". After half an hour it is handed back to the owner to check. */
export async function releaseStuckPosts(now = Date.now()): Promise<void> {
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_posts").select("id, problem").eq("status", "posting").limit(20);
  for (const row of data ?? []) {
    const taken = Date.parse(String(row.problem ?? "").replace(TAKEN, ""));
    if (now - taken < STUCK_AFTER) continue;
    await supabase.from("social_posts").update({ status: "failed", problem: "Posting stopped half way. Look at each place before approving again, so nothing goes out twice." }).eq("id", row.id).eq("status", "posting");
  }
}

export async function runSocialPosts(): Promise<number> {
  if (!(await flagOn("socialPosts"))) return 0;
  const supabase = getSupabaseAdminClient();
  await releaseStuckPosts();
  const { data } = await supabase.from("social_posts").select("*").eq("status", "approved").lte("post_at", new Date().toISOString()).order("post_at").limit(3);
  const posts = (data ?? []).map(readPost);
  if (!posts.length) return 0;
  const settings = await socialSettings();
  const { keys, problems: keyProblems } = await keysFor(settings, new Set(posts.flatMap((p) => p.platforms)));
  // At most a few posts a day on each place, so the accounts never look like spam.
  const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const { data: todayRows } = await supabase.from("social_posts").select("post_at, results").eq("status", "posted").gte("post_at", new Date(Date.now() - 2 * 86_400_000).toISOString()).limit(200);
  const today = postsOnDay((todayRows ?? []) as { post_at: string; results: Record<string, { ok?: boolean; at?: string }> }[], day);
  let sent = 0;
  for (const post of posts) {
    if (post.platforms.some((p) => (today[p] ?? 0) >= settings.daily_limit)) {
      await supabase.from("social_posts").update({ post_at: new Date(Date.parse(post.post_at) + 86_400_000).toISOString(), problem: `Moved to the next day: the limit of ${settings.daily_limit} posts a day on one place was reached.` }).eq("id", post.id).eq("status", "approved");
      continue;
    }
    // Taken first, so a second run cannot post it again.
    const { data: taken } = await supabase.from("social_posts").update({ status: "posting", problem: `${TAKEN}${new Date().toISOString()}` }).eq("id", post.id).eq("status", "approved").select("id");
    if (!taken?.length) continue;
    const results = await sendPost(toSend(post), post.platforms, post.results, (p) => settings.platforms[p].on && !keyProblems[p], keys, { http: realHttp, wait: realWait, download: realDownload });
    // A key that did not work says so, in place of "switched off".
    for (const p of post.platforms) if (!results[p]?.ok && keyProblems[p] && settings.platforms[p].on) results[p] = { ok: false, error: keyProblems[p], at: new Date().toISOString() };
    const failed = post.platforms.filter((p) => !results[p]?.ok);
    const problem = failed.map((p) => `${p}: ${results[p]?.error ?? "failed"}`).join(". ").slice(0, 500);
    await supabase.from("social_posts").update({ status: failed.length || !post.platforms.length ? "failed" : "posted", problem: post.platforms.length ? problem : "No place was chosen", results }).eq("id", post.id);
    if (!failed.length && post.platforms.length) sent++;
    for (const p of post.platforms) if (results[p]?.ok) today[p] = (today[p] ?? 0) + 1;
    // A key that stopped working: the owner hears once a day on WhatsApp, when he switched that on.
    for (const p of failed) {
      const why = results[p]?.error ?? "";
      if (looksLikeKeyProblem(why)) await alertKeyProblem(settings, p, why).catch(() => undefined);
    }
  }
  return sent;
}
