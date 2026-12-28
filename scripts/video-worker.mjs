/** The free video maker, run by GitHub Actions (see .github/workflows/social-videos.yml).
 * It needs only VIDEO_WORKER_TOKEN, the key made in Admin, Social agent. */
import { createRequire } from "node:module";
import { runWorker } from "../lib/videoWorker.mjs";

// sharp is installed on its own by the workflow, so the whole site need not be.
const sharp = createRequire(process.env.SHARP_FROM || import.meta.url)("sharp");

runWorker({ site: process.env.SITE_URL || "https://theuniquechoice.com", token: process.env.VIDEO_WORKER_TOKEN || "", sharp, ffmpeg: process.env.FFMPEG_PATH || "ffmpeg" })
  .then((r) => { if (r.refused === 403) process.exitCode = 1; })
  .catch((err) => {
    console.log(`The worker stopped: ${err instanceof Error ? err.message : err}`);
    process.exitCode = 1;
  });
