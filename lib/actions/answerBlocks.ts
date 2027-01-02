"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { locales } from "@/lib/i18n";
import { normalizePath } from "@/lib/answerBlocks";

/** Owner-only: the answer blocks each page shows. Nothing here sends anything. */

type Result = { error?: string };
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const db = () => getSupabaseAdminClient().from("answer_blocks");

export interface AnswerBlockRow {
  id: string;
  path: string;
  locale: string;
  question: string;
  answer: string;
  sort: number;
  is_live: boolean;
  source: "manual" | "search";
  search_query: string | null;
  impressions: number | null;
  clicks: number | null;
  position: number | null;
}

function refresh(path: string) {
  revalidatePath("/admin/answer-blocks");
  revalidatePath(`/[locale]${path === "/" ? "" : path}`, "page");
}

export async function getAnswerBlocks(): Promise<{ rows: AnswerBlockRow[]; problem?: string }> {
  await requireAdminAction();
  const { data, error } = await db().select("*").order("is_live", { ascending: true }).order("impressions", { ascending: false }).limit(500);
  if (error) return { rows: [], problem: "The answer blocks could not be read. The table may not be set up yet." };
  return { rows: (data ?? []) as AnswerBlockRow[] };
}

export async function saveAnswerBlock(input: { id?: string; path: string; locale: string; question: string; answer: string; sort: number; is_live: boolean }): Promise<Result> {
  await requireAdminAction();
  if (!(locales as readonly string[]).includes(input.locale)) return { error: "Choose a language." };
  if (!/^\/?[a-z0-9/._-]*$/i.test(input.path.trim())) return { error: "Write the page address as it is after the domain, for example /shipping." };
  const row = {
    path: normalizePath(input.path, locales),
    locale: input.locale,
    question: text(input.question, 160),
    answer: text(input.answer, 600),
    sort: Math.trunc(Number(input.sort)) || 0,
    is_live: Boolean(input.is_live),
    updated_at: new Date().toISOString(),
  };
  if (!row.question) return { error: "Write the question." };
  if (row.is_live && !row.answer) return { error: "Write the answer before it goes on the page." };
  const { error } = input.id ? await db().update(row).eq("id", String(input.id)) : await db().insert({ ...row, source: "manual" });
  if (error) return { error: "It could not be saved." };
  refresh(row.path);
  return {};
}

export async function setAnswerBlockLive(id: string, live: boolean): Promise<Result> {
  await requireAdminAction();
  const { data } = await db().select("path, answer").eq("id", String(id)).maybeSingle();
  if (!data) return { error: "It is no longer there." };
  if (live && !String(data.answer ?? "").trim()) return { error: "Write the answer before it goes on the page." };
  const { error } = await db().update({ is_live: Boolean(live), updated_at: new Date().toISOString() }).eq("id", String(id));
  if (error) return { error: "It could not be saved." };
  refresh(String(data.path));
  return {};
}

export async function deleteAnswerBlock(id: string): Promise<Result> {
  await requireAdminAction();
  const { data } = await db().select("path").eq("id", String(id)).maybeSingle();
  const { error } = await db().delete().eq("id", String(id));
  if (error) return { error: "It could not be removed." };
  refresh(String(data?.path ?? "/"));
  return {};
}
