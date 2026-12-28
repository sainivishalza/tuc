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

/** Free music made by FFmpeg itself, so no song's rights are ever in question. "own" is a file the owner uploaded and said is theirs to use. */
export const MUSIC = {
  soft: "aevalsrc='0.05*sin(2*PI*220*t)*(0.7+0.3*sin(2*PI*0.2*t))+0.035*sin(2*PI*277.18*t)+0.035*sin(2*PI*329.63*t)+0.02*sin(2*PI*440*t)*(0.5+0.5*sin(2*PI*0.5*t))':s=44100:c=stereo",
  bright: "aevalsrc='0.045*sin(2*PI*523.25*t)*(0.5+0.5*sin(2*PI*2*t))+0.04*sin(2*PI*659.25*t)*(0.5+0.5*sin(2*PI*2*t+PI))+0.03*sin(2*PI*783.99*t)*(0.5+0.5*sin(2*PI*t))+0.03*sin(2*PI*261.63*t)':s=44100:c=stereo",
};
export const SIZES = { square: [1080, 1080], wide: [1920, 1080] };

/**
 * @typedef {{ title: string, line: string, site: string, images: string[], video: string, seconds: number, badge: string, lines: string[], music: "none" | "soft" | "bright" | "own", music_url: string, sizes: ("square" | "wide")[] }} VideoSpec
 */

