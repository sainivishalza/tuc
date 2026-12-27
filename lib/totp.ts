/** Time-based one-time codes (RFC 6238), the kind Google Authenticator and others show. Server only. */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(bytes: Buffer): string {
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  return (bits.match(/.{1,5}/g) ?? []).map((c) => ALPHABET[parseInt(c.padEnd(5, "0"), 2)]).join("");
}

function fromBase32(text: string): Buffer {
  const bits = [...text.toUpperCase().replace(/[^A-Z2-7]/g, "")].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}

export function newSecret(): string {
  return base32(randomBytes(20));
}

export function codeAt(secret: string, time = Date.now(), digits = 6): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)));
  const hash = createHmac("sha1", fromBase32(secret)).update(counter).digest();
  const offset = hash[hash.length - 1] & 0xf;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).padStart(digits, "0");
}

/** The number of the 30-second step a code belongs to, or null when it is wrong. Accepts the code on screen now, and the one just before or after, for a slow hand or clock. */
export function matchedStep(secret: string, code: string, time = Date.now()): number | null {
  const given = Buffer.from(code.replace(/\s/g, ""));
  const shift = [-30_000, 0, 30_000].find((ms) => {
    const expected = Buffer.from(codeAt(secret, time + ms));
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  return shift === undefined ? null : Math.floor((time + shift) / 30_000);
}

export const codeMatches = (secret: string, code: string, time = Date.now()): boolean => matchedStep(secret, code, time) !== null;
