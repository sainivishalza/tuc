/** Small decisions the agent makes, kept apart so they can be tested. */
export function searchLines(text: string): string[] {
  return [...new Set(text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 3))].slice(0, 30);
}

/** Conversations whose last word is the customer's: those are waiting for an answer. */
export function awaitingReply<T extends { channel: string; thread: string; direction: string; created_at: string }>(messages: T[]): T[] {
  const last = new Map<string, T>();
  for (const m of messages) {
    const key = `${m.channel}:${m.thread}`;
    const seen = last.get(key);
    if (!seen || m.created_at > seen.created_at) last.set(key, m);
  }
  return [...last.values()].filter((m) => m.direction === "in" && !isSystemSender(m.channel, m.thread)).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** Deals we answered that then went quiet, 7 to 45 days ago. The date is part of the key, so each silence gets one draft. */
export function quietDeals<T extends { id: string; email: string; status: string; created_at: string }>(deals: T[], sent: { thread: string; created_at: string }[], received: { thread: string; created_at: string }[], now: number): { deal: T; ref: string }[] {
  const latest = (rows: { thread: string; created_at: string }[], email: string) => rows.filter((r) => r.thread.toLowerCase() === email.toLowerCase()).map((r) => r.created_at).sort().at(-1);
  return deals.flatMap((deal) => {
    if (deal.status !== "contacted") return [];
    const ours = latest(sent, deal.email);
    const theirs = latest(received, deal.email);
    if (!ours || (theirs && theirs > ours)) return [];
    const days = (now - new Date(ours).getTime()) / 86_400_000;
    return days >= 7 && days <= 45 ? [{ deal, ref: `follow:${deal.id}:${ours.slice(0, 10)}` }] : [];
  });
}

/** The searches take turns, so each one gets used over the days. */
export function nextSearch(lines: string[], cursor: number): { query: string; cursor: number } | null {
  if (!lines.length) return null;
  const at = Math.abs(cursor) % lines.length;
  return { query: lines[at], cursor: (at + 1) % lines.length };
}

/** Mail from a machine (our hosting, social networks, anything "no-reply"), not from a customer. */
export function isSystemSender(channel: string, thread: string): boolean {
  if (channel !== "email") return false;
  return /no-?reply|do-?not-?reply|mailer-daemon|postmaster|notification|newsletter|@([a-z0-9-]+\.)*(hostinger\.com|instagram\.com|facebookmail\.com|facebook\.com|meta\.com)$/i.test(thread);
}
