/** Short product videos for the social agent: a queue, the free worker's side of it, and making them on this server when it can.
 * A finished video becomes a new draft post. Nothing is posted until the owner approves it. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { CTA, cleanSpec, ffmpegWorks, renderAll, specProblem } from "@/lib/videoRender.mjs";
import { platformsFor, nextPostTime } from "@/lib/socialDrafts";
import { readPost, type SocialPost } from "@/lib/social";
import { socialSettings, type SocialSettings } from "@/lib/socialStore";

export const VIDEO_BUCKET = "social-videos";
const STUCK_AFTER = 60 * 60_000;
const MAX_ATTEMPTS = 3;

export interface VideoJob {
  id: string;
  status: "queued" | "rendering" | "done" | "failed";
  source_post_id: string | null;
  made_post_id: string | null;
  product_id: string | null;
  video_url: string;
  error: string;
  attempts: number;
  created_at: string;
  spec: ReturnType<typeof cleanSpec>;
}

/** What the video will show, from a post: its title, its photos and the ask in the chosen language. */
export function specFromPost(post: Pick<SocialPost, "title" | "body" | "media_urls" | "video_url"> & { idea?: string }, settings: Pick<SocialSettings, "language" | "video_seconds" | "video_subtitles" | "video_sizes" | "video_template" | "music" | "music_url" | "music_rights">) {
  // Own music is used only once the owner has ticked that the file is theirs to use.
  const music = settings.music === "own" && !settings.music_rights ? "none" : settings.music;
  return cleanSpec({
    title: post.title || post.body.split("\n")[0],
    line: settings.language === "hi" ? CTA.hi : CTA.en,
    images: post.media_urls,
    video: post.video_url,
    seconds: settings.video_seconds,
    badge: badgeFor(post.idea ?? "", settings.video_template),
    lines: settings.video_subtitles ? subtitleLines(post.body) : [],
    music,
    music_url: settings.music_url,
    sizes: settings.video_sizes,
  });
}

/** The small label at the top of the video, from the kind of post or the chosen design. */
export function badgeFor(idea: string, template: SocialSettings["video_template"]): string {
  const kind = idea.split(":")[0];
  if (kind === "back_in_stock") return "Back in stock";
  if (template === "new") return "New arrival";
  if (template === "sample") return "Free sample";
  if (template === "bulk") return "Bulk orders";
  return "";
}

/** Short lines for people who watch without sound: the post's sentences, without hashtags, links or emoji. */
export function subtitleLines(body: string): string[] {
  const clean = body.replace(/https?:\/\/\S+/g, " ").replace(/#\w+/g, " ").replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, " ");
  return clean.split(/(?<=[.!?।])\s+|\n+/).map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l.length >= 8 && l.length <= 60).slice(0, 8);
}

/** Puts a video on the queue for a post with photos. One at a time per post. */
export async function queueVideoForPost(postId: string, settings?: SocialSettings): Promise<{ id?: string; error?: string }> {
  const s = settings ?? (await socialSettings());
  if (s.video_mode === "off") return { error: "Choose how videos are made in Social agent settings first." };
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_posts").select("*").eq("id", postId).maybeSingle();
  if (!data) return { error: "Not found." };
  const post = readPost(data);
  if (post.kind === "video") return { error: "This post is already a video." };
  const spec = specFromPost(post, s);
  const problem = specProblem(spec);
  if (problem) return { error: `Cannot make a video: ${problem}.` };
  const { data: open } = await supabase.from("social_videos").select("id").eq("source_post_id", postId).in("status", ["queued", "rendering"]).limit(1);
  if (open?.length) return { error: "A video for this post is already being made." };
  const { data: made, error } = await supabase.from("social_videos").insert({ source_post_id: postId, product_id: post.product_id, spec }).select("id");
  if (error) return { error: error.message };
  return { id: String(made?.[0]?.id ?? "") };
}

