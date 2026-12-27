/** Keys and passwords saved in Admin are stored locked, so a copy of the database alone does not give them away.
 * The lock uses ADMIN_SESSION_SECRET. If that is changed, the saved keys must be typed again. */
import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const MARK = "sealed:1:";

function lock(): Buffer | null {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return secret ? createHash("sha256").update(`saved-keys:${secret}`).digest() : null;
}

export const isSealed = (value: unknown): boolean => typeof value === "string" && value.startsWith(MARK);

export function seal(text: string): string {
  const key = lock();
  if (!text || !key || isSealed(text)) return text;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return MARK + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** A value saved before this existed is returned as it is. One that cannot be opened gives "". */
export function unseal(value: unknown): string {
  if (typeof value !== "string") return "";
  if (!isSealed(value)) return value;
  const key = lock();
  if (!key) return "";
  try {
    const raw = Buffer.from(value.slice(MARK.length), "base64url");
    const open = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    open.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([open.update(raw.subarray(28)), open.final()]).toString("utf8");
  } catch {
    return "";
  }
}
