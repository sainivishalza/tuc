/** Small decisions the agent makes, kept apart so they can be tested. */
export function searchLines(text: string): string[] {
  return [...new Set(text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 3))].slice(0, 30);
}

/** The searches take turns, so each one gets used over the days. */
export function nextSearch(lines: string[], cursor: number): { query: string; cursor: number } | null {
  if (!lines.length) return null;
  const at = Math.abs(cursor) % lines.length;
  return { query: lines[at], cursor: (at + 1) % lines.length };
}