/** Hands out the oldest waiting jobs. A job cut off half way goes back on the queue, three tries at most. */
export async function takeJobs(limit: number, now = Date.now()): Promise<VideoJob[]> {
  const supabase = getSupabaseAdminClient();
  const { data: stuck } = await supabase.from("social_videos").select("id, attempts, started_at").eq("status", "rendering").limit(50);
  for (const j of stuck ?? []) {
    if (now - Date.parse(String(j.started_at)) < STUCK_AFTER) continue;
    const again = Number(j.attempts) < MAX_ATTEMPTS;
    await supabase.from("social_videos").update(again ? { status: "queued" } : { status: "failed", error: "The video maker stopped three times on this one.", finished_at: new Date(now).toISOString() }).eq("id", j.id).eq("status", "rendering");
  }
  const { data } = await supabase.from("social_videos").select("*").eq("status", "queued").order("created_at").limit(limit);
  const taken: VideoJob[] = [];
  for (const job of (data ?? []) as VideoJob[]) {
    // Taken first, so two workers never make the same video.
    const { data: mine } = await supabase.from("social_videos").update({ status: "rendering", attempts: Number(job.attempts) + 1, started_at: new Date(now).toISOString() }).eq("id", job.id).eq("status", "queued").select("id");
    if (mine?.length) taken.push({ ...job, spec: cleanSpec(job.spec) });
  }
  return taken;
}

/** The new draft made from a finished video: the source post's words, as a video, for the places that take one. */
async function draftFromVideo(job: VideoJob, url: string, settings: SocialSettings, now: number, cover: string): Promise<string | null> {
  const supabase = getSupabaseAdminClient();
  const { data } = job.source_post_id ? await supabase.from("social_posts").select("*").eq("id", job.source_post_id).maybeSingle() : { data: null };
  const source = data ? readPost(data) : null;
  const on = platformsFor("video", (p) => settings.platforms[p].on);
  const platforms = on.length ? on : (["instagram", "facebook", "youtube"] as const).slice();
  const { data: made } = await supabase.from("social_posts").insert({
    body: source?.body || job.spec.title,
    title: source?.title || job.spec.title,
    captions: source?.captions ?? {},
    kind: "video",
    video_url: url,
    cover_url: cover,
    hook: source?.hook ?? "",
    hook_score: source?.hook_score ?? 0,
    risk: source?.risk ?? "",
    idea: source?.idea ?? "",
    media_urls: source?.media_urls ?? job.spec.images,
    image_url: source?.media_urls[0] ?? job.spec.images[0] ?? "",
    link: source?.link ?? "",
    product_id: job.product_id,
    platforms,
    to_facebook: platforms.includes("facebook"),
    to_instagram: platforms.includes("instagram"),
    post_at: nextPostTime(now, settings.post_time, 1),
    status: "draft",
    made_by: "agent",
  }).select("id");
  return made?.[0]?.id ? String(made[0].id) : null;
}

/** Marks a job finished. A finished video must really be in storage before it counts. */
export async function finishJob(id: string, result: { ok: true; files?: string[] } | { ok: false; error: string }, now = Date.now()): Promise<{ ok: boolean; message: string }> {
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_videos").select("*").eq("id", id).eq("status", "rendering").maybeSingle();
  if (!data) return { ok: false, message: "No such video is being made." };
  const job = { ...(data as VideoJob), spec: cleanSpec((data as VideoJob).spec) };
  const at = new Date(now).toISOString();
  if (!result.ok) {
    const again = job.attempts < MAX_ATTEMPTS;
    await supabase.from("social_videos").update(again ? { status: "queued", error: result.error.slice(0, 300) } : { status: "failed", error: result.error.slice(0, 300), finished_at: at }).eq("id", id);
    return { ok: true, message: again ? "Back on the queue." : "Marked as failed." };
  }
  const file = `${id}.mp4`;
  const { data: found } = await supabase.storage.from(VIDEO_BUCKET).list("", { search: file, limit: 1 });
  if (!found?.some((f) => f.name === file)) return { ok: false, message: "The video is not in storage." };
  const url = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(file).data.publicUrl;
  // The cover and other sizes count only when the file is really there.
  const extras: Record<string, string> = {};
  for (const name of (result.files ?? []).filter((f) => EXTRA_FILES.includes(f as (typeof EXTRA_FILES)[number]))) {
    const extraFile = extraName(id, name);
    const { data: there } = await supabase.storage.from(VIDEO_BUCKET).list("", { search: extraFile, limit: 1 });
    if (there?.some((f) => f.name === extraFile)) extras[name] = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(extraFile).data.publicUrl;
  }
  const settings = await socialSettings();
  const postId = await draftFromVideo(job, url, settings, now, extras.cover ?? "");
  await supabase.from("social_videos").update({ status: "done", video_url: url, made_post_id: postId, error: "", finished_at: at, cover_url: extras.cover ?? "", extras }).eq("id", id);
  return { ok: true, message: "Saved." };
}

