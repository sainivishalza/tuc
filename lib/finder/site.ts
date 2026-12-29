/** Finding a company's own public email. Facts only: we read a home and contact page where robots.txt allows, and keep the name, address and email. */
import { isIP } from "node:net";
import { privateAddress, safeGet } from "@/lib/publicAddress";

export const AGENT = "TheUniqueChoiceBot/1.0 (+https://theuniquechoice.com)";

/** Big platforms and directories: not a company's own site. */
const SKIP = ["facebook.com", "instagram.com", "linkedin.com", "twitter.com", "x.com", "youtube.com", "tiktok.com", "pinterest.com", "reddit.com", "quora.com", "medium.com", "wikipedia.org", "google.com", "amazon.com", "ebay.com", "alibaba.com", "aliexpress.com", "made-in-china.com", "globalsources.com", "indiamart.com", "yelp.com", "yellowpages.com", "theuniquechoice.com"];

export function domainOf(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.hostname.toLowerCase().replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

export function skipped(domain: string): boolean {
  return !domain || isIP(domain) !== 0 || !domain.includes(".") || /\.(local|internal|localhost)$/.test(domain) || /(^|\.)gov(\.|$)/.test(domain) || SKIP.some((s) => domain === s || domain.endsWith(`.${s}`));
}

export { privateAddress };

/** Whether the rules for every robot, or for ours, let this path be read. The longest matching rule wins. */
export function robotsAllows(robots: string, path: string): boolean {
  let applies = false;
  let inGroupHeader = false;
  let best = { length: -1, allow: true };
  for (const raw of robots.split(/\r?\n/)) {
    const [field, ...rest] = raw.split("#")[0].split(":");
    const key = field.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") {
      if (!inGroupHeader) applies = false;
      inGroupHeader = true;
      applies ||= value === "*" || value.toLowerCase().includes("theuniquechoice");
      continue;
    }
    inGroupHeader = false;
    if (!applies || !value || (key !== "allow" && key !== "disallow")) continue;
    const pattern = new RegExp("^" + value.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$$/, "$"));
    if (pattern.test(path) && value.length > best.length) best = { length: value.length, allow: key === "allow" };
  }
  return best.allow;
}

/** The address a company shows for contact, preferring one on its own domain. */
export function pickEmail(html: string, domain: string): string | null {
  const found = html.replace(/&#64;|\s*\[at\]\s*|\s*\(at\)\s*/gi, "@").match(/[a-z0-9._%+-]{1,60}@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
  const usable = [...new Set(found.map((e) => e.toLowerCase()))].filter((e) => !/\.(png|jpe?g|gif|webp|svg|css|js)$/.test(e) && !/(example\.|sentry|wixpress|noreply|no-reply|yourdomain)/.test(e));
  const own = usable.filter((e) => e.endsWith(`@${domain}`) || e.endsWith(`.${domain}`));
  const rank = (e: string) => (/^(info|sales|contact|export|hello|enquir|inquir)/.test(e) ? 0 : 1);
  return (own.length ? own : usable).sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** A text page from this host, following at most three redirects and only ones that stay on it. */
async function get(url: string, domain: string, redirects = 3): Promise<string | null> {
  if (domainOf(url) !== domain) return null;
  const res = await safeGet(url, { "User-Agent": AGENT }, 800_000);
  if (!res) return null;
  if (res.status >= 300 && res.status < 400) return res.location && redirects > 0 ? get(new URL(res.location, url).href, domain, redirects - 1) : null;
  return res.status >= 200 && res.status < 300 && /text\/(html|plain)/i.test(res.contentType) ? res.body : null;
}

export async function readSite(domain: string): Promise<{ email: string; page: string } | null> {
  const origin = `https://${domain}`;
  const robots = (await get(`${origin}/robots.txt`, domain)) ?? "";
  for (const path of ["/", "/contact", "/contact-us"]) {
    if (!robotsAllows(robots, path)) continue;
    const html = await get(origin + path, domain);
    const email = html ? pickEmail(html, domain) : null;
    if (email) return { email, page: origin + path };
  }
  return null;
}

/** The words on a company's home page, for a needs summary. Same rules as above: our own name, and only where robots.txt allows. */
export async function readHomeText(domain: string): Promise<string | null> {
  if (skipped(domain)) return null;
  const origin = `https://${domain}`;
  if (!robotsAllows((await get(`${origin}/robots.txt`, domain)) ?? "", "/")) return null;
  const html = await get(`${origin}/`, domain);
  if (!html) return null;
  return html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 4000) || null;
}
