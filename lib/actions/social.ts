"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { randomUUID } from "node:crypto";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { askAi } from "@/lib/ai/store";
import { logChange } from "@/lib/adminLog";
import { getFlags } from "@/lib/flagStore";
import { inboxSettings } from "@/lib/inbox/store";
import { getPublicProductById, getPublicProducts } from "@/lib/actions/supplierProducts";
import { readPost, type SocialPost } from "@/lib/social";
import { cannotSend, isPlatform, PLATFORMS, SITE, type Platform, type PostKind } from "@/lib/socialPlatforms";
import { draftMessages, kindFor, parseDraft, platformsFor } from "@/lib/socialDrafts";
import { commentReplyRequest } from "@/lib/socialComments";
import { riskyClaims } from "@/lib/socialSmart";
import { bestPosts } from "@/lib/socialStats";
import { draftCommentReplies, makeDrafts, notifyOwner } from "@/lib/socialAgent";
import { queueVideoForPost, recentVideoJobs, serverCanMakeVideos } from "@/lib/socialVideo";
import { keysFor, PIXEL_TAG, realHttp, SECRET_FIELDS, socialSettings, writeSettings, type SocialSettings } from "@/lib/socialStore";
import { abWinners, adCandidate, auditByKind, bestHour, IDEA_KINDS, parseFestivals, productsThatSell, weakPlatforms, type IdeaKind } from "@/lib/socialIdeas";
import { commentQuestions, findInfluencers, recentResults, runIdeas, runWeeklyReport } from "@/lib/socialMore";
import { VIDEO_BUCKET } from "@/lib/socialVideo";

const revalidate = () => {
  revalidatePath("/admin/posts");
  revalidatePath("/admin/social");
};

export async function getPosts(): Promise<{ posts: SocialPost[]; products: { id: string; title: string }[]; on: Record<Platform, boolean> }> {
  await requireAdminAction();
  const [{ data }, products, settings] = await Promise.all([getSupabaseAdminClient().from("social_posts").select("*").order("post_at", { ascending: false }).limit(100), getPublicProducts(), socialSettings()]);
  return { posts: (data ?? []).map(readPost), products: products.map((p) => ({ id: p.id, title: p.title })), on: Object.fromEntries(PLATFORMS.map((p) => [p, settings.platforms[p].on])) as Record<Platform, boolean> };
}

export interface PostDraft {
  body: string;
  title: string;
  kind: PostKind;
  media_urls: string[];
  link: string;
  product_id: string;
  captions: Partial<Record<Platform, string>>;
}

/** A draft for one product, written for each place switched on. Nothing is saved until the owner saves it. */
export async function draftPost(productId: string): Promise<PostDraft | null> {
  await requireAdminAction();
  const p = await getPublicProductById(productId);
  if (!p) return null;
  const settings = await socialSettings();
  const kind = kindFor(p);
  const chosen = platformsFor(kind, (pl) => settings.platforms[pl].on);
  const places = chosen.length ? chosen : (["facebook", "instagram"] as Platform[]);
  const answer = await askAi(draftMessages(p, settings, places, []), { timeoutMs: 45_000 });
  const draft = answer ? parseDraft(answer.text, places, settings.banned_words) : null;
  return { body: draft?.body ?? p.title, title: draft?.title || p.title.slice(0, 100), kind, media_urls: p.image_urls.slice(0, 10), link: `${SITE}/en/products/${p.id}`, product_id: p.id, captions: draft?.captions ?? {} };
}

export interface PostInput {
  body: string;
  title: string;
  kind: PostKind;
  media_urls: string[];
  video_url: string;
  link: string;
  product_id: string | null;
  captions: Partial<Record<Platform, string>>;
  platforms: Platform[];
  post_at: string;
}

