/** Work done once a day inside the site's own process. Each job's last run is kept, so a restart does not repeat it. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { recordCronRun } from "@/lib/cronHealth";
import { runAlerts } from "@/lib/alerts/run";
import { noteEndingChecks } from "@/lib/crm/expiry";
import { checkOlderPhotos } from "@/lib/photoCheck";
import { runSocialPosts } from "@/lib/social";
import { runSocialDrafts, runSocialStats } from "@/lib/socialAgent";
import { renderOnServer } from "@/lib/socialVideo";
import { checkBackup, checkLinks } from "@/lib/siteChecks";
import { sendFormReminders } from "@/lib/crm/reminders";
import { storeBackup } from "@/lib/autoBackup";
import { lockSavedKeys } from "@/lib/lockSavedKeys";
import { forgetOldMarks } from "@/lib/authMarks";
import { getDailyDigestData } from "@/lib/digest";
import { notifyDailyDigest } from "@/lib/notify";
import { sendQuoteRequestFollowUps, sendSourcingRequestFollowUps } from "@/lib/followUp";
import { syncDdu56 } from "@/lib/ddu56/sync";

const HOURS = 3_600_000;

async function sendDigest(): Promise<void> {
  await notifyDailyDigest(await getDailyDigestData());
  await sendQuoteRequestFollowUps();
  await sendSourcingRequestFollowUps();
}
const JOBS: { name: string; everyHours: number; retryHours?: number; run: () => Promise<unknown> }[] = [
  { name: "alerts", everyHours: 23, run: runAlerts },
  { name: "form-reminders", everyHours: 6, run: sendFormReminders },
  { name: "ddu56-tracking", everyHours: 7 * 24, retryHours: 24, run: syncDdu56 },
  { name: "ending-checks", everyHours: 23, run: noteEndingChecks },
  { name: "photo-check", everyHours: 6, run: checkOlderPhotos },
  { name: "social-posts", everyHours: 0.1, run: runSocialPosts },
  // Drafts and reply drafts only. They wait in Admin for the owner; nothing is posted or sent here.
  { name: "social-drafts", everyHours: 0.1, run: () => runSocialDrafts() },
  { name: "social-stats", everyHours: 23, run: () => runSocialStats() },
  // Only when "this server" is chosen for videos; the free GitHub worker makes them otherwise.
  { name: "social-videos", everyHours: 0.1, run: () => renderOnServer() },
  { name: "link-check", everyHours: 7 * 24, run: checkLinks },
  { name: "backup-check", everyHours: 30 * 24, run: checkBackup },
  { name: "auto-backup", everyHours: 23, retryHours: 6, run: storeBackup },
  { name: "lock-keys", everyHours: 23, retryHours: 1, run: lockSavedKeys },
  { name: "tidy-marks", everyHours: 23, run: forgetOldMarks },
  // The summary goes to the owner's own address. Follow-ups to customers send only when switched on.
  { name: "digest", everyHours: 23, run: sendDigest },
];

export async function runDueJobs(now = Date.now()): Promise<string[]> {
  const { data, error } = await getSupabaseAdminClient().from("cron_runs").select("name, last_run_at, last_ok").in("name", JOBS.map((j) => j.name));
  // Without knowing what already ran, running again could write to people twice.
  if (error) return [];
  const last = new Map((data ?? []).map((r) => [String(r.name), new Date(r.last_run_at).getTime()]));
  const failed = new Set((data ?? []).filter((r) => r.last_ok === false).map((r) => String(r.name)));
  const ran: string[] = [];
  for (const job of JOBS) {
    if (now - (last.get(job.name) ?? 0) < (failed.has(job.name) ? (job.retryHours ?? job.everyHours) : job.everyHours) * HOURS) continue;
    try {
      await job.run();
      await recordCronRun(job.name, true);
    } catch (err) {
      await recordCronRun(job.name, false, err instanceof Error ? err.message : "failed");
    }
    ran.push(job.name);
  }
  return ran;
}
