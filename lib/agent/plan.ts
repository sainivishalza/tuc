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
  return [...last.values()].filter((m) => m.direction === "in").sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** The searches take turns, so each one gets used over the days. */
export function nextSearch(lines: string[], cursor: number): { query: string; cursor: number } | null {
  if (!lines.length) return null;
  const at = Math.abs(cursor) % lines.length;
  return { query: lines[at], cursor: (at + 1) % lines.length };
}