function cleanInput(input: PostInput): { row?: Record<string, unknown>; error?: string } {
  const at = new Date(input.post_at);
  const platforms = [...new Set((input.platforms ?? []).filter(isPlatform))];
  const kind: PostKind = ["text", "photo", "carousel", "video"].includes(input.kind) ? input.kind : "photo";
  const media_urls = (input.media_urls ?? []).map((u) => String(u).trim()).filter(Boolean).slice(0, 10);
  const captions = Object.fromEntries(Object.entries(input.captions ?? {}).filter(([k, v]) => isPlatform(k) && typeof v === "string" && v.trim()).map(([k, v]) => [k, String(v).trim().slice(0, 2200)]));
  const link = String(input.link ?? "").trim();
  const row = { body: String(input.body ?? "").trim().slice(0, 2200), title: String(input.title ?? "").trim().slice(0, 100), kind, media_urls, image_url: media_urls[0] ?? "", video_url: String(input.video_url ?? "").trim(), link, product_id: input.product_id || null, captions, platforms, to_facebook: platforms.includes("facebook"), to_instagram: platforms.includes("instagram"), post_at: Number.isNaN(at.getTime()) ? "" : at.toISOString() };
  if (!row.body) return { error: "Write the post." };
  if (Number.isNaN(at.getTime())) return { error: "Choose when to post it." };
  if (!platforms.length) return { error: "Choose at least one place." };
  if (link && !link.startsWith("https://")) return { error: "The link must start with https://." };
  for (const p of platforms) {
    const problem = cannotSend({ id: "check", ...row, captions }, p);
    if (problem) return { error: `${p}: ${problem}.` };
  }
  return { row };
}

/** Risky claims in a post's words. Numbers are checked against the product's own details when it has a product. */
async function riskOf(row: Record<string, unknown>): Promise<string> {
  const words = [row.body, row.title, ...Object.values((row.captions ?? {}) as Record<string, string>)].map(String).join("\n");
  const product = row.product_id ? await getPublicProductById(String(row.product_id)) : null;
  const facts = product ? [product.title, product.description ?? "", product.moq ?? "", product.lead_time ?? ""].join(" ") : words;
  return riskyClaims(words, facts).join(", ");
}

export async function savePost(id: string | null, input: PostInput, approve: boolean, acceptRisk = false): Promise<{ error?: string; risk?: string; id?: string }> {
  await requireAdminAction();
  const { row, error: invalid } = cleanInput(input);
  if (!row) return { error: invalid };
  const table = getSupabaseAdminClient().from("social_posts");
  const risk = await riskOf(row);
  // A risky claim holds the post as a draft unless the owner approves it knowing what it says.
  const held = approve && risk && !acceptRisk;
  const values = { ...row, risk, status: approve && !held ? "approved" : "draft", problem: "", reject_reason: "" };
  // A post that is going out or has gone out is never changed.
  const { data: changed, error } = id ? await table.update(values).eq("id", id).in("status", ["draft", "approved", "failed", "rejected"]).select("id") : await table.insert(values).select("id");
  if (error) return { error: error.message };
  if (!changed?.length) return { error: "This post has started to go out or was removed, so nothing was changed." };
  revalidate();
  const savedId = String(changed[0].id);
  if (held) return { error: `Saved as a draft and held: it has ${risk}. Change the words, or approve it again knowing this.`, risk, id: savedId };
  if (approve) await logChange(risk ? "Approved a social post with a risky claim" : "Approved a social post", `${row.platforms}: ${String(row.body).slice(0, 80)}${risk ? ` (${risk})` : ""}`);
  return { id: savedId };
}

/** Approves a saved draft as it is, after the same checks as saving. */
export async function approvePost(id: string, acceptRisk = false): Promise<{ error?: string; risk?: string }> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("social_posts").select("*").eq("id", id).maybeSingle();
  if (!data) return { error: "Not found." };
  const post = readPost(data);
  if (!["draft", "failed", "rejected"].includes(post.status)) return { error: "This post is already approved or has gone out." };
  // A place that already took it keeps its result, so a failed post goes only to the places that did not take it.
  const { error: invalid } = cleanInput({ ...post, captions: post.captions });
  if (invalid) return { error: invalid };
  if (post.risk && !acceptRisk) return { error: `Held: this draft has ${post.risk}. Change the words, or approve it knowing this.`, risk: post.risk };
  const { data: changed, error } = await getSupabaseAdminClient().from("social_posts").update({ status: "approved", problem: "", reject_reason: "" }).eq("id", id).in("status", ["draft", "failed", "rejected"]).select("id");
  if (error) return { error: error.message };
  if (!changed?.length) return { error: "This post has already changed. Look at it again." };
  await logChange(post.risk ? "Approved a social post with a risky claim" : "Approved a social post", `${post.body.slice(0, 80)}${post.risk ? ` (${post.risk})` : ""}`);
  revalidate();
  return {};
}

