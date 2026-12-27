/** The record of one look at the carrier's page, and when it deserves a warning. Pure, so it can be tested. */
export type CheckKind = "weekly" | "button" | "paste";

export interface TrackingChange {
  id: string;
  number: string;
  added: number;
  status: string | null;
  latest: string;
}

export interface TrackingCheck {
  id: string;
  kind: CheckKind;
  started_at: string;
  finished_at: string | null;
  checked: number;
  changes: TrackingChange[];
  review: number;
  missing: string[];
  unmatched: string[];
  failed: string[];
  problem: string;
}

const HOUR = 3_600_000;

/** What went wrong with the last full check, or null when all is well. A list pasted by hand does not count. */
export function checkWarning(checks: TrackingCheck[], now: number): string | null {
  const last = checks.filter((c) => c.kind !== "paste").sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
  if (!last) return null;
  const hours = (now - new Date(last.started_at).getTime()) / HOUR;
  if (!last.finished_at) return hours > 1 ? "The last DDU56 check stopped before it finished. Press Check all now." : null;
  if (last.problem) return `The last DDU56 check failed: ${last.problem}`;
  if (last.failed.length) return `DDU56 updates could not be read for ${last.failed.length} shipment${last.failed.length === 1 ? "" : "s"}. ${last.failed[0]}`;
  if (last.checked >= 3 && last.missing.length === last.checked) return "DDU56 found none of the tracking numbers. Its page may have changed.";
  if (hours > 9 * 24) return "DDU56 has not been checked for more than a week. Press Check all now.";
  return null;
}
