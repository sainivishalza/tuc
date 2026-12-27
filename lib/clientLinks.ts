/** Private links sent to one customer: signed, so an address cannot be guessed or changed. */
import { createHmac } from "node:crypto";
import { safeCompare } from "@/lib/adminAuth";

export type LinkKind = "quote" | "review" | "alert" | "reviewer";
export const LINK_DAYS = 90;

function sign(payload: string): string | null {
  const secret = process.env.PORTAL_SESSION_SECRET;
  return secret ? createHmac("sha256", `client-link:${secret}`).update(payload).digest("base64url") : null;
}

export function createClientToken(kind: LinkKind, id: string, now = Date.now(), days = LINK_DAYS): string | null {
  const payload = `${kind}.${id}.${now + days * 86_400_000}`;
  const signature = sign(payload);
  return signature ? `${payload}.${signature}` : null;
}

/** The record's id, or null when the link is for something else, altered or too old. */
export function verifyClientToken(kind: LinkKind, token: string, now = Date.now()): string | null {
  const [tokenKind, id, expires, signature] = token.split(".");
  const expected = sign(`${tokenKind}.${id}.${expires}`);
  if (tokenKind !== kind || !signature || !expected || !safeCompare(signature, expected)) return null;
  return Number(expires) > now ? id : null;
}

export * from "@/lib/clientLinks.shared";