/** The reason is kept, and the agent avoids it in later drafts. */
export async function rejectPost(id: string, reason: string): Promise<{ error?: string }> {
  await requireAdminAction();
  const { error } = await getSupabaseAdminClient().from("social_posts").update({ status: "rejected", reject_reason: reason.trim().slice(0, 300) }).eq("id", id).in("status", ["draft", "approved", "failed"]);
  if (error) return { error: error.message };
  revalidate();
  return {};
}

export async function deletePost(id: string): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("social_posts").delete().eq("id", id).neq("status", "posting");
  revalidate();
}

export interface SocialAdminView {
  settings: Omit<SocialSettings, (typeof SECRET_FIELDS)[number]> & { video_worker_saved: boolean };
  saved: Record<(typeof SECRET_FIELDS)[number], boolean>;
  meta: { pageToken: boolean; instagramId: boolean; whatsapp: boolean; googleSignIn: boolean };
  postsSwitchOn: boolean;
  comments: { id: string; platform: string; author: string; body: string; urgent: boolean; reply_draft: string; status: string; created_at: string }[];
  best: { id: string; title: string; body: string; site_visits: number; platforms: Platform[] }[];
  videos: { id: string; status: string; title: string; video_url: string; error: string; made_post_id: string | null; created_at: string; cover_url: string; extras: Record<string, string> }[];
  results: {
    kinds: { kind: PostKind; posts: number; visits: number; engagement: number }[];
    products: { product_id: string; title: string; visits: number; actions: number }[];
    weak: Platform[];
    ad: { id: string; title: string; site_visits: number; actions: number } | null;
    ab: { winner: string; loser: string; hook: string }[];
    hours: Partial<Record<Platform, number>>;
    followers: { day: string; platform: string; followers: number }[];
    totalActions: number;
  };
  commentQuestions: { question: string; times: number }[];
  influencers: { id: string; name: string; url: string; platform: string; about: string; status: string }[];
  photos: { id: string; image_url: string; customer_name: string; caption: string; permission: boolean; on_bio: boolean; posted_post_id: string | null }[];
  festivalCount: number;
  ideaKinds: readonly IdeaKind[];
}

