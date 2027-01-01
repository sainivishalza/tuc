export type PageLink = { href: string; title: string; words: string };

const SKIP = new Set(["from", "with", "your", "that", "this", "what", "china", "hong", "kong", "shipping", "sourcing", "source", "and", "the", "for", "how", "you", "are", "our"]);
const tokens = (text: string) => new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !SKIP.has(w)));

/** Two or three pages that share the most words with the article. The two list pages fill a gap. */
export function relatedPages(article: string, pages: PageLink[], fallback: PageLink[]): PageLink[] {
  const inArticle = tokens(article);
  const found = pages
    .map((page) => ({ page, score: [...tokens(`${page.title} ${page.words}`)].filter((w) => inArticle.has(w)).length }))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.page.href.localeCompare(b.page.href))
    .slice(0, 3)
    .map((p) => p.page);
  for (const page of fallback) if (found.length < 2) found.push(page);
  return found;
}
