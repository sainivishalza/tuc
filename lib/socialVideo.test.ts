import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CTA, cleanSpec, ctaSize, fetchFile, overlaySvg, renderAll, renderVideo, slideshowArgs, sourceVideoArgs, specProblem, wrap } from "@/lib/videoRender.mjs";
import { runWorker } from "@/lib/videoWorker.mjs";
import { bioItems, bioLink } from "@/lib/bioLinks";
import { db } from "@/test/fakeDb";

vi.mock("@/lib/supabase/adminClient", async () => { const fake = await import("@/test/fakeDb"); return { getSupabaseAdminClient: () => fake.fakeClient }; });

import { badgeFor, finishJob, queueVideoForPost, specFromPost, subtitleLines, takeJobs } from "@/lib/socialVideo";
import { audioInput, resizeArgs } from "@/lib/videoRender.mjs";
import { workerAllowed } from "@/lib/videoWorkerAuth";
import { POST as nextJobs } from "@/app/api/video-jobs/next/route";
import { POST as jobDone } from "@/app/api/video-jobs/[id]/route";

const sharp = createRequire(import.meta.url)("sharp");
const works = (cmd: string) => { try { execFileSync(cmd, ["-version"], { stdio: "ignore" }); return true; } catch { return false; } };
const hasFfmpeg = works("ffmpeg") && works("ffprobe");
const photo = (color: string, w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: color } }).jpeg().toBuffer() as Promise<Buffer>;
const KEY = "k".repeat(64);

describe("what a video is made from", () => {
  it("keeps only safe parts of a request", () => {
    const spec = cleanSpec({ title: "  Bottle\u0007 ", images: ["https://a/1.jpg", "http://a/2.jpg", "javascript:x", ...Array(10).fill("https://a/x.jpg")], video: "ftp://a/v.mp4", seconds: 99 });
    expect(spec).toMatchObject({ title: "Bottle", line: CTA.en, site: "theuniquechoice.com", video: "", seconds: 6 });
    expect(spec.images).toHaveLength(8);
    expect(spec.images.every((u) => u.startsWith("https://"))).toBe(true);
    expect(specProblem(cleanSpec({ title: "x" }))).toMatch(/at least one photo/);
  });
  it("fits the words in the frame and escapes them", () => {
    expect(wrap("Stainless steel water bottle 750 ml keeps cold for a whole day and night", 22, 3)).toHaveLength(3);
    expect(wrap("Lamp")).toEqual(["Lamp"]);
    expect(ctaSize(CTA.en)).toBeLessThan(46);
    expect(ctaSize("Short")).toBe(46);
    const svg = overlaySvg(cleanSpec({ title: 'Cup <script> & co', images: ["https://a/1.jpg"] }));
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("&amp; co");
  });
  it("keeps every video at 30 seconds or less, and leaves out a supplier video's own sound", () => {
    const args = slideshowArgs(Array.from({ length: 8 }, (_, i) => `/f${i}.png`), 6, "/out.mp4");
    expect(args.filter((a) => a === "-loop")).toHaveLength(8);
    expect(args[args.indexOf("-t") + 1]).toBe("3");
    expect(args).toContain("libx264");
    expect(args).toContain("+faststart");
    const src = sourceVideoArgs("/in", "/o.png", "/out.mp4");
    expect(src[src.indexOf("-t") + 1]).toBe("30");
    expect(src).not.toContain("0:a?");
  });
  it("fetches only real photos and videos from https addresses", async () => {
    await expect(fetchFile("http://a/1.jpg", "image")).rejects.toThrow(/https/);
    const page = async () => new Response("<html>", { headers: { "content-type": "text/html" } });
    await expect(fetchFile("https://a/1.jpg", "image", page as typeof fetch)).rejects.toThrow(/did not give a image/);
    const huge = async () => new Response("x", { headers: { "content-type": "image/jpeg", "content-length": String(50 * 1024 * 1024) } });
    await expect(fetchFile("https://a/1.jpg", "image", huge as typeof fetch)).rejects.toThrow(/too big/);
  });
  it.skipIf(!hasFfmpeg)("makes a real upright MP4 from photos", async () => {
    const files: Record<string, Buffer> = { "https://a/1.jpg": await photo("#c33", 800, 800), "https://a/2.jpg": await photo("#36c", 1200, 600) };
    const fetcher = (async (u: string) => new Response(new Uint8Array(files[u]), { headers: { "content-type": "image/jpeg" } })) as typeof fetch;
    const bytes = await renderVideo(cleanSpec({ title: "Steel bottle", images: Object.keys(files), seconds: 2 }), { sharp, ffmpeg: "ffmpeg", fetcher });
    expect(bytes.subarray(4, 8).toString()).toBe("ftyp");
    const file = join(mkdtempSync(join(tmpdir(), "tuc-test-")), "v.mp4");
    writeFileSync(file, bytes);
    const probe = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height:format=duration", "-of", "json", file]).toString();
    const info = JSON.parse(probe);
    expect(info.streams[0]).toMatchObject({ codec_name: "h264", width: 1080, height: 1920 });
    expect(Number(info.format.duration)).toBeCloseTo(4, 0);
  }, 60_000);
  it.skipIf(!hasFfmpeg)("adds free music, a cover picture and a square copy", async () => {
    const img = await photo("#c33", 800, 800);
    const fetcher = (async () => new Response(new Uint8Array(img), { headers: { "content-type": "image/jpeg" } })) as typeof fetch;
    const { video, cover, extras } = await renderAll(cleanSpec({ title: "Bottle", images: ["https://a/1.jpg"], seconds: 3, music: "soft", lines: ["Keeps water cold"], badge: "New arrival", sizes: ["square"] }), { sharp, ffmpeg: "ffmpeg", fetcher });
    const dir = mkdtempSync(join(tmpdir(), "tuc-test-"));
    writeFileSync(join(dir, "v.mp4"), video);
    writeFileSync(join(dir, "s.mp4"), extras.square!);
    const vol = execFileSync("sh", ["-c", `ffmpeg -hide_banner -i ${join(dir, "v.mp4")} -af volumedetect -f null - 2>&1 | grep max_volume`]).toString();
    expect(Number(/max_volume: (-?[\d.]+)/.exec(vol)?.[1])).toBeGreaterThan(-40);
    expect((await sharp(cover).metadata()).format).toBe("jpeg");
    const sq = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-select_streams", "v", "-of", "json", join(dir, "s.mp4")]).toString());
    expect(sq.streams[0]).toMatchObject({ width: 1080, height: 1080 });
  }, 90_000);
});