export async function getSocialAdmin(): Promise<SocialAdminView> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const [settings, inbox, flags, { data: comments }, { data: posted }] = await Promise.all([
    socialSettings(),
    inboxSettings(),
    getFlags(),
    supabase.from("social_comments").select("id, platform, author, body, urgent, reply_draft, status, created_at").in("status", ["new", "drafted"]).order("urgent", { ascending: false }).order("created_at", { ascending: false }).limit(100),
    supabase.from("social_posts").select("*").eq("status", "posted").gte("post_at", new Date(Date.now() - 30 * 86_400_000).toISOString()).limit(200),
  ]);
  const [{ results: month }, questions, { data: influencers }, { data: photos }, { data: followers }] = await Promise.all([
    recentResults(60),
    commentQuestions().catch(() => []),
    supabase.from("social_influencers").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("social_customer_photos").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("social_followers").select("day, platform, followers").order("day").gte("day", new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10)).limit(1000),
  ]);
  const on = PLATFORMS.filter((p) => settings.platforms[p].on);
  const ad = adCandidate(month, Date.now());
  const results: SocialAdminView["results"] = {
    kinds: auditByKind(month),
    products: productsThatSell(month).slice(0, 10),
    weak: weakPlatforms(month.filter((p) => Date.now() - Date.parse(p.post_at) <= 30 * 86_400_000), on),
    ad: ad ? { id: ad.id, title: ad.title, site_visits: ad.site_visits, actions: ad.actions } : null,
    ab: abWinners(month, Date.now()).map((w) => ({ winner: w.winner.title, loser: w.loser.title, hook: w.winner.hook })),
    hours: Object.fromEntries(on.map((p) => [p, bestHour(month, p)]).filter(([, h]) => h !== null)),
    followers: (followers ?? []).map((f) => ({ day: String(f.day), platform: String(f.platform), followers: Number(f.followers) })),
    totalActions: month.reduce((s, p) => s + p.actions, 0),
  };
  const publicSettings = { ...Object.fromEntries(Object.entries(settings).filter(([k]) => !(SECRET_FIELDS as readonly string[]).includes(k))), video_worker_saved: settings.video_worker_token.length >= 32 } as SocialAdminView["settings"];
  return {
    settings: publicSettings,
    saved: Object.fromEntries(SECRET_FIELDS.map((k) => [k, !!settings[k]])) as SocialAdminView["saved"],
    meta: { pageToken: !!inbox.meta_page_token, instagramId: /^\d+$/.test(inbox.instagram_id), whatsapp: !!inbox.whatsapp_token && /^\d+$/.test(inbox.whatsapp_phone_id), googleSignIn: !!inbox.google_client_id && !!inbox.google_client_secret },
    postsSwitchOn: flags.socialPosts,
    comments: (comments ?? []).map((c) => ({ id: String(c.id), platform: String(c.platform), author: String(c.author), body: String(c.body), urgent: c.urgent === true, reply_draft: String(c.reply_draft), status: String(c.status), created_at: String(c.created_at) })),
    best: bestPosts((posted ?? []).map(readPost)).map((p) => ({ id: p.id, title: p.title, body: p.body.slice(0, 140), site_visits: p.site_visits, platforms: p.platforms })),
    videos: (await recentVideoJobs()).map((v) => ({ id: v.id, status: v.status, title: String(v.spec?.title ?? ""), video_url: v.video_url, error: v.error, made_post_id: v.made_post_id, created_at: v.created_at, cover_url: String((v as { cover_url?: string }).cover_url ?? ""), extras: ((v as { extras?: Record<string, string> }).extras ?? {}) })),
    results,
    commentQuestions: questions,
    influencers: (influencers ?? []).map((i) => ({ id: String(i.id), name: String(i.name), url: String(i.url), platform: String(i.platform), about: String(i.about), status: String(i.status) })),
    photos: (photos ?? []).map((ph) => ({ id: String(ph.id), image_url: String(ph.image_url), customer_name: String(ph.customer_name), caption: String(ph.caption), permission: ph.permission === true, on_bio: ph.on_bio === true, posted_post_id: ph.posted_post_id ? String(ph.posted_post_id) : null })),
    festivalCount: parseFestivals(settings.festivals).length,
    ideaKinds: IDEA_KINDS,
  };
}

const TEXT_FIELDS = ["tone", "hashtags", "banned_words", "approval_whatsapp", "approval_template", "youtube_client_id", "pinterest_app_id", "pinterest_board_id", "tiktok_client_key", "linkedin_org_id", "x_client_id", "alert_template", "footer_line", "influencer_query"] as const;
const LONG_FIELDS = ["brand_rules", "photo_request_text", "festivals"] as const;
const SWITCHES = ["drafts_on", "notify_on", "comments_on", "stats_on", "videos_with_drafts", "wa_approve_on", "rewrite_on", "alerts_on", "video_subtitles", "music_rights", "whatsapp_line", "weekly_report_on", "pixel_on", "catalog_on", "ab_on", "best_time_on", "key_alerts_on", "photo_request_on", "staff_can_approve"] as const;

