/** Fetching an address a stranger chose: only the public internet, checked again at the moment of connecting, and never more than a set size. */
import { lookup } from "node:dns";
import { lookup as resolve } from "node:dns/promises";
import { request } from "node:https";
import { isIP, type LookupFunction } from "node:net";

export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b, c] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 192 && b === 88 && c === 99) || (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)
    );
  }
  // Only ordinary public IPv6. 2002::/16 and 2001:0::/32 carry an IPv4 address inside, which could be a private one.
  const v6 = ip.toLowerCase();
  return !/^[23]/.test(v6) || v6.startsWith("2002:") || /^2001:0{0,4}:/.test(v6) || v6.startsWith("2001:db8:");
}

/** True when an https address leads only to the public internet. */
export async function publicAddress(url: string): Promise<boolean> {
  try {
    const host = new URL(url).hostname.replace(/^\[|\]$/g, "");
    if (isIP(host)) return !privateAddress(host);
    const all = await resolve(host, { all: true });
    return all.length > 0 && all.every((a) => !privateAddress(a.address));
  } catch {
    return false;
  }
}

/** The address is looked up by the same call that connects, so it cannot change between the check and the visit. */
const guardedLookup: LookupFunction = (hostname, options, done) => {
  lookup(hostname, { ...options, all: true }, (error, found) => {
    if (error) return done(error, "", 4);
    if (!found.length || found.some((a) => privateAddress(a.address))) return done(new Error("Not a public address."), "", 4);
    if ((options as { all?: boolean }).all) return (done as unknown as (e: null, a: typeof found) => void)(null, found);
    done(null, found[0].address, found[0].family);
  });
};

export interface SafeResponse {
  status: number;
  location: string | null;
  contentType: string;
  body: string;
}

/** One GET over https. Redirects are not followed. The body is cut off at maxBytes. */
export function safeGet(url: string, headers: Record<string, string>, maxBytes: number, timeoutMs = 8000): Promise<SafeResponse | null> {
  return new Promise((done) => {
    try {
      const target = new URL(url);
      if (target.protocol !== "https:" || (isIP(target.hostname) && privateAddress(target.hostname))) return done(null);
      const req = request(target, { headers, lookup: guardedLookup, signal: AbortSignal.timeout(timeoutMs) }, (res) => {
        const parts: Buffer[] = [];
        let size = 0;
        const finish = () => done({ status: res.statusCode ?? 0, location: res.headers.location ?? null, contentType: String(res.headers["content-type"] ?? ""), body: Buffer.concat(parts).toString("utf8").slice(0, maxBytes) });
        res.on("data", (chunk: Buffer) => {
          parts.push(chunk);
          size += chunk.length;
          if (size >= maxBytes) {
            finish();
            res.destroy();
          }
        });
        res.on("end", finish);
        res.on("error", () => done(null));
      });
      req.on("error", () => done(null));
      req.end();
    } catch {
      done(null);
    }
  });
}
