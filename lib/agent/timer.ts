/** Runs the agent every 15 minutes inside the site's own process, so it needs no outside scheduler. It does nothing while switched off in Admin. */
import "server-only";
import { runAgent } from "@/lib/agent/run";
import { recordCronRun } from "@/lib/cronHealth";
import { runDueJobs } from "@/lib/dailyJobs";

let busy = false;

export async function agentTick(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    const run = await runAgent();
    if (!run.off) await recordCronRun("agent", !run.problem, run.problem);
  } catch (err) {
    await recordCronRun("agent", false, err instanceof Error ? err.message : "failed").catch(() => undefined);
  } finally {
    await runDueJobs().catch((err) => console.error("[daily]", err));
    busy = false;
  }
}

export function startAgentTimer(): void {
  // Drafts belong to the live site only; a copy on a developer's computer must not write them.
  if (process.env.NODE_ENV !== "production") return;
  setTimeout(agentTick, 60_000).unref();
  setInterval(agentTick, 15 * 60_000).unref();
}