/** Saves the settings form. An empty secret box keeps what is saved. */
export async function saveSocialSettings(input: Record<string, unknown>): Promise<{ error?: string }> {
  await requireAdminAction();
  const current = await socialSettings();
  const patch: Record<string, unknown> = {};
  const given = (input.platforms ?? {}) as Record<string, { on?: unknown }>;
  patch.platforms = Object.fromEntries(PLATFORMS.map((p) => [p, { on: given[p] ? given[p].on === true : current.platforms[p].on }]));
  if (input.video_mode === "off" || input.video_mode === "github" || input.video_mode === "server") patch.video_mode = input.video_mode;
  if (input.video_seconds !== undefined) patch.video_seconds = Math.min(6, Math.max(2, Math.round(Number(input.video_seconds) || 3)));
  for (const key of SWITCHES) if (typeof input[key] === "boolean") patch[key] = input[key];
  if (input.ideas && typeof input.ideas === "object") patch.ideas = Object.fromEntries(IDEA_KINDS.map((k) => [k, (input.ideas as Record<string, unknown>)[k] === true ? true : (input.ideas as Record<string, unknown>)[k] === false ? false : current.ideas[k]]));
  if (input.ideas_per_week !== undefined) patch.ideas_per_week = Math.min(14, Math.max(0, Math.round(Number(input.ideas_per_week) || 0)));
  if (input.daily_limit !== undefined) patch.daily_limit = Math.min(10, Math.max(1, Math.round(Number(input.daily_limit) || 2)));
  if (input.viral_views !== undefined) patch.viral_views = Math.max(50, Math.round(Number(input.viral_views) || 1000));
  if (input.music === "none" || input.music === "soft" || input.music === "bright" || input.music === "own") patch.music = input.music;
  if (typeof input.music_url === "string") {
    const url = input.music_url.trim();
    if (url && !/^https:\/\/\S+$/.test(url)) return { error: "The music address must start with https://." };
    patch.music_url = url;
  }
  if (input.video_template === "clean" || input.video_template === "new" || input.video_template === "sample" || input.video_template === "bulk") patch.video_template = input.video_template;
  if (Array.isArray(input.video_sizes)) patch.video_sizes = input.video_sizes.filter((z) => z === "square" || z === "wide");
  if (typeof input.pixel_id === "string") {
    const id = input.pixel_id.trim();
    if (id && !/^\d{5,20}$/.test(id)) return { error: "A Meta pixel ID is only numbers." };
    patch.pixel_id = id;
  }
  if (input.category_hashtags && typeof input.category_hashtags === "object") patch.category_hashtags = Object.fromEntries(Object.entries(input.category_hashtags as Record<string, unknown>).filter(([k, v]) => k.trim() && typeof v === "string" && v.trim()).slice(0, 100).map(([k, v]) => [k.trim().slice(0, 80), String(v).trim().slice(0, 400)]));
  for (const key of LONG_FIELDS) if (typeof input[key] === "string") patch[key] = String(input[key]).trim().slice(0, 3000);
  if (patch.music === "own" && !(patch.music_url ?? current.music_url)) return { error: "Add the address of your music file first, or choose another kind of music." };
  if (input.drafts_per_day !== undefined) patch.drafts_per_day = Math.min(20, Math.max(1, Math.round(Number(input.drafts_per_day) || 3)));
  if (input.draft_hour !== undefined) patch.draft_hour = Math.min(23, Math.max(0, Math.round(Number(input.draft_hour) || 0)));
  if (typeof input.post_time === "string") {
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(input.post_time)) return { error: "Write the posting time like 18:30." };
    patch.post_time = input.post_time;
  }
  if (input.language === "en" || input.language === "hi" || input.language === "both" || input.language === "hinglish" || input.language === "all") patch.language = input.language;
  if (input.youtube_privacy === "private" || input.youtube_privacy === "unlisted" || input.youtube_privacy === "public") patch.youtube_privacy = input.youtube_privacy;
  for (const key of TEXT_FIELDS) if (typeof input[key] === "string") patch[key] = String(input[key]).trim().slice(0, 500);
  if (typeof patch.approval_whatsapp === "string" && patch.approval_whatsapp && String(patch.approval_whatsapp).replace(/\D/g, "").length < 8) return { error: "Write the WhatsApp number with its country code, like 919896739100." };
  if (typeof patch.approval_template === "string" && patch.approval_template && !/^[a-z0-9_]+$/.test(String(patch.approval_template))) return { error: "A WhatsApp template name has only small letters, numbers and _." };
  if (typeof patch.alert_template === "string" && patch.alert_template && !/^[a-z0-9_]+$/.test(String(patch.alert_template))) return { error: "A WhatsApp template name has only small letters, numbers and _." };
  // The video worker's key is only ever made by the site itself, never typed in.
  for (const key of SECRET_FIELDS) if (key !== "video_worker_token" && typeof input[key] === "string" && String(input[key]).trim()) patch[key] = String(input[key]).trim();
  const error = await writeSettings(patch);
  if (error) return { error };
  if ("pixel_on" in patch || "pixel_id" in patch) revalidateTag(PIXEL_TAG, "max");
  await logChange("Changed the social agent settings", Object.keys(input).filter((k) => !(SECRET_FIELDS as readonly string[]).includes(k) || input[k]).join(", ").slice(0, 300));
  revalidate();
  return {};
}

