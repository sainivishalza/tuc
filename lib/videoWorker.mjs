/** The free worker's loop: ask the site for videos, make each one, send the file and say it is done. Prints no addresses or keys. */
import { cleanSpec, renderAll } from "./videoRender.mjs";

/**
 * @param {{ site: string, token: string, sharp: any, ffmpeg: string, fetcher?: typeof fetch, log?: (line: string) => void }} o
 * @returns {Promise<{ made: number, failed: number, refused?: number }>}
 */
export async function runWorker({ site, token, sharp, ffmpeg, fetcher = fetch, log = console.log }) {
  if (!token) {
    log("No VIDEO_WORKER_TOKEN set, so there is nothing to do.");
    return { made: 0, failed: 0 };
  }
  const auth = { Authorization: `Bearer ${token}` };
  const res = await fetcher(`${site}/api/video-jobs/next`, { method: "POST", headers: auth, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) {
    log(`The site did not hand out work (HTTP ${res.status}). Check that the free GitHub worker is chosen in Social agent settings and the key matches.`);
    return { made: 0, failed: 0, refused: res.status };
  }
  const { jobs = [] } = await res.json();
  log(`${jobs.length} video(s) to make.`);
  let made = 0;
  let failed = 0;
  for (const job of jobs) {
    if (typeof job?.id !== "string" || !/^[0-9a-f-]{36}$/.test(job.id) || typeof job.upload !== "string" || !job.upload.startsWith("https://")) continue;
    const report = (/** @type {object} */ body) => fetcher(`${site}/api/video-jobs/${job.id}`, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
    try {
      const { video: bytes, cover, extras } = await renderAll(cleanSpec(job.spec), { sharp, ffmpeg, fetcher });
      const send = (/** @type {string} */ url, /** @type {Buffer} */ body, /** @type {string} */ type) => fetcher(url, { method: "PUT", headers: { "Content-Type": type, "x-upsert": "true" }, body, signal: AbortSignal.timeout(300_000) });
      const put = await send(job.upload, bytes, "video/mp4");
      if (!put.ok) throw new Error(`storage did not take the video (HTTP ${put.status})`);
      // The cover and other sizes are extras: the video still counts if one of them is not taken.
      const uploads = job.uploads && typeof job.uploads === "object" ? job.uploads : {};
      /** @type {string[]} */
      const files = [];
      const extraFiles = /** @type {[string, Buffer, string][]} */ ([["cover", cover, "image/jpeg"], ...Object.entries(extras).map(([k, v]) => [k, v, "video/mp4"])]);
      for (const [name, body, type] of extraFiles) {
        const url = uploads[name];
        if (typeof url !== "string" || !url.startsWith("https://")) continue;
        const r = await send(url, body, type).catch(() => null);
        if (r?.ok) files.push(name);
      }
      const done = await report({ ok: true, files });
      if (done.ok) made++;
      else failed++;
      log(`Video ${job.id.slice(0, 8)}: ${done.ok ? "done" : `not saved (HTTP ${done.status})`}, ${Math.round(bytes.length / 1024)} KB.`);
    } catch (err) {
      failed++;
      const why = err instanceof Error ? err.message : "failed";
      await report({ ok: false, error: why }).catch(() => undefined);
      log(`Video ${job.id.slice(0, 8)} failed: ${why}`);
    }
  }
  return { made, failed };
}
