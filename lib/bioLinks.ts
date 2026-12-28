/** The link-in-bio page: the products we posted, newest first, each with a link that says it came from the bio. */
import { campaignOf, trackedLink, type Platform } from "@/lib/socialPlatforms";

export interface BioPost {
  id: string;
  title: string;
  body: string;
  link: string;
  media_urls: string[];
  platforms: Platform[];
  post_at: string;
}

export interface BioItem {
  key: string;
  title: string;
  image: string;
  href: string;
}

/** One card per product page, newest post first. Only links on our own site are shown. */
export function bioItems(posts: BioPost[], max = 30): BioItem[] {
  const seen = new Set<string>();
  const out: BioItem[] = [];
  for (const p of [...posts].sort((a, b) => b.post_at.localeCompare(a.post_at))) {
    let url: URL;
    try {
      url = new URL(p.link);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || !/^(www\.)?theuniquechoice\.com$/.test(url.hostname)) continue;
    const page = `${url.origin}${url.pathname}`;
    if (seen.has(page)) continue;
    seen.add(page);
    const source: Platform = p.platforms.includes("instagram") ? "instagram" : p.platforms.includes("tiktok") ? "tiktok" : p.platforms[0] ?? "instagram";
    out.push({ key: p.id, title: (p.title || p.body.split("\n")[0]).slice(0, 90), image: p.media_urls.find((u) => u.startsWith("https://")) ?? "", href: trackedLink(page, source, p.id, "bio") });
    if (out.length >= max) break;
  }
  return out;
}

/** A link to one of our own pages from the bio, counted under the bio itself. */
export const bioLink = (path: string): string => `https://theuniquechoice.com${path}?utm_source=instagram&utm_medium=bio&utm_campaign=bio`;

export { campaignOf };