/** Switches every place, the drafts, comment keeping, results and planned posts off at once. */
export async function stopEverything(): Promise<{ message: string }> {
  await requireAdminAction();
  await writeSettings({ platforms: Object.fromEntries(PLATFORMS.map((p) => [p, { on: false }])), drafts_on: false, notify_on: false, comments_on: false, stats_on: false, videos_with_drafts: false, video_mode: "off", ideas: Object.fromEntries(IDEA_KINDS.map((k) => [k, false])), rewrite_on: false, wa_approve_on: false, ab_on: false, staff_can_approve: false });
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("platform_settings").select("feature_flags").eq("id", "default").maybeSingle();
  await supabase.from("platform_settings").update({ feature_flags: { ...((data?.feature_flags ?? {}) as Record<string, unknown>), socialPosts: false } }).eq("id", "default");
  await logChange("Stopped the social agent", "");
  revalidate();
  return { message: "Stopped. Nothing goes out until you switch it on again." };
}

/** Read-only checks that each saved key works. Nothing is posted. */
export async function checkConnections(): Promise<{ results: { place: string; ok: boolean; message: string }[] }> {
  await requireAdminAction();
  const settings = await socialSettings();
  const { keys, problems } = await keysFor(settings, new Set<Platform>(["youtube", "pinterest", "tiktok", ...(settings.x_refresh_token ? (["x"] as Platform[]) : [])]));
  const out: { place: string; ok: boolean; message: string }[] = [];
  const probe = async (place: string, have: boolean, url: string, token: string, headers: Record<string, string> = {}) => {
    if (!have) return out.push({ place, ok: false, message: "Not set up yet." });
    const res = await realHttp(url, { headers: { Authorization: `Bearer ${token}`, ...headers } }).catch(() => null);
    out.push({ place, ok: !!res?.ok, message: res?.ok ? "Works." : `Did not work${res ? ` (HTTP ${res.status})` : ""}. Save the key again.` });
  };
  await probe("Facebook Page", !!keys.metaPageToken, "https://graph.facebook.com/me?fields=id,name", keys.metaPageToken);
  await probe("Instagram", !!keys.metaPageToken && /^\d+$/.test(keys.instagramId), `https://graph.facebook.com/${keys.instagramId}?fields=id,username`, keys.metaPageToken);
  if (problems.youtube) out.push({ place: "YouTube", ok: false, message: problems.youtube });
  else await probe("YouTube", !!keys.youtubeAccessToken, "https://www.googleapis.com/youtube/v3/channels?part=id&mine=true", keys.youtubeAccessToken);
  if (problems.pinterest) out.push({ place: "Pinterest", ok: false, message: problems.pinterest });
  else await probe("Pinterest", !!keys.pinterestToken, "https://api.pinterest.com/v5/user_account", keys.pinterestToken);
  if (problems.tiktok) out.push({ place: "TikTok", ok: false, message: problems.tiktok });
  else await probe("TikTok", !!keys.tiktokToken, "https://open.tiktokapis.com/v2/user/info/?fields=open_id", keys.tiktokToken);
  await probe("LinkedIn", !!keys.linkedinToken, "https://api.linkedin.com/v2/userinfo", keys.linkedinToken);
  if (problems.x) out.push({ place: "X", ok: false, message: problems.x });
  else await probe("X", !!keys.xToken, "https://api.x.com/2/users/me", keys.xToken);
  return { results: out };
}

