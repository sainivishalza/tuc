/** Kinds of post beyond a single product, and the small judgements around them, kept apart so they can be tested.
 * Nothing here posts or sends: it picks what to write about and reads the site's own numbers. */
import type { Platform, PostKind } from "@/lib/socialPlatforms";

export const IDEA_KINDS = ["review", "real_photo", "compare", "five_facts", "festival", "collection", "back_in_stock", "bundle", "faq", "shipped", "policy", "most_saved"] as const;
export type IdeaKind = (typeof IDEA_KINDS)[number];

export const IDEA_INFO: Record<IdeaKind, { name: string; help: string }> = {
  review: { name: "Customer reviews", help: "A 5-star review from the site becomes a picture post." },
  real_photo: { name: "Real customer photos", help: "A photo you added under Customer photos, only once you tick that the customer said yes." },
  compare: { name: "Two products side by side", help: "Two products from the same category, with which suits whom." },
  five_facts: { name: "5 things to know", help: "A carousel of 5 useful facts about one product, one per slide." },
  festival: { name: "Festivals and seasons", help: "A post a week before each date in your calendar below." },
  collection: { name: "Collections", help: "A few products of one category in one post, linking to that category." },
  back_in_stock: { name: "Back in stock", help: "A product that was out of stock and is in stock again." },
  bundle: { name: "Often asked together", help: "Products that buyers ask about in the same quote request." },
  faq: { name: "Questions buyers ask", help: "The question asked most on product pages this week, answered." },
  shipped: { name: "Shipments this week", help: "The real number of shipments sent in the last 7 days. Never made up." },
  policy: { name: "How ordering works", help: "Your samples, quality check and returns terms from the site's own pages, once a month." },
  most_saved: { name: "Most saved products", help: "The product visitors saved most this month." },
};

/** Festivals and seasons that matter to buyers in India and to factories in China. Dates are for 2027; edit them in Admin. */
export const DEFAULT_FESTIVALS = [
  "2027-01-26 Republic Day",
  "2027-02-06 Chinese New Year (factories close for about 2 weeks, order early)",
  "2027-02-14 Valentine's Day",
  "2027-03-10 Eid al-Fitr",
  "2027-03-22 Holi",
  "2027-05-17 Eid al-Adha",
  "2027-06-01 Back to school",
  "2027-08-15 Independence Day",
  "2027-08-17 Raksha Bandhan",
  "2027-09-04 Ganesh Chaturthi",
  "2027-10-09 Dussehra",
  "2027-10-29 Diwali",
  "2027-11-26 Black Friday",
  "2027-12-25 Christmas",
].join("\n");

export interface Festival {
  date: string;
  name: string;
}