describe("the free worker", () => {
  const job = { id: "11111111-2222-3333-4444-555555555555", spec: { title: "Lamp", images: ["https://a/1.jpg"] }, upload: "https://store.example/upload/x?token=t", uploads: { cover: "https://store.example/upload/c?token=t", wide: "http://not-https" } };
  it("asks for work with its key, sends the file to the one-time address and reports back", async () => {
    const calls: { url: string; method?: string; body?: unknown }[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method, body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body ? "bytes" : undefined });
      if (url.endsWith("/next")) return Response.json({ jobs: [job, { id: "../evil", upload: "https://x" }] });
      if (url === "https://a/1.jpg") return new Response(new Uint8Array(await photo("#3a3", 500, 500)), { headers: { "content-type": "image/jpeg" } });
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    const lines: string[] = [];
    const r = await runWorker({ site: "https://site.example", token: KEY, sharp, ffmpeg: hasFfmpeg ? "ffmpeg" : "/no/ffmpeg", fetcher, log: (l: string) => lines.push(l) });
    expect(calls[0]).toMatchObject({ url: "https://site.example/api/video-jobs/next", method: "POST" });
    if (hasFfmpeg) {
      expect(r).toEqual({ made: 1, failed: 0 });
      expect(calls.find((c) => c.method === "PUT")).toMatchObject({ url: job.upload, body: "bytes" });
      expect(calls.at(-1)).toMatchObject({ url: `https://site.example/api/video-jobs/${job.id}`, body: { ok: true, files: ["cover"] } });
      expect(calls.filter((c) => c.method === "PUT").map((c) => c.url)).toEqual([job.upload, job.uploads.cover]);
    } else {
      expect(r.failed).toBe(1);
      expect(calls.at(-1)?.body).toMatchObject({ ok: false });
    }
    // The job with a bad id is never touched, and no key or address is printed.
    expect(calls.some((c) => c.url.includes("evil"))).toBe(false);
    expect(lines.join("\n")).not.toMatch(/token=|kkkk/);
  }, 60_000);
  it("does nothing without a key, and says when the site refuses", async () => {
    expect(await runWorker({ site: "https://s", token: "", sharp, ffmpeg: "ffmpeg", log: () => undefined })).toEqual({ made: 0, failed: 0 });
    const refused = (async () => new Response("no", { status: 403 })) as typeof fetch;
    expect(await runWorker({ site: "https://s", token: KEY, sharp, ffmpeg: "ffmpeg", fetcher: refused, log: () => undefined })).toMatchObject({ refused: 403 });
  });
});

