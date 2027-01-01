"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { logChange } from "@/lib/adminLog";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { seal } from "@/lib/secretBox";
import { refreshGsc } from "@/lib/gscStore";
import { youtubeId } from "@/lib/youtube";
import { locales } from "@/lib/i18n";
import { DETAIL_FIELDS, type SourcingDetails } from "@/lib/sourcingDetails.shared";

export type Saved = { ok: boolean; message: string };

const HTTPS = /^https:\/\/[^\s"<>]+$/;

export async function saveSearchSettings(input: { bing_verification: string; linkedin_url: string; youtube_url: string; google_business_url: string }): Promise<Saved> {
  await requireAdminAction();
  const bing = input.bing_verification.trim();
  if (bing && !/^[A-Za-z0-9]{16,64}$/.test(bing)) return { ok: false, message: "Paste only the code from Bing, letters and numbers." };
  const links = { linkedin_url: input.linkedin_url.trim(), youtube_url: input.youtube_url.trim(), google_business_url: input.google_business_url.trim() };
  if (Object.values(links).some((l) => l && !HTTPS.test(l))) return { ok: false, message: "Each link must start with https://." };
  const { error } = await getSupabaseAdminClient().from("site_theme").update({ bing_verification: bing, ...links }).eq("id", "default");
  if (error) return { ok: false, message: error.message };
  await logChange("Saved search settings", "SEO");
  revalidateTag("site-theme", "max");
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

export async function getAllSourcingDetails(): Promise<SourcingDetails[]> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("sourcing_details").select("*");
  return (data ?? []) as SourcingDetails[];
}

export async function saveSourcingDetails(input: Omit<SourcingDetails, "updated_at">): Promise<Saved> {
  await requireAdminAction();
  if (!/^[a-z0-9-]{1,100}$/.test(input.slug) || !(locales as readonly string[]).includes(input.locale)) return { ok: false, message: "Choose a page and a language." };
  const video = input.video_url.trim();
  if (video && !youtubeId(video)) return { ok: false, message: "The video must be a YouTube address." };
  const row = { slug: input.slug, locale: input.locale, video_url: video, updated_at: new Date().toISOString(), ...Object.fromEntries(DETAIL_FIELDS.map((f) => [f, String(input[f] ?? "").trim().slice(0, 1000)])) };
  const { error } = await getSupabaseAdminClient().from("sourcing_details").upsert(row, { onConflict: "slug,locale" });
  if (error) return { ok: false, message: error.message };
  await logChange("Saved page facts", `${input.locale}/${input.slug}`);
  revalidatePath(`/${input.locale}/sourcing/${input.slug}`);
  if (input.locale === "en") revalidatePath("/[locale]/sourcing/[slug]", "page");
  return { ok: true, message: "Saved. Empty fields are not shown." };
}

export async function saveGscClient(clientId: string, clientSecret: string): Promise<Saved> {
  await requireAdminAction();
  const { error } = await getSupabaseAdminClient().from("platform_settings").update({ gsc_client_id: clientId.trim().slice(0, 200), ...(clientSecret.trim() ? { gsc_client_secret: seal(clientSecret.trim().slice(0, 200)) } : {}) }).eq("id", "default");
  if (error) return { ok: false, message: error.message };
  await logChange("Saved the Search Console client", "SEO");
  revalidatePath("/admin/seo");
  return { ok: true, message: "Saved." };
}

export async function checkSearchConsole(): Promise<Saved> {
  await requireAdminAction();
  const message = await refreshGsc();
  revalidatePath("/admin/seo");
  return { ok: true, message };
}