export function parseFestivals(text: string): Festival[] {
  return text
    .split("\n")
    .map((line) => /^\s*(\d{4}-\d{2}-\d{2})\s+(.{2,120})$/.exec(line))
    .filter((m): m is RegExpExecArray => !!m && !Number.isNaN(Date.parse(m[1])))
    .map((m) => ({ date: m[1], name: m[2].trim() }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The festivals from today to `lead` days ahead that have no post yet. */
export function festivalsDue(list: Festival[], today: string, done: Set<string>, lead = 7): Festival[] {
  const start = Date.parse(today);
  return list.filter((f) => {
    const days = (Date.parse(f.date) - start) / 86_400_000;
    return days >= 0 && days <= lead && !done.has(`festival:${f.date}`);
  });
}

/** Which kind of post comes next: one switched on that has something to write about, used least lately. */
export function nextIdea(on: Record<IdeaKind, boolean>, ready: Set<IdeaKind>, lastUsed: Partial<Record<IdeaKind, string>>): IdeaKind | null {
  const kinds = IDEA_KINDS.filter((k) => on[k] && ready.has(k));
  kinds.sort((a, b) => (lastUsed[a] ?? "").localeCompare(lastUsed[b] ?? "") || IDEA_KINDS.indexOf(a) - IDEA_KINDS.indexOf(b));
  return kinds[0] ?? null;
}

/** The first Monday-to-Sunday week a day falls in, as its Monday. */
export function weekOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86_400_000).toISOString().slice(0, 10);
}

export interface IdeaProduct {
  id: string;
  title: string;
  description: string | null;
  image_urls: string[];
  category_name?: string | null;
  category_id?: string | null;
  moq: string | null;
  lead_time: string | null;
  created_at: string;
}

/** Two products of the same category with photos, not compared lately. */
export function comparePair<T extends IdeaProduct>(products: T[], recent: Set<string>): [T, T] | null {
  const byCat = new Map<string, T[]>();
  for (const p of products) {
    if (!p.category_name || !p.image_urls.length) continue;
    byCat.set(p.category_name, [...(byCat.get(p.category_name) ?? []), p]);
  }
  for (const list of byCat.values()) {
    const fresh = list.filter((p) => !recent.has(p.id));
    if (fresh.length >= 2) return [fresh[0], fresh[1]];
  }
  return null;
}

/** A category with at least three products with photos, the one posted about least lately first. */
export function collectionFor<T extends IdeaProduct>(products: T[], recentCategories: Set<string>): { category: string; categoryId: string | null; items: T[] } | null {
  const byCat = new Map<string, T[]>();
  for (const p of products) if (p.category_name && p.image_urls.length) byCat.set(p.category_name, [...(byCat.get(p.category_name) ?? []), p]);
  const options = [...byCat.entries()].filter(([, l]) => l.length >= 3).sort((a, b) => Number(recentCategories.has(a[0])) - Number(recentCategories.has(b[0])) || b[1].length - a[1].length);
  const [category, items] = options[0] ?? [];
  if (!category || !items || recentCategories.has(category)) return null;
  return { category, categoryId: items[0].category_id ?? null, items: items.slice(0, 6) };
}

/** Product titles that buyers asked about together in at least two quote requests. */
export function bundlePairs(requests: string[][], min = 2): { a: string; b: string; times: number }[] {
  const counts = new Map<string, number>();
  for (const items of requests) {
    const names = [...new Set(items.map((i) => i.trim().toLowerCase()).filter(Boolean))].sort();
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) counts.set(`${names[i]}\u0000${names[j]}`, (counts.get(`${names[i]}\u0000${names[j]}`) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n >= min).map(([k, times]) => ({ a: k.split("\u0000")[0], b: k.split("\u0000")[1], times })).sort((x, y) => y.times - x.times);
}

const STOP = new Set("a an the is are do does can i you your we our to of for in on and or it this that what how much many with be will there any have has please my me".split(" "));
const keyOf = (q: string) => q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).sort().slice(0, 6).join(" ");

/** Questions asked again and again, grouped by their main words, most asked first. */
export function repeatedQuestions(questions: string[], min = 2): { question: string; times: number }[] {
  const groups = new Map<string, { question: string; times: number }>();
  for (const raw of questions) {
    const q = raw.replace(/\s+/g, " ").trim();
    if (q.length < 8 || !/\?|^(how|what|when|where|which|can|do|does|is|are|kya|kitna|kaise)\b/i.test(q)) continue;
    const key = keyOf(q);
    if (!key) continue;
    const g = groups.get(key) ?? { question: q.slice(0, 200), times: 0 };
    g.times++;
    groups.set(key, g);
  }
  return [...groups.values()].filter((g) => g.times >= min).sort((a, b) => b.times - a.times);
}

/** Hashtags for a post: the category's own set when there is one, else the general set, skipping ones the last posts used. */
export function hashtagsFor(category: string | null | undefined, sets: Record<string, string>, general: string, recentlyUsed: string[], max = 8): string[] {
  const tags = (text: string) => [...new Set((text.match(/#?[\p{L}\p{N}_]{2,40}/gu) ?? []).map((t) => `#${t.replace(/^#/, "")}`))];
  const own = category ? Object.entries(sets).find(([k]) => k.trim().toLowerCase() === category.trim().toLowerCase())?.[1] ?? "" : "";
  const pool = tags(own || general);
  const used = new Set(recentlyUsed.map((t) => t.toLowerCase()));
  const fresh = pool.filter((t) => !used.has(t.toLowerCase()));
  // A small set is used whole; a big one turns over so the same tags do not repeat every time.
  return (fresh.length >= Math.min(max, pool.length) ? fresh : [...fresh, ...pool.filter((t) => used.has(t.toLowerCase()))]).slice(0, max);
}

export interface CaptionExtras {
  tags: string[];
  footer: string;
  whatsapp: string;
}

/** Adds the chosen extras to a caption: hashtags not already in it, the owner's own line, and the WhatsApp line where links work. */
export function finishCaption(text: string, platform: Platform, extras: CaptionExtras): string {
  let out = text.trim();
  const has = new Set((out.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()));
  const limit = platform === "x" ? 2 : platform === "linkedin" || platform === "facebook" ? 3 : platform === "tiktok" ? 4 : platform === "pinterest" ? 0 : 8;
  const add = extras.tags.filter((t) => !has.has(t.toLowerCase())).slice(0, Math.max(0, limit - has.size));
  if (extras.footer.trim() && platform !== "x") out = `${out}\n\n${extras.footer.trim().slice(0, 200)}`;
  // Links in Instagram and TikTok captions do not open, so they get no WhatsApp address.
  if (extras.whatsapp && !["instagram", "tiktok", "x"].includes(platform)) out = `${out}\n${extras.whatsapp}`;
  if (add.length) out = `${out}\n\n${add.join(" ")}`;
  return out;
}

/** Turns an ISO time into its hour in India. */
const istHourOf = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).getUTCHours();

export interface PostResult {
  id: string;
  title: string;
  kind: PostKind;
  idea: string;
  hook: string;
  variant: string;
  ab_group: string | null;
  product_id: string | null;
  post_at: string;
  platforms: Platform[];
  site_visits: number;
  actions: number;
  engagement: Partial<Record<Platform, number>>;
}

/** The hour of day, India time, when this place's posts did best. Needs at least 6 posts there, else null. */
export function bestHour(posts: PostResult[], platform: Platform): number | null {
  const mine = posts.filter((p) => p.platforms.includes(platform));
  if (mine.length < 6) return null;
  const byHour = new Map<number, { total: number; n: number }>();
  for (const p of mine) {
    const h = istHourOf(p.post_at);
    const b = byHour.get(h) ?? { total: 0, n: 0 };
    b.total += (p.engagement[platform] ?? 0) + p.site_visits * 3;
    b.n++;
    byHour.set(h, b);
  }
  const ranked = [...byHour.entries()].filter(([, b]) => b.n >= 2).sort((a, b) => b[1].total / b[1].n - a[1].total / a[1].n);
  return ranked[0]?.[0] ?? null;
}

/** Places that had at least 5 posts in 30 days and brought nothing: no likes, no visits. */
export function weakPlatforms(posts: PostResult[], on: Platform[]): Platform[] {
  return on.filter((pl) => {
    const mine = posts.filter((p) => p.platforms.includes(pl));
    return mine.length >= 5 && mine.every((p) => (p.engagement[pl] ?? 0) === 0) && mine.reduce((s, p) => s + p.site_visits, 0) === 0;
  });
}

/** How each kind of post did on average: video, carousel, photo, text. */
export function auditByKind(posts: PostResult[]): { kind: PostKind; posts: number; visits: number; engagement: number }[] {
  const out = new Map<PostKind, { kind: PostKind; posts: number; visits: number; engagement: number }>();
  for (const p of posts) {
    const k = out.get(p.kind) ?? { kind: p.kind, posts: 0, visits: 0, engagement: 0 };
    k.posts++;
    k.visits += p.site_visits;
    k.engagement += Object.values(p.engagement).reduce((s, n) => s + (n ?? 0), 0);
    out.set(p.kind, k);
  }
  return [...out.values()].map((k) => ({ ...k, visits: Math.round(k.visits / k.posts), engagement: Math.round(k.engagement / k.posts) })).sort((a, b) => b.visits - a.visits || b.engagement - a.engagement);
}

/** Products whose posts brought the most visits and actions (WhatsApp or quote clicks), best first. */
export function productsThatSell(posts: PostResult[]): { product_id: string; title: string; visits: number; actions: number }[] {
  const by = new Map<string, { product_id: string; title: string; visits: number; actions: number }>();
  for (const p of posts) {
    if (!p.product_id) continue;
    const b = by.get(p.product_id) ?? { product_id: p.product_id, title: p.title, visits: 0, actions: 0 };
    b.visits += p.site_visits;
    b.actions += p.actions;
    by.set(p.product_id, b);
  }
  return [...by.values()].filter((b) => b.visits > 0 || b.actions > 0).sort((a, b) => b.actions - a.actions || b.visits - a.visits);
}

/** The best post of the last 14 days, if it did clearly better than the rest: a candidate for a small ad that the owner pays for himself. */
export function adCandidate(posts: PostResult[], now: number): PostResult | null {
  const recent = posts.filter((p) => now - Date.parse(p.post_at) <= 14 * 86_400_000);
  if (recent.length < 3) return null;
  const score = (p: PostResult) => p.site_visits * 3 + p.actions * 10 + Object.values(p.engagement).reduce((s, n) => s + (n ?? 0), 0);
  const sorted = [...recent].sort((a, b) => score(b) - score(a));
  const average = recent.reduce((s, p) => s + score(p), 0) / recent.length;
  return score(sorted[0]) >= Math.max(10, average * 2) ? sorted[0] : null;
}

/** For each A/B pair that has run at least 3 days, which version won, by visits then likes. */
export function abWinners(posts: PostResult[], now: number): { group: string; winner: PostResult; loser: PostResult }[] {
  const groups = new Map<string, PostResult[]>();
  for (const p of posts) if (p.ab_group) groups.set(p.ab_group, [...(groups.get(p.ab_group) ?? []), p]);
  const out: { group: string; winner: PostResult; loser: PostResult }[] = [];
  const score = (p: PostResult) => p.site_visits * 3 + p.actions * 10 + Object.values(p.engagement).reduce((s, n) => s + (n ?? 0), 0);
  for (const [group, pair] of groups) {
    if (pair.length !== 2 || pair.some((p) => now - Date.parse(p.post_at) < 3 * 86_400_000)) continue;
    const [a, b] = pair;
    if (score(a) === score(b)) continue;
    out.push(score(a) > score(b) ? { group, winner: a, loser: b } : { group, winner: b, loser: a });
  }
  return out;
}

export interface WeekNumbers {
  posts: number;
  likes: number;
  views: number;
  visits: number;
  actions: number;
  enquiries: number;
  best: string;
  followers: number | null;
}

/** The Sunday report as one plain WhatsApp message, at most 900 characters. */
export function weeklyReport(w: WeekNumbers, ad: string | null, weak: string[]): string {
  const lines = [
    "The Unique Choice, social media this week:",
    `Posts: ${w.posts}`,
    `Likes and comments: ${w.likes}`,
    `Views: ${w.views}`,
    `Visits to the site from posts: ${w.visits}`,
    `WhatsApp or quote clicks from those visits: ${w.actions}`,
    `New quote requests on the site: ${w.enquiries}`,
    w.followers !== null ? `Followers now: ${w.followers}` : "",
    w.best ? `Best post: ${w.best.slice(0, 80)}` : "",
    ad ? `Worth a small ad of your own: ${ad.slice(0, 80)}` : "",
    weak.length ? `Brought nothing in 30 days: ${weak.join(", ")}. You could pause it.` : "",
    "Details: https://theuniquechoice.com/admin/social",
  ].filter(Boolean);
  return lines.join("\n").slice(0, 900);
}

/** How many posts went out on each place on one India day. */
export function postsOnDay(rows: { post_at: string; results: Partial<Record<Platform, { ok?: boolean; at?: string }>> }[], day: string): Partial<Record<Platform, number>> {
  const out: Partial<Record<Platform, number>> = {};
  for (const r of rows) {
    for (const [p, res] of Object.entries(r.results ?? {}) as [Platform, { ok?: boolean; at?: string }][]) {
      const at = res?.at ?? r.post_at;
      if (res?.ok && new Date(Date.parse(at) + 330 * 60_000).toISOString().slice(0, 10) === day) out[p] = (out[p] ?? 0) + 1;
    }
  }
  return out;
}

/** Whether a place's own answer says its saved key no longer works, rather than some other problem. */
export function looksLikeKeyProblem(error: string): boolean {
  return /\b(token|key|expired|expire|invalid_grant|unauthori[sz]ed|oauth|session has|permission|401|403|sign in again|reconnect)\b/i.test(error);
}
