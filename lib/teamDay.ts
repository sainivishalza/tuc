/** Deciding what comes first in the owner's day. Pure, so it can be tested. */
export interface Waiting {
  key: string;
  who: string;
  hours: number;
  escalate: boolean;
}

/** A customer waiting longer than this should not wait for the next round. */
export const ESCALATE_AFTER_HOURS = 24;

export function waitingList(messages: { channel: string; thread: string; sender_name?: string; created_at: string }[], now: number): Waiting[] {
  return messages
    .map((m) => {
      const hours = Math.max(0, Math.floor((now - new Date(m.created_at).getTime()) / 3_600_000));
      return { key: `${m.channel}:${m.thread}`, who: m.sender_name || m.thread, hours, escalate: hours >= ESCALATE_AFTER_HOURS };
    })
    .sort((a, b) => b.hours - a.hours);
}

export interface PlanCounts {
  lateTasks: number;
  hotBuyers: number;
  escalations: number;
  replyDrafts: number;
  newQuotes: number;
  postDrafts: number;
  moneyFlags: number;
  errors: number;
}

const STEPS: [keyof PlanCounts, string, string][] = [
  ["hotBuyers", "Call or write to hot buyers", "/admin/tasks"],
  ["escalations", "Answer customers waiting more than a day", "/admin/inbox"],
  ["newQuotes", "Quote new requests", "/admin/quote-requests"],
  ["lateTasks", "Clear late tasks", "/admin/tasks"],
  ["replyDrafts", "Read and approve reply drafts", "/admin/agent"],
  ["errors", "Look at website errors", "/admin/system"],
  ["postDrafts", "Read and approve posts", "/admin/posts"],
  ["moneyFlags", "Check money records", "/admin/finance"],
];

/** Customers first, then our own work. Steps with nothing waiting are left out. */
export function todaysPlan(counts: PlanCounts): { text: string; count: number; href: string }[] {
  return STEPS.filter(([key]) => counts[key] > 0).map(([key, text, href]) => ({ text, count: counts[key], href }));
}
