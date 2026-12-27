import { isAdminRequest } from "@/lib/adminAuth";
import { recordCronRun } from "@/lib/cronHealth";
import { collectBackup, latestBackup } from "@/lib/autoBackup";
import { formPassword, lockedDownload, MIN_PASSWORD } from "@/lib/lockedFile";

export const dynamic = "force-dynamic";

/** The tables, locked with a password typed on the System page. ?stored=latest gives the newest copy the site made by itself. */
export async function POST(request: Request) {
  if (!(await isAdminRequest())) return new Response("Not authenticated", { status: 401 });
  const password = await formPassword(request);
  if (!password) return new Response(`Choose a password of at least ${MIN_PASSWORD} characters.`, { status: 422 });
  if (new URL(request.url).searchParams.get("stored")) {
    const saved = await latestBackup();
    return saved ? lockedDownload(Buffer.from(saved.json), `unique-choice-backup-${saved.name}.json`, password) : new Response("No stored copy yet.", { status: 404 });
  }
  const copy = await collectBackup();
  // Kept in the cron table so the System page can say when the last copy was taken.
  await recordCronRun("backup", copy.missing.length === 0, copy.missing.join("; ").slice(0, 500) || undefined);
  return lockedDownload(Buffer.from(JSON.stringify(copy)), `unique-choice-backup-${copy.takenAt.slice(0, 10)}.json`, password);
}