/** Keeps a spec to what the renderer can safely use. */
export function cleanSpec(/** @type {any} */ raw) {
  const text = (/** @type {unknown} */ v, /** @type {number} */ max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");
  const https = (/** @type {unknown} */ v) => typeof v === "string" && /^https:\/\/[^\s]+$/.test(v);
  const images = Array.isArray(raw?.images) ? raw.images.filter(https).slice(0, MAX_IMAGES) : [];
  const seconds = Math.min(6, Math.max(2, Math.round(Number(raw?.seconds) || 3)));
  const lines = Array.isArray(raw?.lines) ? raw.lines.map((/** @type {unknown} */ l) => text(l, 60)).filter(Boolean).slice(0, MAX_IMAGES) : [];
  const music = ["soft", "bright", "own"].includes(raw?.music) ? raw.music : "none";
  const musicUrl = https(raw?.music_url) ? raw.music_url : "";
  const sizes = Array.isArray(raw?.sizes) ? [...new Set(raw.sizes.filter((/** @type {unknown} */ z) => z === "square" || z === "wide"))] : [];
  return /** @type {VideoSpec} */ ({
    title: text(raw?.title, 70), line: text(raw?.line, 60) || CTA.en, site: text(raw?.site, 40) || "theuniquechoice.com", images, video: https(raw?.video) ? raw.video : "", seconds,
    badge: text(raw?.badge, 24), lines,
    // Own music needs its file; without one the video stays silent.
    music: music === "own" && !musicUrl ? "none" : music, music_url: music === "own" ? musicUrl : "", sizes,
  });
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
export function overlaySvg(/** @type {VideoSpec} */ spec, index = 0) {
  const font = "Noto Sans Devanagari, Noto Sans, DejaVu Sans, sans-serif";
  const badge = spec.badge ? `<rect x="60" y="56" width="${Math.min(960, 60 + [...spec.badge].length * 26)}" height="76" rx="38" fill="#F59E0B"/><text x="${60 + Math.min(960, 60 + [...spec.badge].length * 26) / 2}" y="108" font-size="44" font-weight="700" text-anchor="middle" fill="#111111" font-family="${font}">${xml(spec.badge)}</text>` : "";
  const said = spec.lines.length ? wrap(spec.lines[index % spec.lines.length], 30, 2) : [];
  // A caption line for people who watch without sound, just above the button.
  const caption = said.length ? `<rect x="70" y="1355" width="940" height="${34 + said.length * 58}" rx="24" fill="#000000" fill-opacity="0.55"/>${said.map((l, i) => `<text x="540" y="${1403 + i * 58}" font-size="46" font-weight="600" text-anchor="middle" fill="#ffffff" font-family="${font}">${xml(l)}</text>`).join("")}` : "";
  const top = spec.badge ? 230 : 190;
  const title = wrap(spec.title).map((l, i) => `<text x="540" y="${top + i * 86}" font-size="72" font-weight="700" text-anchor="middle" fill="#ffffff" font-family="${font}">${xml(l)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="b" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.8"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
<rect x="0" y="0" width="${WIDTH}" height="520" fill="url(#t)"/>
<rect x="0" y="${HEIGHT - 560}" width="${WIDTH}" height="560" fill="url(#b)"/>
${badge}
${title}
${caption}
<rect x="90" y="${HEIGHT - 400}" width="900" height="130" rx="65" fill="#25D366"/>
<text x="540" y="${HEIGHT - 318}" font-size="${ctaSize(spec.line)}" font-weight="700" text-anchor="middle" fill="#ffffff" font-family="${font}">${xml(spec.line)}</text>
<text x="540" y="${HEIGHT - 170}" font-size="54" font-weight="700" text-anchor="middle" fill="#ffffff" font-family="${font}">${xml(spec.site)}</text>
</svg>`;
}

/** One frame: the photo blurred to fill the back, the photo itself whole in the middle, and the words on top. */
export async function makeFrame(/** @type {any} */ sharp, /** @type {Buffer} */ photo, /** @type {Buffer} */ overlay) {
  const back = await sharp(photo).rotate().resize(WIDTH, HEIGHT, { fit: "cover" }).blur(40).modulate({ brightness: 0.6 }).toBuffer();
  // The photo sits between the title and the caption line, so nothing covers it.
  const front = await sharp(photo).rotate().resize(1000, 800, { fit: "inside", withoutEnlargement: false }).png().toBuffer();
  const meta = await sharp(front).metadata();
  const left = Math.round((WIDTH - (meta.width ?? 1000)) / 2);
  const top = Math.round(540 + (800 - (meta.height ?? 800)) / 2);
  return sharp(back).composite([{ input: front, left, top }, { input: overlay, left: 0, top: 0 }]).png().toBuffer();
}

/** The sound track's input: silence, FFmpeg's own free music, or the owner's file played on a loop. */
export function audioInput(/** @type {VideoSpec} */ spec, /** @type {string} */ ownPath) {
  if (spec.music === "own" && ownPath) return ["-stream_loop", "-1", "-i", ownPath];
  if (spec.music === "soft" || spec.music === "bright") return ["-f", "lavfi", "-i", MUSIC[spec.music]];
  return ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"];
}

/** Music fades in, sits under any words, and fades out at the end. */
export function audioFilter(/** @type {number} */ input, /** @type {VideoSpec} */ spec, /** @type {number} */ total) {
  if (spec.music === "none") return `[${input}:a]anull[aout]`;
  const end = total > 3 ? `,afade=t=out:st=${(total - 1.5).toFixed(1)}:d=1.5` : "";
  return `[${input}:a]aresample=44100,volume=${spec.music === "own" ? "0.7" : "1.8"},afade=t=in:d=1${end}[aout]`;
}

/** FFmpeg's arguments for a slideshow of frames, each shown for some seconds with a slow zoom, plus a silent sound track. */
export function slideshowArgs(/** @type {string[]} */ frames, /** @type {number} */ seconds, /** @type {string} */ out, fps = 30, /** @type {VideoSpec | null} */ spec = null, ownPath = "") {
  const per = Math.max(1, Math.min(seconds, Math.floor(MAX_SECONDS / Math.max(1, frames.length))));
  const inputs = frames.flatMap((f) => ["-loop", "1", "-t", String(per), "-i", f]);
  const n = frames.length;
  const parts = frames.map((_, i) => `[${i}:v]scale=${WIDTH * 2}:${HEIGHT * 2},zoompan=z='min(zoom+0.0007,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${per * fps}:s=${WIDTH}x${HEIGHT}:fps=${fps},setsar=1[v${i}]`);
  const join = `${frames.map((_, i) => `[v${i}]`).join("")}concat=n=${n}:v=1:a=0,format=yuv420p[out]`;
  const sound = spec ? audioInput(spec, ownPath) : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"];
  const audio = spec ? audioFilter(n, spec, per * n) : `[${n}:a]anull[aout]`;
  return ["-y", ...inputs, "-t", String(per * n), ...sound, "-filter_complex", [...parts, join, audio].join(";"), "-map", "[out]", "-map", "[aout]", "-t", String(per * n), "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", String(fps), "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", out];
}

/** FFmpeg's arguments for a supplier's own video: fitted upright, cut to 30 seconds, with the words on top. Its sound is left out, since supplier videos often carry music that is not ours to use. */
export function sourceVideoArgs(/** @type {string} */ video, /** @type {string} */ overlay, /** @type {string} */ out, /** @type {VideoSpec | null} */ spec = null, ownPath = "") {
  const sound = spec ? audioInput(spec, ownPath) : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"];
  const audio = spec && spec.music !== "none" ? `[2:a]aresample=44100,volume=0.8,afade=t=in:d=1[aout]` : "[2:a]anull[aout]";
  return ["-y", "-i", video, "-i", overlay, ...sound, "-t", String(MAX_SECONDS), "-filter_complex", `[0:v]scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=30[b];[b][1:v]overlay=0:0,format=yuv420p[out];${audio}`, "-map", "[out]", "-map", "[aout]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", out];
}

/** FFmpeg's arguments for another size made from the upright video: the video whole in the middle, its own picture blurred behind. */
export function resizeArgs(/** @type {string} */ input, /** @type {"square" | "wide"} */ size, /** @type {string} */ out) {
  const [w, h] = SIZES[size];
  return ["-y", "-i", input, "-filter_complex", `[0:v]split[a][b];[a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=30:5,eq=brightness=-0.15[bg];[b]scale=-2:${h}[fg];[bg][fg]overlay=(W-w)/2:0,format=yuv420p[out]`, "-map", "[out]", "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out];
}

/** FFmpeg's arguments for the cover picture: one frame from the start of the video. */
export const coverArgs = (/** @type {string} */ input, /** @type {string} */ out) => ["-y", "-ss", "0.8", "-i", input, "-frames:v", "1", "-q:v", "3", out];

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
export async function fetchFile(/** @type {string} */ url, /** @type {"image" | "video" | "audio"} */ kind, fetcher = fetch) {
  if (!/^https:\/\//.test(url)) throw new Error("only https addresses are fetched");
  const max = kind === "image" ? MAX_IMAGE_BYTES : kind === "audio" ? 20 * 1024 * 1024 : MAX_SOURCE_VIDEO_BYTES;
  const res = await fetcher(url, { signal: AbortSignal.timeout(60_000), redirect: "follow" });
  if (!res.ok) throw new Error(`a ${kind} could not be fetched (HTTP ${res.status})`);
  const type = res.headers.get("content-type") ?? "";
  if (type && !type.startsWith(`${kind}/`) && !type.startsWith("application/octet-stream")) throw new Error(`an address did not give a ${kind}`);
  if (Number(res.headers.get("content-length") ?? 0) > max) throw new Error(`a ${kind} is too big`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > max) throw new Error(`a ${kind} is too big`);
  return bytes;
}

/**
 * The whole job: fetch, draw, join, then the cover picture and any other sizes.
 * @returns {Promise<{ video: Buffer, cover: Buffer, extras: Partial<Record<"square" | "wide", Buffer>> }>}
 */
export async function renderAll(/** @type {VideoSpec} */ spec, /** @type {{ sharp: any, ffmpeg: string, fetcher?: typeof fetch }} */ tools) {
  const problem = specProblem(spec);
  if (problem) throw new Error(problem);
  const dir = await mkdtemp(join(tmpdir(), "tuc-video-"));
  try {
    const out = join(dir, "out.mp4");
    let ownPath = "";
    if (spec.music === "own" && spec.music_url) {
      ownPath = join(dir, "music");
      await writeFile(ownPath, await fetchFile(spec.music_url, "audio", tools.fetcher));
    }
    const overlayFor = async (/** @type {number} */ i) => tools.sharp(Buffer.from(overlaySvg(spec, i))).png().toBuffer();
    if (spec.video) {
      const overlayPath = join(dir, "overlay.png");
      const sourcePath = join(dir, "source");
      await writeFile(overlayPath, await overlayFor(0));
      await writeFile(sourcePath, await fetchFile(spec.video, "video", tools.fetcher));
      await runFfmpeg(tools.ffmpeg, sourceVideoArgs(sourcePath, overlayPath, out, spec, ownPath));
    } else {
      const frames = [];
      for (const [i, url] of spec.images.entries()) {
        const photo = await fetchFile(url, "image", tools.fetcher);
        const path = join(dir, `frame${i}.png`);
        await writeFile(path, await makeFrame(tools.sharp, photo, await overlayFor(i)));
        frames.push(path);
      }
      await runFfmpeg(tools.ffmpeg, slideshowArgs(frames, spec.seconds, out, 30, spec, ownPath));
    }
    const video = await readFile(out);
    if (video.length > MAX_VIDEO_BYTES) throw new Error("the finished video is bigger than 100 MB");
    const coverPath = join(dir, "cover.jpg");
    await runFfmpeg(tools.ffmpeg, coverArgs(out, coverPath));
    const cover = await readFile(coverPath);
    /** @type {Partial<Record<"square" | "wide", Buffer>>} */
    const extras = {};
    for (const size of spec.sizes) {
      const path = join(dir, `${size}.mp4`);
      await runFfmpeg(tools.ffmpeg, resizeArgs(out, size, path));
      const bytes = await readFile(path);
      if (bytes.length <= MAX_VIDEO_BYTES) extras[size] = bytes;
    }
    return { video, cover, extras };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Just the upright video's bytes. */
export async function renderVideo(/** @type {VideoSpec} */ spec, /** @type {{ sharp: any, ffmpeg: string, fetcher?: typeof fetch }} */ tools) {
  return (await renderAll(spec, tools)).video;
}