export const EXTRA_FILES = ["cover", "square", "wide"] as const;
export const extraName = (id: string, name: string) => (name === "cover" ? `${id}-cover.jpg` : `${id}-${name}.mp4`);

/** An address the free worker can send one finished video to, once, without any other key. */
export async function uploadAddress(id: string): Promise<string | null> {
  const { data } = await getSupabaseAdminClient().storage.from(VIDEO_BUCKET).createSignedUploadUrl(`${id}.mp4`, { upsert: true });
  return data?.signedUrl ?? null;
}

/** One-time addresses for the cover picture and each other size the job asks for. */
export async function extraAddresses(job: VideoJob): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const name of ["cover", ...job.spec.sizes]) {
    const { data } = await getSupabaseAdminClient().storage.from(VIDEO_BUCKET).createSignedUploadUrl(extraName(job.id, name), { upsert: true });
    if (data?.signedUrl) out[name] = data.signedUrl;
  }
  return out;
}

export const ffmpegPath = () => process.env.FFMPEG_PATH || "ffmpeg";
export const serverCanMakeVideos = () => ffmpegWorks(ffmpegPath());

/** Makes one waiting video here, when the owner chose this server and FFmpeg is installed on it. */
export async function renderOnServer(now = Date.now()): Promise<number> {
  const settings = await socialSettings();
  if (settings.video_mode !== "server") return 0;
  if (!(await serverCanMakeVideos())) throw new Error("FFmpeg is not installed on this server. Choose the free GitHub worker in Social agent settings.");
  const [job] = await takeJobs(1, now);
  if (!job) return 0;
  try {
    const sharp = (await import("sharp")).default;
    const { video: bytes, cover, extras } = await renderAll(job.spec, { sharp, ffmpeg: ffmpegPath() });
    const bucket = getSupabaseAdminClient().storage.from(VIDEO_BUCKET);
    const { error } = await bucket.upload(`${job.id}.mp4`, bytes, { contentType: "video/mp4", upsert: true });
    if (error) throw new Error(`storage did not take the video: ${error.message}`);
    const files: string[] = [];
    for (const [name, body, type] of [["cover", cover, "image/jpeg"], ...Object.entries(extras).map(([k, v]) => [k, v, "video/mp4"])] as [string, Buffer, string][]) {
      const { error: e } = await bucket.upload(extraName(job.id, name), body, { contentType: type, upsert: true });
      if (!e) files.push(name);
    }
    await finishJob(job.id, { ok: true, files }, now);
    return 1;
  } catch (err) {
    await finishJob(job.id, { ok: false, error: err instanceof Error ? err.message : "failed" }, now);
    return 0;
  }
}

export async function recentVideoJobs(): Promise<VideoJob[]> {
  const { data } = await getSupabaseAdminClient().from("social_videos").select("*").order("created_at", { ascending: false }).limit(20);
  return (data ?? []) as VideoJob[];
}