describe("the video queue", () => {
  beforeEach(() => {
    db.files = {};
    db.tables = {
      social_settings: [{ id: "default", video_mode: "github", video_worker_token: KEY, video_seconds: 3, language: "hi", post_time: "18:30", platforms: { instagram: { on: true }, youtube: { on: true }, pinterest: { on: true } } }],
      social_posts: [
        { id: "p-photo", kind: "carousel", body: "Steel bottle for shops", title: "Steel bottle", media_urls: ["https://a/1.jpg", "https://a/2.jpg"], link: "https://theuniquechoice.com/en/products/x", product_id: null, captions: { instagram: "IG words" }, platforms: ["instagram", "pinterest"], post_at: "2026-12-29T13:00:00Z", status: "draft" },
        { id: "p-video", kind: "video", body: "x", media_urls: [], video_url: "https://a/v.mp4", platforms: ["youtube"], post_at: "2026-12-29T13:00:00Z", status: "draft" },
        { id: "p-text", kind: "text", body: "x", media_urls: [], platforms: ["facebook"], post_at: "2026-12-29T13:00:00Z", status: "draft" },
      ],
      social_videos: [],
    };
  });

  it("queues a video once per post, in the chosen language, and refuses what cannot become one", async () => {
    expect(await queueVideoForPost("p-photo")).toHaveProperty("id");
    expect(db.tables.social_videos[0].spec).toMatchObject({ title: "Steel bottle", line: CTA.hi, images: ["https://a/1.jpg", "https://a/2.jpg"], seconds: 3 });
    expect(await queueVideoForPost("p-photo")).toMatchObject({ error: expect.stringMatching(/already being made/) });
    expect(await queueVideoForPost("p-video")).toMatchObject({ error: expect.stringMatching(/already a video/) });
    expect(await queueVideoForPost("p-text")).toMatchObject({ error: expect.stringMatching(/at least one photo/) });
    db.tables.social_settings[0].video_mode = "off";
    expect(await queueVideoForPost("p-photo")).toMatchObject({ error: expect.stringMatching(/Choose how videos are made/) });
  });

  it("hands each job out once, and puts a job that was cut off back, three tries at most", async () => {
    await queueVideoForPost("p-photo");
    const now = Date.parse("2026-12-28T10:00:00Z");
    expect(await takeJobs(2, now)).toHaveLength(1);
    expect(await takeJobs(2, now)).toHaveLength(0);
    const job = db.tables.social_videos[0];
    expect(job).toMatchObject({ status: "rendering", attempts: 1 });
    expect(await takeJobs(2, now + 2 * 3_600_000)).toHaveLength(1);
    job.attempts = 3;
    job.started_at = new Date(now).toISOString();
    expect(await takeJobs(2, now + 2 * 3_600_000)).toHaveLength(0);
    expect(job).toMatchObject({ status: "failed" });
  });

  it("counts a video as done only when its file is in storage, then makes a video draft from the post's words", async () => {
    await queueVideoForPost("p-photo");
    const now = Date.parse("2026-12-28T10:00:00Z");
    const [job] = await takeJobs(1, now);
    expect(await finishJob(job.id, { ok: true }, now)).toMatchObject({ ok: false, message: expect.stringMatching(/not in storage/) });
    db.files["social-videos"] = new Set([`${job.id}.mp4`]);
    expect(await finishJob(job.id, { ok: true }, now)).toMatchObject({ ok: true });
    const draft = db.tables.social_posts.find((p) => p.kind === "video" && p.id !== "p-video")!;
    expect(draft).toMatchObject({ status: "draft", made_by: "agent", body: "Steel bottle for shops", captions: { instagram: "IG words" }, link: "https://theuniquechoice.com/en/products/x", video_url: `https://store.example/social-videos/${job.id}.mp4`, post_at: "2026-12-29T13:00:00.000Z" });
    expect(draft.platforms).toEqual(["instagram", "youtube"]);
    expect(db.tables.social_videos[0]).toMatchObject({ status: "done", made_post_id: draft.id });
    expect(await finishJob(job.id, { ok: true }, now)).toMatchObject({ ok: false });
  });

  it("lets only the right key in, and only while the free worker is chosen", async () => {
    const ask = (key: string) => new Request("https://site/api/video-jobs/next", { method: "POST", headers: { Authorization: `Bearer ${key}` } });
    expect(await workerAllowed(ask(KEY))).toBe(true);
    expect(await workerAllowed(ask("wrong"))).toBe(false);
    expect((await nextJobs(ask("wrong"))).status).toBe(403);
    await queueVideoForPost("p-photo");
    const res = await nextJobs(ask(KEY));
    const body = await res.json();
    expect(body.jobs).toHaveLength(1);
    expect(body.jobs[0].upload).toMatch(/^https:\/\/store\.example\/upload\//);
    const id = body.jobs[0].id;
    const done = await jobDone(new Request(`https://site/api/video-jobs/${id}`, { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ ok: false, error: "no ffmpeg" }) }), { params: Promise.resolve({ id }) });
    expect(done.status).toBe(200);
    expect(db.tables.social_videos[0]).toMatchObject({ status: "queued", error: "no ffmpeg" });
    db.tables.social_settings[0].video_mode = "server";
    expect(await workerAllowed(ask(KEY))).toBe(false);
    db.tables.social_settings[0].video_mode = "github";
    db.tables.social_settings[0].video_worker_token = "short";
    expect(await workerAllowed(ask("short"))).toBe(false);
  });
});

