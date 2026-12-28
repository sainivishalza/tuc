/** Makes a short upright product video with free tools only: sharp draws each frame, FFmpeg joins them.
 * Plain JavaScript, so the same code runs inside the site and in the free GitHub worker (scripts/video-worker.mjs). */
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const WIDTH = 1080;
export const HEIGHT = 1920;
export const MAX_SECONDS = 30;
const MAX_IMAGES = 8;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_SOURCE_VIDEO_BYTES = 150 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export const CTA = {
  en: "Ask on WhatsApp for price and MOQ",
  hi: "कीमत और MOQ के लिए WhatsApp करें",
};

/**
 * @typedef {{ title: string, line: string, site: string, images: string[], video: string, seconds: number }} VideoSpec
 */

/** Keeps a spec to what the renderer can safely use. */
export function cleanSpec(/** @type {any} */ raw) {
  const text = (/** @type {unknown} */ v, /** @type {number} */ max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");
  const https = (/** @type {unknown} */ v) => typeof v === "string" && /^https:\/\/[^\s]+$/.test(v);
  const images = Array.isArray(raw?.images) ? raw.images.filter(https).slice(0, MAX_IMAGES) : [];
  const seconds = Math.min(6, Math.max(2, Math.round(Number(raw?.seconds) || 3)));
  return /** @type {VideoSpec} */ ({ title: text(raw?.title, 70), line: text(raw?.line, 60) || CTA.en, site: text(raw?.site, 40) || "theuniquechoice.com", images, video: https(raw?.video) ? raw.video : "", seconds });
}

/** Why this spec cannot become a video, or null. */
export function specProblem(/** @type {VideoSpec} */ spec) {
  if (!spec.video && spec.images.length === 0) return "a video needs at least one photo or a video address";
  return null;
}

const xml = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Breaks a title into at most three lines that fit the frame. */
export function wrap(/** @type {string} */ text, perLine = 22, lines = 3) {
  const out = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if ((current + " " + word).trim().length > perLine && current) {
      out.push(current);
      current = word;
    } else current = (current + " " + word).trim();
  }
  if (current) out.push(current);
  if (out.length > lines) {
    const kept = out.slice(0, lines);
    kept[lines - 1] = `${kept[lines - 1].slice(0, perLine - 1)}…`;
    return kept;
  }
  return out;
}

/** Shrinks the ask so it always fits inside its green button. */
export const ctaSize = (/** @type {string} */ line) => Math.max(28, Math.min(46, Math.floor(1350 / Math.max(1, [...line].length))));

