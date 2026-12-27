import { validEmail } from "@/lib/ai/lead";

/** Whatever a form sends, as text of a sensible length. */
export const clip = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** A name, a real-looking address and an optional number, or null. */
export function readContact(input: { name?: unknown; email?: unknown; whatsapp?: unknown }): { name: string; email: string; whatsapp: string } | null {
  const name = clip(input.name, 100).replace(/\s+/g, " ");
  const email = clip(input.email, 201).toLowerCase();
  return name && validEmail(email) ? { name, email, whatsapp: clip(input.whatsapp, 40) } : null;
}

/** A name as it may appear in an email we send: no links, so our address cannot be used to pass one on. */
export const plainName = (value: string): string => value.replace(/(https?:\/\/|www\.)\S+|\S+\.(com|net|org|ru|cn|io|info|xyz|top|ly|me|co)\b\S*/gi, "").replace(/[<>\r\n]+/g, " ").trim().slice(0, 40) || "there";

const LINK_HOSTS = ["youtube.com", "youtu.be", "vimeo.com", "instagram.com", "facebook.com", "fb.watch", "tiktok.com", "linkedin.com", "x.com", "twitter.com", "pinterest.com", "drive.google.com", "1688.com", "alibaba.com", "aliexpress.com", "amazon.com"];

/** An https link to a well-known video, social or shop site, or "". */
export function knownLink(value: unknown): string {
  try {
    const url = new URL(clip(value, 500));
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && LINK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) ? url.href : "";
  } catch {
    return "";
  }
}