describe("link in bio", () => {
  it("shows each of our product pages once, newest first, with a link counted under the bio", () => {
    const post = (id: string, link: string, at: string, platforms = ["instagram"]) => ({ id, title: `T${id}`, body: "b", link, media_urls: ["https://img/1.jpg"], platforms: platforms as never, post_at: at });
    const items = bioItems([
      post("a0000000", "https://theuniquechoice.com/en/products/1", "2026-12-01T00:00:00Z"),
      post("b0000000", "https://theuniquechoice.com/en/products/1?x=1", "2026-12-05T00:00:00Z"),
      post("c0000000", "https://evil.example/en/products/2", "2026-12-06T00:00:00Z"),
      post("d0000000", "https://theuniquechoice.com/en/products/3", "2026-12-03T00:00:00Z", ["tiktok"]),
      post("e0000000", "not a link", "2026-12-07T00:00:00Z"),
    ]);
    expect(items.map((i) => i.key)).toEqual(["b0000000", "d0000000"]);
    const first = new URL(items[0].href);
    expect(first.pathname).toBe("/en/products/1");
    expect(Object.fromEntries(first.searchParams)).toEqual({ utm_source: "instagram", utm_medium: "bio", utm_campaign: "post-b0000000" });
    expect(new URL(items[1].href).searchParams.get("utm_source")).toBe("tiktok");
    expect(bioLink("/en/products")).toBe("https://theuniquechoice.com/en/products?utm_source=instagram&utm_medium=bio&utm_campaign=bio");
  });
});

describe("music, labels, captions and sizes", () => {
  const base = { language: "en" as const, video_seconds: 3, video_subtitles: true, video_sizes: ["square" as const], video_template: "clean" as const, music: "own" as const, music_url: "https://cdn.example/m.mp3", music_rights: false };
  it("uses the owner's own music only once he ticked that it is his to use", () => {
    const post = { title: "Bottle", body: "Keeps water cold all day. Your logo on every one! #tuc", media_urls: ["https://a/1.jpg"], video_url: "" };
    expect(specFromPost(post, base).music).toBe("none");
    expect(specFromPost(post, { ...base, music_rights: true })).toMatchObject({ music: "own", music_url: "https://cdn.example/m.mp3", sizes: ["square"] });
    expect(specFromPost(post, { ...base, music: "soft" }).music).toBe("soft");
    expect(cleanSpec({ images: ["https://a/1.jpg"], music: "own" }).music).toBe("none");
  });
  it("writes caption lines without hashtags or links, and the right label", () => {
    expect(subtitleLines("Keeps water cold all day. Your logo on every one! #tuc https://x.y/z")).toEqual(["Keeps water cold all day.", "Your logo on every one!"]);
    expect(badgeFor("back_in_stock:abc:2026-12-28", "clean")).toBe("Back in stock");
    expect(badgeFor("", "sample")).toBe("Free sample");
    expect(badgeFor("", "clean")).toBe("");
  });
  it("builds FFmpeg's sound and size arguments", () => {
    const spec = cleanSpec({ images: ["https://a/1.jpg"], music: "soft" });
    expect(audioInput(spec, "").join(" ")).toContain("aevalsrc");
    expect(audioInput(cleanSpec({ images: ["https://a/1.jpg"] }), "").join(" ")).toContain("anullsrc");
    expect(audioInput({ ...spec, music: "own" }, "/tmp/m").slice(0, 2)).toEqual(["-stream_loop", "-1"]);
    expect(resizeArgs("in.mp4", "wide", "out.mp4").join(" ")).toContain("1920:1080");
  });
});