/** The words on top of every frame: the title above, the ask and the site below. Transparent elsewhere. */
export function overlaySvg(/** @type {VideoSpec} */ spec) {
  const font = "Noto Sans Devanagari, Noto Sans, DejaVu Sans, sans-serif";
  const title = wrap(spec.title).map((l, i) => `<text x="540" y="${190 + i * 86}" font-size="72" font-weight="700" text-anchor="middle" fill="#ffffff" font-family="${font}">${xml(l)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="b" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.8"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
<rect x="0" y="0" width="${WIDTH}" height="520" fill="url(#t)"/>
<rect x="0" y="${HEIGHT - 560}" width="${WIDTH}" height="560" fill="url(#b)"/>
${title}
<rect x="90" y="${HEIGHT - 400}" width="900" height="130" rx="65" fill="#25D366"/>
<text x="540" y="${HEIGHT - 318}" font-size="${ctaSize(spec.line)}" font-weight="700" text-anchor="middle" fill="#ffffff" font-family="${font}">${xml(spec.line)}</text>
<text x="540" y="${HEIGHT - 170}" font-size="54" font-weight="700" text-anchor="middle" fill="#ffffff" font-family="${font}">${xml(spec.site)}</text>
</svg>`;
}

/** One frame: the photo blurred to fill the back, the photo itself whole in the middle, and the words on top. */
export async function makeFrame(/** @type {any} */ sharp, /** @type {Buffer} */ photo, /** @type {Buffer} */ overlay) {
  const back = await sharp(photo).rotate().resize(WIDTH, HEIGHT, { fit: "cover" }).blur(40).modulate({ brightness: 0.6 }).toBuffer();
  // The photo sits between the title and the button, so neither covers it.
  const front = await sharp(photo).rotate().resize(1000, 880, { fit: "inside", withoutEnlargement: false }).png().toBuffer();
  const meta = await sharp(front).metadata();
  const left = Math.round((WIDTH - (meta.width ?? 1000)) / 2);
  const top = Math.round(540 + (880 - (meta.height ?? 880)) / 2);
  return sharp(back).composite([{ input: front, left, top }, { input: overlay, left: 0, top: 0 }]).png().toBuffer();
}

/** FFmpeg's arguments for a slideshow of frames, each shown for some seconds with a slow zoom, plus a silent sound track. */
export function slideshowArgs(/** @type {string[]} */ frames, /** @type {number} */ seconds, /** @type {string} */ out, fps = 30) {
  const per = Math.max(1, Math.min(seconds, Math.floor(MAX_SECONDS / Math.max(1, frames.length))));
  const inputs = frames.flatMap((f) => ["-loop", "1", "-t", String(per), "-i", f]);
  const n = frames.length;
  const parts = frames.map((_, i) => `[${i}:v]scale=${WIDTH * 2}:${HEIGHT * 2},zoompan=z='min(zoom+0.0007,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${per * fps}:s=${WIDTH}x${HEIGHT}:fps=${fps},setsar=1[v${i}]`);
  const join = `${frames.map((_, i) => `[v${i}]`).join("")}concat=n=${n}:v=1:a=0,format=yuv420p[out]`;
  return ["-y", ...inputs, "-f", "lavfi", "-t", String(per * n), "-i", "anullsrc=r=44100:cl=stereo", "-filter_complex", [...parts, join].join(";"), "-map", "[out]", "-map", `${n}:a`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", String(fps), "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", out];
}

/** FFmpeg's arguments for a supplier's own video: fitted upright, cut to 30 seconds, with the words on top. Its sound is left out, since supplier videos often carry music that is not ours to use. */
export function sourceVideoArgs(/** @type {string} */ video, /** @type {string} */ overlay, /** @type {string} */ out) {
  return ["-y", "-i", video, "-i", overlay, "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", String(MAX_SECONDS), "-filter_complex", `[0:v]scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=30[b];[b][1:v]overlay=0:0,format=yuv420p[out]`, "-map", "[out]", "-map", "2:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", out];
}

/** Runs FFmpeg, stopping it after five minutes. */
export function runFfmpeg(/** @type {string} */ ffmpeg, /** @type {string[]} */ args, timeoutMs = 300_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, ["-hide_banner", "-loglevel", "error", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.on("error", (e) => { clearTimeout(timer); reject(new Error(`FFmpeg could not start: ${e.message}`)); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(undefined);
      else reject(new Error(`FFmpeg stopped (${code ?? "timeout"}): ${err.trim().slice(-300)}`));
    });
  });
}

/** Whether FFmpeg can be started here. */
export async function ffmpegWorks(/** @type {string} */ ffmpeg) {
  try {
    await runFfmpeg(ffmpeg, ["-version"], 15_000);
    return true;
  } catch {
    return false;
  }
}

/** Fetches a file from a public https address, refusing anything too big or of the wrong kind. */
export async function fetchFile(/** @type {string} */ url, /** @type {"image" | "video"} */ kind, fetcher = fetch) {
  if (!/^https:\/\//.test(url)) throw new Error("only https addresses are fetched");
  const max = kind === "image" ? MAX_IMAGE_BYTES : MAX_SOURCE_VIDEO_BYTES;
  const res = await fetcher(url, { signal: AbortSignal.timeout(60_000), redirect: "follow" });
  if (!res.ok) throw new Error(`a ${kind} could not be fetched (HTTP ${res.status})`);
  const type = res.headers.get("content-type") ?? "";
  if (type && !type.startsWith(`${kind}/`) && !type.startsWith("application/octet-stream")) throw new Error(`an address did not give a ${kind}`);
  if (Number(res.headers.get("content-length") ?? 0) > max) throw new Error(`a ${kind} is too big`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > max) throw new Error(`a ${kind} is too big`);
  return bytes;
}

/** The whole job: fetch, draw, join. Gives the MP4's bytes. */
export async function renderVideo(/** @type {VideoSpec} */ spec, /** @type {{ sharp: any, ffmpeg: string, fetcher?: typeof fetch }} */ tools) {
  const problem = specProblem(spec);
  if (problem) throw new Error(problem);
  const dir = await mkdtemp(join(tmpdir(), "tuc-video-"));
  try {
    const overlay = await tools.sharp(Buffer.from(overlaySvg(spec))).png().toBuffer();
    const out = join(dir, "out.mp4");
    if (spec.video) {
      const overlayPath = join(dir, "overlay.png");
      const sourcePath = join(dir, "source");
      await writeFile(overlayPath, overlay);
      await writeFile(sourcePath, await fetchFile(spec.video, "video", tools.fetcher));
      await runFfmpeg(tools.ffmpeg, sourceVideoArgs(sourcePath, overlayPath, out));
    } else {
      const frames = [];
      for (const [i, url] of spec.images.entries()) {
        const photo = await fetchFile(url, "image", tools.fetcher);
        const path = join(dir, `frame${i}.png`);
        await writeFile(path, await makeFrame(tools.sharp, photo, overlay));
        frames.push(path);
      }
      await runFfmpeg(tools.ffmpeg, slideshowArgs(frames, spec.seconds, out));
    }
    const bytes = await readFile(out);
    if (bytes.length > MAX_VIDEO_BYTES) throw new Error("the finished video is bigger than 100 MB");
    return bytes;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
