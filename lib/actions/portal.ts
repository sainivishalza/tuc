"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { validEmail } from "@/lib/ai/lead";
import { clip } from "@/lib/formFields";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { takeAttempt } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { createLoginLinkToken, requirePortalEmail } from "@/lib/portalAuth";
import type { Shipment, QuoteRequest, Client } from "@/lib/supabase/types";

const SITE_URL = "https://theuniquechoice.com";

export interface RequestLinkState {
  message?: string;
  error?: string;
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
  const email = clip(formData.get("email"), 201).toLowerCase();
  if (!validEmail(email)) {
    return { error: "Enter a valid email address." };
  }

  // x-forwarded-for's last hop is the one appended by our own reverse
  // proxy, not client-spoofable — same reasoning as the admin login rate
  // limit (see app/admin/login/actions.ts).
  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const rateLimitKey = `portal:${ip}`;

  const limit = await takeAttempt(rateLimitKey);
  if (!limit.allowed) {
    const minutes = Math.ceil(limit.retryAfterMs / 60000);
    return { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }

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

  // The same answer whether or not there is an account, sent before we look, so nobody can find out who our clients are.
  after(async () => {
    const { data: client } = await getSupabaseAdminClient().from("clients").select("id").eq("email", email).maybeSingle();
    if (client) await sendLoginLink(email, secret, "Sign in to your Unique Choice client portal");
  });
  return { message: "If there is an account for that email, we have sent it a sign-in link. It works once and for 15 minutes. New here? Create an account." };
}

/** At most four an hour to one address, however many people ask. */
async function sendLoginLink(email: string, secret: string, subject: string): Promise<void> {
  if (!(await takeAttempt(`login-mail:${email}`, { maxAttempts: 4, windowMs: 60 * 60_000 })).allowed) return;
  const link = `${SITE_URL}/portal/verify?token=${encodeURIComponent(createLoginLinkToken(email, secret))}`;
  const result = await sendEmail({ to: email, subject, html: portalLoginEmailHtml(link) });
  if (!result.ok) console.error(`[portal] a login link could not be sent: ${result.message}`);
}

export async function registerClient(
  _prevState: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const name = clip(formData.get("name"), 100);
  const email = clip(formData.get("email"), 201).toLowerCase();
  const company = clip(formData.get("company"), 150);
  const phone = clip(formData.get("phone"), 40);

  if (!name || !validEmail(email)) {
    return { error: "Enter your name and a valid email address." };
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const rateLimitKey = `portal-register:${ip}`;

  const limit = await takeAttempt(rateLimitKey);
  if (!limit.allowed) {
    const minutes = Math.ceil(limit.retryAfterMs / 60000);
    return { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }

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

  after(async () => {
    const supabase = getSupabaseAdminClient();
    const { data: existing } = await supabase.from("clients").select("id").eq("email", email).maybeSingle();
    if (!existing) {
      const { error } = await supabase.from("clients").insert({ name, email, company: company || null, phone: phone || null });
      if (error) return console.error("[portal] account not created:", error.message);
    }
    await sendLoginLink(email, secret, existing ? "Sign in to your Unique Choice client portal" : "Welcome — sign in to your Unique Choice client portal");
  });

  return { message: "Check your email: we have sent a sign-in link. It works once and for 15 minutes." };
}

export async function getPortalClient(email: string): Promise<Client | null> {
  if ((await requirePortalEmail()) !== email) return null;
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from("clients").select("*").eq("email", email.toLowerCase()).maybeSingle();
  if (error) return null;
  return data as Client | null;
}

export async function getPortalShipments(email: string): Promise<Shipment[]> {
  if ((await requirePortalEmail()) !== email) return [];
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("shipments")
    .select("*")
    .eq("customer_email", email.toLowerCase())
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
    .eq("email", email.toLowerCase())
    .order("created_at", { ascending: false });

  if (error) return [];
  return data as QuoteRequest[];
}
