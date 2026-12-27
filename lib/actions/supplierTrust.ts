"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { requireSupplierEmailAction } from "@/lib/supplierAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { logChange } from "@/lib/adminLog";
import { CHECKS, validChecks, type SupplierCheck } from "@/lib/supplierChecks";
import { productQuality } from "@/lib/productQuality";
import { supplierScore } from "@/lib/supplierScore";
import type { Supplier, SupplierProduct } from "@/lib/supabase/types";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const plain = (email: string) => email.replace(/[\\%_]/g, "\\$&");

async function agreementText(): Promise<string> {
  const { data } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").maybeSingle();
  return String(data?.supplier_agreement ?? "").trim();
}

export async function getSupplierScore(supplier: Supplier) {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const [checks, products, reviews, signed] = await Promise.all([
    supabase.from("supplier_checks").select("*").eq("supplier_id", supplier.id),
    supabase.from("supplier_products").select("*").eq("supplier_id", supplier.id),
    supabase.from("supplier_reviews").select("rating").eq("supplier_id", supplier.id).eq("status", "approved"),
    supabase.from("supplier_agreements").select("id").eq("supplier_id", supplier.id).limit(1),
  ]);
  const items = (products.data ?? []) as (SupplierProduct & { photo_note: string | null })[];
  const ratings = (reviews.data ?? []).map((r) => Number(r.rating));
  const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  return supplierScore({
    checks: validChecks((checks.data ?? []) as SupplierCheck[], new Date().toISOString().slice(0, 10)).length,
    totalChecks: Object.keys(CHECKS).length,
    hasLicence: !!supplier.business_license_url,
    hasProfile: !!(supplier.bio && supplier.business_address && supplier.company_photo_url),
    signed: !!signed.data?.length,
    productQuality: mean(items.map((p) => productQuality(p).percent)),
    reviewAverage: mean(ratings),
    reviewCount: ratings.length,
    copiedPhotos: items.filter((p) => p.photo_note).length,
  });
}

export interface SignedAgreement {
  id: string;
  company: string;
  signed_name: string;
  signed_at: string;
  current: boolean;
}

export async function getAgreementAdmin(): Promise<{ text: string; signed: SignedAgreement[] }> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const [text, { data: rows }, { data: suppliers }] = await Promise.all([agreementText(), supabase.from("supplier_agreements").select("id, supplier_id, signed_name, signed_at, agreement_hash").order("signed_at", { ascending: false }), supabase.from("suppliers").select("id, company_name")]);
  const names = new Map((suppliers ?? []).map((s) => [s.id, String(s.company_name)]));
  return { text, signed: (rows ?? []).map((r) => ({ id: r.id, company: names.get(r.supplier_id) ?? "", signed_name: r.signed_name, signed_at: r.signed_at, current: r.agreement_hash === hash(text) })) };
}

export async function saveAgreementText(text: string): Promise<{ error?: string }> {
  await requireAdminAction();
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ supplier_agreement: text.trim().slice(0, 30_000) }).eq("id", "default");
  if (error) return { error: error.message };
  await logChange(text.trim() ? "Changed the supplier agreement" : "Removed the supplier agreement");
  revalidatePath("/admin/agreement");
  return {};
}

/** The supplier's own view: the text, and when they signed this version. */
export async function getMyAgreement(): Promise<{ text: string; signedAt: string | null; signedName: string }> {
  const email = await requireSupplierEmailAction();
  const text = await agreementText();
  const supabase = getSupabaseAdminClient();
  const { data: supplier } = await supabase.from("suppliers").select("id").ilike("email", plain(email)).maybeSingle();
  if (!supplier || !text) return { text, signedAt: null, signedName: "" };
  const { data } = await supabase.from("supplier_agreements").select("signed_at, signed_name").eq("supplier_id", supplier.id).eq("agreement_hash", hash(text)).maybeSingle();
  return { text, signedAt: data?.signed_at ?? null, signedName: data?.signed_name ?? "" };
}

/** Stores the exact text that was shown, so later changes do not touch what was signed. */
export async function signAgreement(signedName: string, shownText: string): Promise<{ ok: boolean; message: string }> {
  const email = await requireSupplierEmailAction();
  const name = signedName.trim().slice(0, 150);
  if (name.length < 3) return { ok: false, message: "Write your full name." };
  const text = await agreementText();
  if (!text || text !== shownText.trim()) return { ok: false, message: "The agreement has changed. Load the page again and read it." };
  const supabase = getSupabaseAdminClient();
  const { data: supplier } = await supabase.from("suppliers").select("id").ilike("email", plain(email)).maybeSingle();
  if (!supplier) return { ok: false, message: "We couldn't find your supplier account." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() ?? "";
  const { error } = await supabase.from("supplier_agreements").upsert({ supplier_id: supplier.id, signed_name: name, agreement: text, agreement_hash: hash(text), ip }, { onConflict: "supplier_id,agreement_hash", ignoreDuplicates: true });
  if (error) return { ok: false, message: "Something went wrong. Please try again." };
  revalidatePath("/supplier-portal/agreement");
  return { ok: true, message: "Signed. Thank you." };
}
