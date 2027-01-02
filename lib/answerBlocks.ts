/**
 * Answer blocks, the pure parts: one question people search, answered in two sentences under its own heading, and the
 * same text as FAQ markup, so the markup never says something the page does not show.
 */
export type Answer = { question: string; answer: string };
export type SearchRow = { keys: string[]; clicks: number; impressions: number; position: number; ctr?: number };
export type Suggestion = { path: string; question: string; query: string; impressions: number; clicks: number; position: number };

/** Google reads a short, focused list; more than this is better split over pages. */
export const MAX_ANSWERS = 5;

/** The same address however it was typed: no host, no language, no query, a leading slash and no trailing one. */
export function normalizePath(path: string, locales: readonly string[] = []): string {
  let p = path.trim();
  try {
    p = new URL(p, "https://x.invalid").pathname;
  } catch {
    p = p.split(/[?#]/)[0];
  }
  p = `/${p.replace(/^\/+|\/+$/g, "").toLowerCase()}`;
  const first = p.split("/")[1] ?? "";
  if (locales.includes(first)) p = p.slice(first.length + 1) || "/";
  return p === "" ? "/" : p;
}

/** "Can I buy from China" and "can i buy from china?" are the same question. */
export function questionKey(question: string): string {
  return question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function isQuestion(query: string): boolean {
  return /^(how|what|why|when|where|which|who|can|could|should|is|are|does|do|will|would)\b/i.test(query.trim()) || query.trim().endsWith("?");
}

/** A search as a heading: first letter up, "i" as "I", one question mark at the end when it asks something. */
export function headingFrom(query: string): string {
  const q = query.replace(/\s+/g, " ").trim();
  const heading = (q.charAt(0).toUpperCase() + q.slice(1)).replace(/\bi\b/g, "I");
  return isQuestion(q) ? `${heading.replace(/\?+$/, "")}?` : heading;
}

/** The page's own answers first (or after, for a page written to answer one question), repeats dropped, at most five. */
export function mergeAnswers(fromPage: (Answer | null)[], stored: Answer[], storedFirst = false): Answer[] {
  const own = fromPage.filter((a): a is Answer => !!a);
  const all = storedFirst ? [...stored, ...own] : [...own, ...stored];
  const seen = new Set<string>();
  return all
    .map((a) => ({ question: a.question.trim(), answer: a.answer.trim() }))
    .filter((a) => {
      const key = questionKey(a.question);
      if (!a.question || !a.answer || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_ANSWERS);
}

export function answerSchema(items: Answer[]) {
  if (!items.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((a) => ({ "@type": "Question", name: a.question, acceptedAnswer: { "@type": "Answer", text: a.answer } })),
  };
}

/** Words that do not change what is asked, so "can I buy" and "can you buy" are one question. */
const FILLER = new Set(["i", "you", "we", "one", "a", "an", "the", "to", "of", "in", "is", "it", "can", "do", "does", "how", "much", "buy", "get"]);
export function sameQuestion(query: string): string {
  return questionKey(query).split(" ").filter((w) => !FILLER.has(w)).sort().join(" ");
}

const NOT_FOR_SEARCH = /^\/(admin|portal|supplier-portal|api|quote|review|unsubscribe|alerts)(\/|$)/;

/**
 * Searches that show one of our pages near the top but get almost no clicks, as questions for that page. Tools that fill
 * one word into the same sentence again and again (five or more with no click) are dropped; people do not search that way.
 */
export function suggestFromRows(rows: SearchRow[], opts: { host: string; brand: string; locales: readonly string[]; min?: number; perPage?: number; max?: number }): Suggestion[] {
  const { min = 10, perPage = 3, max = 20 } = opts;
  const host = opts.host.replace(/^www\./, "");
  const brand = questionKey(opts.brand);
  // rows come as [page, query] from the existing Search Console read
  const flat = rows.map((r) => ({ page: r.keys[0] ?? "", query: r.keys[1] ?? "", clicks: r.clicks, impressions: r.impressions, position: r.position }))
    .filter((r) => r.page && r.query);

  const clicked = new Map<string, number>();
  for (const r of flat) clicked.set(r.query, (clicked.get(r.query) ?? 0) + r.clicks);
  const shapes = new Map<string, Set<string>>();
  for (const q of new Set(flat.map((r) => r.query))) {
    const words = questionKey(q).split(" ");
    words.slice(0, -1).forEach((_, n) => {
      const shape = words.map((w, i) => (i === n ? "*" : w)).join(" ");
      (shapes.get(shape) ?? shapes.set(shape, new Set()).get(shape)!).add(q);
    });
  }
  const spam = new Set<string>();
  for (const qs of shapes.values()) if (qs.size >= 5 && [...qs].every((q) => !clicked.get(q))) qs.forEach((q) => spam.add(q));

  const groups = new Map<string, { path: string; query: string; top: number; impressions: number; clicks: number; weighted: number }>();
  for (const r of flat) {
    let h = "";
    try {
      h = new URL(r.page).hostname.replace(/^www\./, "");
    } catch {
      continue;
    }
    const path = normalizePath(r.page, opts.locales);
    const ctr = r.impressions ? r.clicks / r.impressions : 0;
    if (h !== host || NOT_FOR_SEARCH.test(path) || spam.has(r.query) || (brand && questionKey(r.query).includes(brand))) continue;
    // Each row must be near the top; how often it was shown is counted over the whole group below, so translated copies add up.
    if (r.position < 4 || r.position > 20 || ctr >= 0.02) continue;
    if (!isQuestion(r.query) && r.query.trim().split(/\s+/).length < 6) continue;
    const key = `${path}|${sameQuestion(r.query)}`;
    const g = groups.get(key) ?? { path, query: r.query, top: 0, impressions: 0, clicks: 0, weighted: 0 };
    if (r.impressions > g.top) { g.top = r.impressions; g.query = r.query; }
    g.impressions += r.impressions;
    g.clicks += r.clicks;
    g.weighted += r.position * r.impressions;
    groups.set(key, g);
  }

  const count = new Map<string, number>();
  return [...groups.values()]
    .filter((g) => g.impressions >= min && g.clicks / g.impressions < 0.02)
    .sort((a, b) => b.impressions - a.impressions)
    .filter((g) => {
      const n = count.get(g.path) ?? 0;
      if (n >= perPage) return false;
      count.set(g.path, n + 1);
      return true;
    })
    .slice(0, max)
    .map((g) => ({ path: g.path, question: headingFrom(g.query), query: g.query.slice(0, 250), impressions: g.impressions, clicks: g.clicks, position: Math.round((g.weighted / g.impressions) * 10) / 10 }));
}
