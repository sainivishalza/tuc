/** Finding a company's own public email. Facts only: we read a home and contact page where robots.txt allows, and keep the name, address and email. */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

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

export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  const v6 = ip.toLowerCase();
  return !/^[23]/.test(v6);
}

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

async function publicHost(host: string): Promise<boolean> {
  try {
    const all = await lookup(host, { all: true });
    return all.length > 0 && all.every((a) => !privateAddress(a.address));
  } catch {
    return false;
  }
}

/** A text page from this host, following at most three redirects and only ones that stay on it. */
async function get(url: string, domain: string, redirects = 3): Promise<string | null> {
  if (domainOf(url) !== domain || !(await publicHost(new URL(url).hostname))) return null;
  try {
    const res = await fetch(url, { headers: { "User-Agent": AGENT }, redirect: "manual", signal: AbortSignal.timeout(8000) });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      return next && redirects > 0 ? get(new URL(next, url).href, domain, redirects - 1) : null;
    }
    if (!res.ok || !/text\/(html|plain)/i.test(res.headers.get("content-type") ?? "")) return null;
    return (await res.text()).slice(0, 800_000);
  } catch {
    return null;
  }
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