/** Makes today's drafts now, without waiting for the hour. They wait for approval like the others. */
export async function makeDraftsNow(): Promise<{ message: string }> {
  await requireAdminAction();
  const settings = await socialSettings();
  const made = await makeDrafts(settings, settings.drafts_per_day);
  revalidate();
  return { message: made.made ? `${made.made} draft${made.made === 1 ? "" : "s"} made. Read them in Social posts.` : made.problem ?? "No draft was made." };
}

/** Sends the approval message to the owner's own WhatsApp number, to check it arrives. */
export async function testApprovalMessage(): Promise<{ message: string }> {
  await requireAdminAction();
  return { message: (await notifyOwner(await socialSettings(), 1)).message };
}

export async function draftRepliesNow(): Promise<{ message: string }> {
  await requireAdminAction();
  const made = await draftCommentReplies(10);
  revalidate();
  return { message: `${made} reply draft${made === 1 ? "" : "s"} written.` };
}

/** Sends one reply the owner read and pressed Send on. */
export async function sendCommentReply(id: string, text: string): Promise<{ ok: boolean; message: string }> {
  await requireAdminAction();
  const body = text.trim();
  if (!body) return { ok: false, message: "Write the reply." };
  const supabase = getSupabaseAdminClient();
  const { data: c } = await supabase.from("social_comments").select("platform, comment_id, status").eq("id", id).maybeSingle();
  if (!c || c.status === "replied") return { ok: false, message: "This comment is already answered." };
  const request = commentReplyRequest(c.platform === "instagram" ? "instagram" : "facebook", String(c.comment_id), body, (await inboxSettings()).meta_page_token);
  if ("error" in request) return { ok: false, message: request.error };
  const { data: taken } = await supabase.from("social_comments").update({ status: "replied", replied_at: new Date().toISOString() }).eq("id", id).eq("status", c.status).select("id");
  if (!taken?.length) return { ok: false, message: "This comment is already answered." };
  const res = await fetch(request.url, { method: "POST", headers: { Authorization: `Bearer ${(await inboxSettings()).meta_page_token}`, "Content-Type": "application/json" }, body: JSON.stringify(request.body), signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res?.ok) {
    await supabase.from("social_comments").update({ status: c.status, replied_at: null }).eq("id", id);
    return { ok: false, message: `Meta did not accept the reply${res ? ` (HTTP ${res.status})` : ""}.` };
  }
  await supabase.from("social_comments").update({ reply_draft: body.slice(0, 2000) }).eq("id", id);
  revalidate();
  return { ok: true, message: "Reply sent." };
}

export async function dismissComment(id: string): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("social_comments").update({ status: "dismissed" }).eq("id", id).neq("status", "replied");
  revalidate();
}

/** Puts a video of this post's photos on the queue. When it is ready it becomes a new draft. */
export async function makeVideo(postId: string): Promise<{ message: string }> {
  await requireAdminAction();
  const r = await queueVideoForPost(postId);
  revalidate();
  return { message: r.error ?? "The video is on the queue. It becomes a new draft here when it is ready." };
}

/** A failed video, tried again. */
export async function retryVideo(jobId: string): Promise<{ message: string }> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("social_videos").update({ status: "queued", attempts: 0, error: "" }).eq("id", jobId).eq("status", "failed").select("id");
  revalidate();
  return { message: data?.length ? "Back on the queue." : "This video is not marked as failed." };
}

/** A new key for the free GitHub worker. It is shown once; an older key stops working. */
export async function makeWorkerKey(): Promise<{ key: string }> {
  await requireAdminAction();
  const key = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
  const error = await writeSettings({ video_worker_token: key });
  if (error) throw new Error(error);
  await logChange("Made a new key for the video worker", "");
  return { key };
}

export async function checkVideoServer(): Promise<{ message: string }> {
  await requireAdminAction();
  return { message: (await serverCanMakeVideos()) ? "This server can make videos." : "FFmpeg is not installed on this server, so choose the free GitHub worker." };
}

