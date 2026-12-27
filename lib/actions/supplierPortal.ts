"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { validEmail } from "@/lib/ai/lead";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { takeAttempt } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { createLoginLinkToken, getSupplierEmailIfValid, requireSupplierEmailAction } from "@/lib/supplierAuth";
import { validateAndUploadFile, processGalleryUpload, IMAGE_TYPES, LICENSE_TYPES } from "@/lib/supplierFileUpload";
import { syncSupplierCategories } from "@/lib/supplierCategories";
import type { Supplier } from "@/lib/supabase/types";

const SITE_URL = "https://theuniquechoice.com";

export interface RequestLinkState {
  message?: string;
  error?: string;
}

export interface UpdateProfileState {
  message?: string;
  error?: string;
}

function supplierLoginEmailHtml(link: string): string {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; color: #0f1c17;">
      <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #059669; margin: 0 0 12px;">
        The Unique Choice
      </p>
      <h1 style="font-size: 20px; margin: 0 0 12px;">Sign in to your supplier account</h1>
      <p style="font-size: 14px; color: #5b6b64; margin: 0 0 20px;">
        Click the button below to sign in. This link expires in 15 minutes.
      </p>
      <a href="${link}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 999px;">
        Sign in to my supplier account
      </a>
      <p style="font-size: 12px; color: #9ca3af; margin-top: 24px;">
        If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `;
}

export async function requestSupplierLoginLink(
  _prevState: RequestLinkState,
  formData: FormData
): Promise<RequestLinkState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 201);
  if (!validEmail(email)) {
    return { error: "Enter a valid email address." };
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const rateLimitKey = `supplier-portal:${ip}`;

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

  const secret = process.env.SUPPLIER_SESSION_SECRET;
  if (!secret) {
    return {
      error:
        "The supplier account isn't configured yet. Set SUPPLIER_SESSION_SECRET as an environment variable on your hosting.",
    };
  }

  // As on the client portal: the same answer either way, and the work happens after it is sent.
  after(async () => {
    const { data: supplier } = await getSupabaseAdminClient().from("suppliers").select("id").eq("email", email).maybeSingle();
    if (!supplier || !(await takeAttempt(`login-mail:supplier:${email}`, { maxAttempts: 4, windowMs: 60 * 60_000 })).allowed) return;
    const link = `${SITE_URL}/supplier-portal/verify?token=${encodeURIComponent(createLoginLinkToken(email, secret))}`;
    const result = await sendEmail({ to: email, subject: "Sign in to your Unique Choice supplier account", html: supplierLoginEmailHtml(link) });
    if (!result.ok) console.error(`[supplier-portal] a login link could not be sent: ${result.message}`);
  });
  return { message: "If there is a supplier account for that email, we have sent it a sign-in link. It works once and for 15 minutes." };
}

export async function getSupplierBySelf(email: string): Promise<Supplier | null> {
  if ((await getSupplierEmailIfValid()) !== email) return null;
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from("suppliers").select("*").eq("email", email.toLowerCase()).maybeSingle();
  if (error) return null;
  return data as Supplier | null;
}

export interface ReferralRow {
  id: string;
  company_name: string;
  status: Supplier["status"];
  created_at: string;
}

/** Self-authenticating (resolves the caller's own supplier id from their
 * session rather than trusting a passed-in id) since this is an exported
 * server action any script could otherwise call directly with an
 * arbitrary supplier id. */
export async function getMyReferrals(): Promise<ReferralRow[]> {
  const email = await requireSupplierEmailAction();
  const supabase = getSupabaseAdminClient();
  const { data: supplier } = await supabase.from("suppliers").select("id").eq("email", email.toLowerCase()).maybeSingle();
  if (!supplier) return [];

  const { data, error } = await supabase
    .from("suppliers")
    .select("id, company_name, status, created_at")
    .eq("referred_by_supplier_id", supplier.id)
    .order("created_at", { ascending: false });
  if (error) return [];
  return data as ReferralRow[];
}

export interface SupplierProfileInput {
  company_name: string;
  contact_name: string;
  phone: string;
  product_categories: string;
  business_address: string;
  country: string;
  bio: string;
  category_ids: string[];
  notes: string;
}

/** Self-service edit — deliberately narrower than the admin's updateSupplier:
 * no status, rating, admin_notes, or email change. Email is how the session
 * itself is scoped, so letting it change here would be an account-identity
 * change dressed up as a profile edit. */
export async function updateOwnSupplierProfile(
  input: SupplierProfileInput,
  formData?: FormData
): Promise<UpdateProfileState> {
  // Whose profile this is comes from the signed session, never from the browser.
  const email = await requireSupplierEmailAction();
  if (!input.company_name.trim() || !input.contact_name.trim()) {
    return { error: "Company name and contact name are required." };
  }

  const supabase = getSupabaseAdminClient();
  const { data: existing } = await supabase.from("suppliers").select("*").eq("email", email.toLowerCase()).maybeSingle();
  if (!existing) {
    return { error: "We couldn't find your supplier account." };
  }

  const cut = (value: string, max: number) => String(value ?? "").trim().slice(0, max) || null;
  const update: Record<string, unknown> = {
    company_name: input.company_name.trim().slice(0, 150),
    contact_name: input.contact_name.trim().slice(0, 100),
    phone: cut(input.phone, 40),
    product_categories: cut(input.product_categories, 300),
    business_address: cut(input.business_address, 300),
    country: cut(input.country, 80),
    bio: cut(input.bio, 2000),
    notes: cut(input.notes, 2000),
    updated_at: new Date().toISOString(),
  };

  if (formData) {
    const pathPrefix = `suppliers/${existing.id}`;
    const licenseResult = await validateAndUploadFile(formData, "business_license", LICENSE_TYPES, pathPrefix);
    if (licenseResult) {
      if (!licenseResult.ok) return { error: licenseResult.message };
      update.business_license_url = licenseResult.url;
    }
    const cardResult = await validateAndUploadFile(formData, "visiting_card", IMAGE_TYPES, pathPrefix);
    if (cardResult) {
      if (!cardResult.ok) return { error: cardResult.message };
      update.visiting_card_url = cardResult.url;
    }
    const photoResult = await validateAndUploadFile(formData, "company_photo", IMAGE_TYPES, pathPrefix);
    if (photoResult) {
      if (!photoResult.ok) return { error: photoResult.message };
      update.company_photo_url = photoResult.url;
    }
    const galleryResult = await processGalleryUpload(formData, pathPrefix, (existing.gallery_urls as string[] | null) ?? []);
    if (!galleryResult.ok) return { error: galleryResult.message };
    update.gallery_urls = galleryResult.urls;
  }

  // Who the company says it is was checked before approval. A new name or licence has to be checked again, and the
  // public listing waits for that. New photos only ask the team to look.
  const identity = existing.status === "approved" && (update.company_name !== existing.company_name || !!update.business_license_url);
  const photos = existing.status === "approved" && (!!update.company_photo_url || (!!update.gallery_urls && JSON.stringify(update.gallery_urls) !== JSON.stringify(existing.gallery_urls)));
  if (identity) update.status = "pending";

  const { error } = await supabase.from("suppliers").update(update).eq("id", existing.id).eq("email", email);
  if (error) return { error: "Something went wrong saving your profile. Please try again." };

  await syncSupplierCategories(existing.id as string, input.category_ids);
  if (identity || photos) {
    const title = `Check ${String(update.company_name)}: ${identity ? "name or licence changed" : "new photos"}`.slice(0, 200);
    await supabase.from("tasks").insert({ title, link: `/admin/suppliers/${existing.id}`, source: "supplier", due_on: new Date().toISOString().slice(0, 10) });
  }
  return { message: identity ? "Saved. Because the company name or licence changed, your listing is hidden until our team has checked it." : "Your profile has been updated." };
}
