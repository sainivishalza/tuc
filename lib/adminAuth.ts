import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { stillOpen } from "@/lib/authMarks";

// The __Host- prefix is a browser-enforced guarantee: a cookie named
// this way is only ever accepted/sent if it also has Secure, Path=/, and
// no Domain attribute — which rules out it ever being set by a
// subdomain, a MITM on a non-HTTPS connection, or a misconfigured
// Domain= leaking it wider than intended. Only applied in production —
// browsers refuse to set a __Host- cookie at all without Secure, which
// local http://localhost dev/testing doesn't have.
export const ADMIN_COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-admin_session" : "admin_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Signs admin sessions. The password is part of it, so changing the password ends every session. */
export function adminSecret(): string | undefined {
  const { ADMIN_SESSION_SECRET: secret, ADMIN_PASSWORD: password } = process.env;
  return secret && password ? `${secret}:${password}` : undefined;
}

/** Constant-time string comparison to avoid timing side-channels. */
export function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function createSessionToken(secret: string): string {
  const payload = String(Date.now() + SESSION_TTL_MS);
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(token: string | undefined, secret: string | undefined): boolean {
  if (!token || !secret) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const expected = sign(payload, secret);
  if (!safeCompare(signature, expected)) return false;

  const expiry = Number(payload);
  if (!Number.isFinite(expiry) || Date.now() > expiry) return false;

  return true;
}

/** A staff session. Its shape differs from the owner's, so verifySessionToken always refuses it. */
export function createStaffToken(staffId: string, secret: string): string {
  const payload = `${Date.now() + SESSION_TTL_MS}:${staffId}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** The staff member's id, or null. */
export function verifyStaffToken(token: string | undefined, secret: string | undefined): string | null {
  if (!token || !secret) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeCompare(signature, sign(payload, secret))) return null;
  const [expiry, staffId] = payload.split(":");
  return staffId && Date.now() <= Number(expiry) ? staffId : null;
}

/** When a session of either kind was made. */
export function issuedAt(token: string): number {
  return parseInt(token, 10) - SESSION_TTL_MS;
}

async function ownerSignedIn(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  return !!token && verifySessionToken(token, adminSecret()) && (await stillOpen(token, "admin", issuedAt(token)));
}

/** Call at the top of an admin page (server component). Redirects to login if not authenticated. */
export async function requireAdminPage(): Promise<void> {
  if (!(await ownerSignedIn())) {
    redirect("/admin/login");
  }
}

/** Call at the top of an admin server action. Throws if not authenticated, since actions can't redirect the caller's page state. */
export async function requireAdminAction(): Promise<void> {
  if (!(await ownerSignedIn())) {
    throw new Error("Not authenticated");
  }
}

/** Call at the top of an admin Route Handler (app/api/.../route.ts).
 * Neither throwing (requireAdminAction) nor redirecting (requireAdminPage)
 * fits a route handler, which must return a Response either way — this
 * just reports yes/no so the caller can return its own 401. */
export async function isAdminRequest(): Promise<boolean> {
  return ownerSignedIn();
}
