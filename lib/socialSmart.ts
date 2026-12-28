/** The agent's judgement, kept apart so it can be tested: which products to post next, which opening line (hook) to use,
 * and which claims in a draft are risky enough to hold it for the owner. It learns only from this site's own numbers. */

export interface ProductSignals {
  views: number;
  clicks: number;
  questions: number;
  /** Visitors the product's earlier posts brought to the site. */
  postVisits: number;
  /** How many times it was posted before. */
  posts: number;
  /** Visitors who asked to hear about it (price or stock alerts). */
  saves?: number;
}

export interface RankInput {
  id: string;
  image_urls: string[];
  created_at: string;
  category_name?: string | null;
}

/** A product's score: what visitors did with it, what its posts brought, how new it is, and a small lift for its category's results. */
export function productScore(signals: ProductSignals, createdAt: string, categoryLift: number, now: number): number {
  const days = Math.max(0, (now - Date.parse(createdAt)) / 86_400_000);
  const fresh = days < 14 ? 3 : days < 60 ? 1 : 0;
  const neverPosted = signals.posts === 0 ? 2 : 0;
  return signals.views * 1 + signals.clicks * 3 + signals.questions * 5 + (signals.saves ?? 0) * 4 + signals.postVisits * 2 + fresh + neverPosted + categoryLift;
}

/** Products to post next, best first: photos needed, nothing posted in the last 30 days. */
export function rankProducts<T extends RankInput>(products: T[], signals: Map<string, ProductSignals>, recent: Set<string>, now: number, count: number): T[] {
  const empty: ProductSignals = { views: 0, clicks: 0, questions: 0, postVisits: 0, posts: 0 };
  // A category whose posts brought visitors lifts its other products a little.
  const byCategory = new Map<string, { visits: number; posts: number }>();
  for (const p of products) {
    const s = signals.get(p.id);
    if (!s || !p.category_name) continue;
    const c = byCategory.get(p.category_name) ?? { visits: 0, posts: 0 };
    byCategory.set(p.category_name, { visits: c.visits + s.postVisits, posts: c.posts + s.posts });
  }
  const lift = (cat?: string | null) => {
    const c = cat ? byCategory.get(cat) : undefined;
    return c && c.posts ? Math.min(5, c.visits / c.posts) : 0;
  };
  return products
    .filter((p) => p.image_urls.length > 0 && !recent.has(p.id))
    .map((p) => ({ p, score: productScore(signals.get(p.id) ?? empty, p.created_at, lift(p.category_name), now) }))
    .sort((a, b) => b.score - a.score || b.p.created_at.localeCompare(a.p.created_at))
    .slice(0, Math.max(0, count))
    .map((x) => x.p);
}

/** Product ids read from page addresses like /en/products/<id>. */
export function productIdFromPath(path: string): string | null {
  const m = /^\/[a-z]{2}\/products\/([0-9a-f-]{36})(?:[/?#]|$)/i.exec(path);
  return m ? m[1].toLowerCase() : null;
}

export type HookFeature = "number" | "question" | "short" | "benefit" | "you";
const BENEFIT = /\b(save|saves|easy|easier|strong|durable|fast|quick|cheaper|bulk|wholesale|custom|your logo|ready|in stock|free sample|sample)\b/i;

export function hookFeatures(hook: string): HookFeature[] {
  const words = hook.trim().split(/\s+/).filter(Boolean).length;
  const out: HookFeature[] = [];
  if (/\d/.test(hook)) out.push("number");
  if (/\?\s*$/.test(hook)) out.push("question");
  if (words >= 4 && words <= 12) out.push("short");
  if (BENEFIT.test(hook)) out.push("benefit");
  if (/\b(you|your)\b/i.test(hook)) out.push("you");
  return out;
}

/** What each kind of opening line has brought so far: the visits of posts that used it, against the average post. Starts even. */
export function learnHookWeights(posts: { hook: string; site_visits: number }[]): Record<HookFeature, number> {
  const weights: Record<HookFeature, number> = { number: 1, question: 1, short: 1, benefit: 1, you: 1 };
  const used = posts.filter((p) => p.hook);
  if (used.length < 5) return weights;
  const average = used.reduce((s, p) => s + p.site_visits, 0) / used.length || 1;
  for (const f of Object.keys(weights) as HookFeature[]) {
    const withIt = used.filter((p) => hookFeatures(p.hook).includes(f));
    if (withIt.length < 2) continue;
    const mean = withIt.reduce((s, p) => s + p.site_visits, 0) / withIt.length;
    weights[f] = Math.min(3, Math.max(0.3, mean / average));
  }
  return weights;
}

const CLICKBAIT = /\b(you won'?t believe|shocking|insane|miracle|secret they|nobody tells you)\b/i;

/** A score from 0 to 100 for an opening line. */
export function scoreHook(hook: string, weights: Record<HookFeature, number>): number {
  const text = hook.trim();
  if (!text || text.length > 120 || CLICKBAIT.test(text)) return 0;
  const base = 40;
  const bonus = hookFeatures(text).reduce((s, f) => s + 12 * weights[f], 0);
  return Math.max(0, Math.min(100, Math.round(base + bonus - (text.length > 80 ? 15 : 0))));
}

export function bestHook(hooks: string[], weights: Record<HookFeature, number>): { hook: string; score: number } | null {
  const scored = hooks.map((h) => ({ hook: h.trim(), score: scoreHook(h, weights) })).filter((h) => h.hook && h.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored[0] ?? null;
}

const RISKS: { test: RegExp; why: string }[] = [
  { test: /\b(cure[sd]?|heals?|treats?|prevents? (cancer|disease|covid)|medical grade|fda[- ]approved|clinically (proven|tested))\b/i, why: "a health or medical claim" },
  { test: /\b(100 ?% (guaranteed|safe|original|genuine)|guarantee[ds]?|lifetime warranty|risk[- ]free|no risk)\b/i, why: "a guarantee" },
  { test: /\b(best|cheapest|number one|no\.? ?1|#1) (in|on) (the )?(world|india|market|africa)\b/i, why: "a claim to be the best or cheapest" },
  { test: /(\$|₹|usd|inr|rs\.?)\s?\d|\d+\s?% off|\bdiscount\b|\bfree shipping\b/i, why: "a price, discount or free shipping" },
  { test: /\b(next[- ]day|same[- ]day|24[- ]hour|overnight) (delivery|shipping)\b|\bdelivered (in|within) \d+/i, why: "a delivery promise" },
  { test: /\b(original|genuine|authentic) (apple|samsung|nike|adidas|gucci|louis vuitton|rolex|sony)\b|\b(apple|samsung|nike|adidas|gucci|rolex)\b/i, why: "a brand name the product may not carry" },
];

/** Risky claims in a draft. A number that is not in the product's own facts counts too, since it may be made up. */
export function riskyClaims(text: string, facts: string): string[] {
  const found = new Set<string>();
  for (const r of RISKS) if (r.test.test(text)) found.add(r.why);
  const known = new Set((facts.match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
  const numbers = (text.replace(/#\w+/g, " ").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (numbers.some((n) => !known.has(n))) found.add("a number that is not in the product's details");
  return [...found];
}
