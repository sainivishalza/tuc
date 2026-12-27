"use server";

import { headers } from "next/headers";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { createLoginLinkToken, requirePortalEmail } from "@/lib/portalAuth";
import type { Shipment, QuoteRequest, Client } from "@/lib/supabase/types";

const SITE_URL = "https://theuniquechoice.com";

export interface RequestLinkState {
  message?: string;
  error?: string;
  /** Set when the email doesn't match a registered account, so the form
   * can point the visitor at /portal/register instead of just failing. */
  notRegistered?: boolean;
}

export interface RegisterState {
  message?: string;
  error?: string;
}

function portalLoginEmailHtml(link: string): string {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; color: #0f1c17;">
      <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #059669; margin: 0 0 12px;">
        The Unique Choice
      </p>
      <h1 style="font-size: 20px; margin: 0 0 12px;">Sign in to your client portal</h1>
      <p style="font-size: 14px; color: #5b6b64; margin: 0 0 20px;">
        Click the button below to sign in. This link expires in 15 minutes.
      </p>
      <a href="${link}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 999px;">
        Sign in to my portal
      </a>
      <p style="font-size: 12px; color: #9ca3af; margin-top: 24px;">
        If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `;
}

export async function requestPortalLink(
  _prevState: RequestLinkState,
  formData: FormData
): Promise<RequestLinkState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { error: "Enter a valid email address." };
  }

  // x-forwarded-for's last hop is the one appended by our own reverse
  // proxy, not client-spoofable — same reasoning as the admin login rate
  // limit (see app/admin/login/actions.ts).
  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const rateLimitKey = `portal:${ip}`;

  const limit = await checkRateLimit(rateLimitKey);
  if (!limit.allowed) {
    const minutes = Math.ceil((limit.retryAfterMs ?? 0) / 60000);
    return { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }
  await recordFailedAttempt(rateLimitKey);

  const turnstileToken = String(formData.get("turnstileToken") ?? "");
  const captchaOk = await verifyTurnstileToken(turnstileToken, ip);
  if (!captchaOk) {
    return { error: "Verification failed — please try again." };
  }

  const secret = process.env.PORTAL_SESSION_SECRET;
  if (!secret) {
    return {
      error:
        "The client portal isn't configured yet. Set PORTAL_SESSION_SECRET as an environment variable on your hosting.",
    };
  }

  const supabase = getSupabaseAdminClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .ilike("email", email)
    .maybeSingle();

  if (!client) {
    return {
      error: "We couldn't find an account for that email. Register below to get portal access.",
      notRegistered: true,
    };
  }

  const token = createLoginLinkToken(email, secret);
  const link = `${SITE_URL}/portal/verify?token=${encodeURIComponent(token)}`;
  const result = await sendEmail({
    to: email,
    subject: "Sign in to your Unique Choice client portal",
    html: portalLoginEmailHtml(link),
  });
  if (!result.ok) {
    console.error(`[portal] failed to email login link to ${email}: ${result.message}`);
    return { error: "We couldn't send the sign-in email right now. Please try again shortly." };
  }

  return { message: "We've sent a sign-in link to your email. It expires in 15 minutes." };
}

export async function registerClient(
  _prevState: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const company = String(formData.get("company") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();

  if (!name || !email || !email.includes("@")) {
    return { error: "Enter your name and a valid email address." };
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const rateLimitKey = `portal-register:${ip}`;

  const limit = await checkRateLimit(rateLimitKey);
  if (!limit.allowed) {
    const minutes = Math.ceil((limit.retryAfterMs ?? 0) / 60000);
    return { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }
  await recordFailedAttempt(rateLimitKey);

  const turnstileToken = String(formData.get("turnstileToken") ?? "");
  const captchaOk = await verifyTurnstileToken(turnstileToken, ip);
  if (!captchaOk) {
    return { error: "Verification failed — please try again." };
  }

  const secret = process.env.PORTAL_SESSION_SECRET;
  if (!secret) {
    return {
      error:
        "The client portal isn't configured yet. Set PORTAL_SESSION_SECRET as an environment variable on your hosting.",
    };
  }

  const supabase = getSupabaseAdminClient();
  const { data: existing } = await supabase.from("clients").select("id").ilike("email", email).maybeSingle();
  if (existing) {
    return { error: "An account with that email already exists — sign in instead." };
  }

  const { error: insertError } = await supabase.from("clients").insert({
    name,
    email,
    company: company || null,
    phone: phone || null,
  });
  if (insertError) {
    return { error: "Something went wrong creating your account. Please try again." };
  }

  const token = createLoginLinkToken(email, secret);
  const link = `${SITE_URL}/portal/verify?token=${encodeURIComponent(token)}`;
  const result = await sendEmail({
    to: email,
    subject: "Welcome — sign in to your Unique Choice client portal",
    html: portalLoginEmailHtml(link),
  });
  if (!result.ok) {
    console.error(`[portal] failed to email login link to new client ${email}: ${result.message}`);
    return {
      message: "Your account was created, but we couldn't send the sign-in email right now. Try signing in again shortly.",
    };
  }

  return { message: "Account created! We've sent a sign-in link to your email. It expires in 15 minutes." };
}

export async function getPortalClient(email: string): Promise<Client | null> {
  if ((await requirePortalEmail()) !== email) return null;
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from("clients").select("*").ilike("email", email).maybeSingle();
  if (error) return null;
  return data as Client | null;
}

export async function getPortalShipments(email: string): Promise<Shipment[]> {
  if ((await requirePortalEmail()) !== email) return [];
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("shipments")
    .select("*")
    .ilike("customer_email", email)
    .order("updated_at", { ascending: false });

  if (error) return [];
  return data as Shipment[];
}

export async function getPortalQuoteRequests(email: string): Promise<QuoteRequest[]> {
  if ((await requirePortalEmail()) !== email) return [];
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("quote_requests")
    .select("*")
    .ilike("email", email)
    .order("created_at", { ascending: false });

  if (error) return [];
  return data as QuoteRequest[];
}
