/** The free video worker proves who it is with the key made in Social agent settings. */
import "server-only";
import { safeCompare } from "@/lib/adminAuth";
import { socialSettings } from "@/lib/socialStore";

export async function workerAllowed(request: Request): Promise<boolean> {
  const settings = await socialSettings();
  if (settings.video_mode !== "github" || settings.video_worker_token.length < 32) return false;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return given.length > 0 && safeCompare(given, settings.video_worker_token);
}