/** Makes one draft of another kind now, without waiting for the day's round. It waits for approval like the others. */
export async function makeIdeaNow(): Promise<{ message: string }> {
  await requireAdminAction();
  const settings = await socialSettings();
  const made = await runIdeas(settings, Date.now(), true);
  revalidate();
  return { message: made.made.length ? "A draft was made. Read it in Social posts." : made.problem ?? "Switch on at least one kind of post first." };
}

/** Sends this week's report to the owner's WhatsApp now, to check it arrives. */
export async function sendReportNow(): Promise<{ message: string }> {
  await requireAdminAction();
  const ok = await runWeeklyReport(await socialSettings(), Date.now(), true);
  return { message: ok ? "Sent to your WhatsApp." : "WhatsApp did not take it. Check the WhatsApp keys in Inbox settings and your number here." };
}

/** One web search for small creators, added to the list for the owner. Nobody is contacted. */
export async function findInfluencersNow(query: string): Promise<{ message: string }> {
  await requireAdminAction();
  const r = await findInfluencers(query);
  if (!r.error) await writeSettings({ influencer_query: query.trim().slice(0, 150) });
  revalidate();
  return { message: r.error ?? `${r.added} new on the list.` };
}

export async function setInfluencerStatus(id: string, status: "new" | "contacted" | "not_a_fit"): Promise<void> {
  await requireAdminAction();
  if (!["new", "contacted", "not_a_fit"].includes(status)) return;
  await getSupabaseAdminClient().from("social_influencers").update({ status }).eq("id", id);
  revalidate();
}

/** A customer's photo, uploaded by the owner. It is saved without its hidden details (such as where it was taken), and is used only once he ticks that the customer said yes. */
export async function addCustomerPhoto(form: FormData): Promise<{ message: string }> {
  await requireAdminAction();
  const file = form.get("photo");
  if (!(file instanceof File) || !file.size) return { message: "Choose a photo." };
  if (file.size > 10 * 1024 * 1024) return { message: "The photo is bigger than 10 MB." };
  const sharp = (await import("sharp")).default;
  let bytes: Buffer;
  try {
    bytes = await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    return { message: "That file is not a photo." };
  }
  const name = `photo-${randomUUID()}.jpg`;
  const bucket = getSupabaseAdminClient().storage.from(VIDEO_BUCKET);
  const { error } = await bucket.upload(name, bytes, { contentType: "image/jpeg" });
  if (error) return { message: error.message };
  const permission = form.get("permission") === "on";
  await getSupabaseAdminClient().from("social_customer_photos").insert({ image_url: bucket.getPublicUrl(name).data.publicUrl, customer_name: String(form.get("customer_name") ?? "").trim().slice(0, 80), caption: String(form.get("caption") ?? "").trim().slice(0, 300), permission });
  await logChange("Added a customer photo", permission ? "with the customer's yes" : "waiting for the customer's yes");
  revalidate();
  return { message: permission ? "Saved." : "Saved. Tick that the customer said yes before it can be used." };
}

export async function setCustomerPhoto(id: string, patch: { permission?: boolean; on_bio?: boolean }): Promise<{ message?: string }> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("social_customer_photos").select("permission").eq("id", id).maybeSingle();
  if (!data) return { message: "Not found." };
  const permission = typeof patch.permission === "boolean" ? patch.permission : data.permission === true;
  // Without the customer's yes, a photo is never on the bio page.
  const on_bio = permission && (typeof patch.on_bio === "boolean" ? patch.on_bio : undefined);
  await getSupabaseAdminClient().from("social_customer_photos").update({ permission, ...(on_bio === undefined ? {} : { on_bio }), ...(permission ? {} : { on_bio: false }) }).eq("id", id);
  revalidate();
  revalidatePath("/[locale]/links", "page");
  return {};
}

export async function deleteCustomerPhoto(id: string): Promise<void> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_customer_photos").select("image_url").eq("id", id).maybeSingle();
  await supabase.from("social_customer_photos").delete().eq("id", id);
  const name = String(data?.image_url ?? "").split("/").pop();
  if (name?.startsWith("photo-")) await supabase.storage.from(VIDEO_BUCKET).remove([name]);
  revalidate();
  revalidatePath("/[locale]/links", "page");
}
