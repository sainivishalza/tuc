"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { locales } from "@/lib/i18n";
import { funnel, indiaDay, indiaTime, shiftMonth, TICKET_STATUSES, weekOnWeek, type Deal, type TicketStatus } from "@/lib/teamWork";

/** Owner-only records: projects, bugs and checks, brand notes, the FAQ, support status, payment status and the reports. Nothing here sends anything. */

type Result = { error?: string };

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const db = () => getSupabaseAdminClient();

function done(error: unknown, page: string): Result {
  if (error) return { error: "It could not be saved." };
  revalidatePath(page);
  return {};
}

export interface Project {
  id: string;
  title: string;
  goal: string;
  milestones: { id: string; title: string; due_on: string | null; done: boolean }[];
}

export async function getProjects(): Promise<{ projects: Project[]; problem?: string }> {
  await requireAdminAction();
  const { data, error } = await db().from("projects").select("id, title, goal, milestones(id, title, due_on, done, created_at)").order("created_at", { ascending: false }).limit(100);
  if (error) return { projects: [], problem: "Projects could not be read. The table may not be set up yet." };
  const projects = (data ?? []) as unknown as Project[];
  for (const p of projects) p.milestones = [...(p.milestones ?? [])].sort((a, b) => (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"));
  return { projects };
}

export async function addProject(title: string, goal: string): Promise<Result> {
  await requireAdminAction();
  if (!text(title, 200)) return { error: "Name the project." };
  return done((await db().from("projects").insert({ title: text(title, 200), goal: text(goal, 2000) })).error, "/admin/projects");
}

export async function addMilestone(projectId: string, title: string, due: string): Promise<Result> {
  await requireAdminAction();
  if (!text(title, 200)) return { error: "Say what the milestone is." };
  if (due && !DATE.test(due)) return { error: "Check the date." };
  return done((await db().from("milestones").insert({ project_id: String(projectId), title: text(title, 200), due_on: due || null })).error, "/admin/projects");
}

export async function setMilestone(id: string, isDone: boolean): Promise<Result> {
  await requireAdminAction();
  return done((await db().from("milestones").update({ done: isDone === true }).eq("id", String(id))).error, "/admin/projects");
}

export async function deleteProject(id: string): Promise<Result> {
  await requireAdminAction();
  return done((await db().from("projects").delete().eq("id", String(id))).error, "/admin/projects");
}

export interface WorkItem {
  id: string;
  kind: "bug" | "check";
  title: string;
  detail: string;
  done: boolean;
  created_at: string;
}

export async function getWorkItems(): Promise<{ items: WorkItem[]; problem?: string }> {
  await requireAdminAction();
  const { data, error } = await db().from("work_items").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) return { items: [], problem: "The list could not be read. The table may not be set up yet." };
  return { items: (data ?? []) as WorkItem[] };
}

export async function addWorkItem(kind: string, title: string, detail: string): Promise<Result> {
  await requireAdminAction();
  if (kind !== "bug" && kind !== "check") return { error: "Choose bug or check." };
  if (!text(title, 200)) return { error: "Write a short title." };
  return done((await db().from("work_items").insert({ kind, title: text(title, 200), detail: text(detail, 2000) })).error, "/admin/quality");
}

export async function setWorkItem(id: string, isDone: boolean): Promise<Result> {
  await requireAdminAction();
  return done((await db().from("work_items").update({ done: isDone === true }).eq("id", String(id))).error, "/admin/quality");
}

/** A new round of testing: every check goes back to not done. */
export async function restartChecks(): Promise<Result> {
  await requireAdminAction();
  return done((await db().from("work_items").update({ done: false }).eq("kind", "check")).error, "/admin/quality");
}

export async function deleteWorkItem(id: string): Promise<Result> {
  await requireAdminAction();
  return done((await db().from("work_items").delete().eq("id", String(id))).error, "/admin/quality");
}

export interface BrandNote {
  id: string;
  title: string;
  note: string;
  image_url: string;
}

export async function getBrandNotes(): Promise<{ notes: BrandNote[]; problem?: string }> {
  await requireAdminAction();
  const { data, error } = await db().from("brand_notes").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) return { notes: [], problem: "The board could not be read. The table may not be set up yet." };
  return { notes: (data ?? []) as BrandNote[] };
}

export async function addBrandNote(title: string, note: string, imageUrl: string): Promise<Result> {
  await requireAdminAction();
  const url = text(imageUrl, 500);
  if (!text(title, 120)) return { error: "Give it a name." };
  if (url && !url.startsWith("https://") && !url.startsWith("/")) return { error: "The picture address must start with https://" };
  return done((await db().from("brand_notes").insert({ title: text(title, 120), note: text(note, 1000), image_url: url })).error, "/admin/brand");
}

export async function deleteBrandNote(id: string): Promise<Result> {
  await requireAdminAction();
  return done((await db().from("brand_notes").delete().eq("id", String(id))).error, "/admin/brand");
}

export interface SiteFaq {
  id: string;
  locale: string;
  question: string;
  answer: string;
  sort: number;
}

export async function getFaqs(): Promise<{ faqs: SiteFaq[]; problem?: string }> {
  await requireAdminAction();
  const { data, error } = await db().from("site_faqs").select("*").order("locale").order("sort").order("created_at").limit(500);
  if (error) return { faqs: [], problem: "The questions could not be read. The table may not be set up yet." };
  return { faqs: (data ?? []) as SiteFaq[] };
}

function refreshHome() {
  revalidatePath("/admin/faq");
  revalidatePath("/[locale]", "page");
}

export async function saveFaq(input: { id?: string; locale: string; question: string; answer: string; sort: number }): Promise<Result> {
  await requireAdminAction();
  if (!(locales as readonly string[]).includes(input.locale)) return { error: "Choose a language." };
  const row = { locale: input.locale, question: text(input.question, 300), answer: text(input.answer, 3000), sort: Math.trunc(Number(input.sort)) || 0 };
  if (!row.question || !row.answer) return { error: "Write both the question and the answer." };
  const { error } = input.id ? await db().from("site_faqs").update(row).eq("id", String(input.id)) : await db().from("site_faqs").insert(row);
  if (error) return { error: "It could not be saved." };
  refreshHome();
  return {};
}

export async function deleteFaq(id: string): Promise<Result> {
  await requireAdminAction();
  const { error } = await db().from("site_faqs").delete().eq("id", String(id));
  if (error) return { error: "It could not be removed." };
  refreshHome();
  return {};
}

export async function getTicketStatuses(): Promise<Record<string, { status: TicketStatus; updated_at: string }>> {
  await requireStaffAction();
  const { data } = await db().from("inbox_threads").select("*").limit(1000);
  return Object.fromEntries((data ?? []).map((r) => [`${r.channel}:${r.thread}`, { status: r.status as TicketStatus, updated_at: String(r.updated_at) }]));
}

export async function setTicketStatus(channel: string, thread: string, status: string): Promise<Result> {
  await requireStaffAction();
  if (!(TICKET_STATUSES as readonly string[]).includes(status)) return { error: "Unknown status." };
  return done((await db().from("inbox_threads").upsert({ channel: text(channel, 20), thread: text(thread, 300), status, updated_at: new Date().toISOString() }, { onConflict: "channel,thread" })).error, "/admin/inbox");
}

export async function getPaymentStatus(shipmentId: string): Promise<string | null> {
  await requireAdminAction();
  const { data, error } = await db().from("shipments").select("payment_status").eq("id", String(shipmentId)).maybeSingle();
  return error || !data ? null : String(data.payment_status);
}

export async function setPaymentStatus(shipmentId: string, status: string): Promise<Result> {
  await requireAdminAction();
  if (!["unpaid", "part", "paid"].includes(status)) return { error: "Unknown status." };
  return done((await db().from("shipments").update({ payment_status: status }).eq("id", String(shipmentId))).error, `/admin/shipments/${shipmentId}`);
}

export async function getSalesReport() {
  await requireAdminAction();
  const now = Date.now();
  const twoWeeks = new Date(now - 14 * 86_400_000).toISOString();
  const [deals, mail, leads, shipments] = await Promise.all([
    db().from("quote_requests").select("status, created_at, quoted_value").order("created_at", { ascending: false }).limit(2000),
    db().from("inbox_messages").select("direction, created_at").gte("created_at", twoWeeks).limit(2000),
    db().from("meta_leads").select("created_at").gte("created_at", twoWeeks).limit(500),
    db().from("shipments").select("payment_status").limit(2000),
  ]);
  const all = (deals.data ?? []) as Deal[];
  const messages = mail.data ?? [];
  const dates = (direction: string) => messages.filter((m) => m.direction === direction).map((m) => String(m.created_at));
  return {
    funnel: funnel(all),
    week: [
      { label: "New quote requests", ...weekOnWeek(all.map((d) => d.created_at), now) },
      { label: "Messages received", ...weekOnWeek(dates("in"), now) },
      { label: "Replies sent", ...weekOnWeek(dates("out"), now) },
      { label: "Ad leads", ...weekOnWeek((leads.data ?? []).map((l) => String(l.created_at)), now) },
    ],
    payments: shipments.error ? null : Object.fromEntries(["unpaid", "part", "paid"].map((s) => [s, (shipments.data ?? []).filter((r) => r.payment_status === s).length])),
  };
}

export async function getCalendar(month: string): Promise<{ day: string; text: string; kind: string }[]> {
  await requireAdminAction();
  if (!/^\d{4}-\d{2}$/.test(month)) return [];
  const first = `${month}-01`;
  const next = `${shiftMonth(month, 1)}-01`;
  const from = new Date(`${first}T00:00:00+05:30`);
  const to = new Date(`${next}T00:00:00+05:30`);
  const [posts, mail, stones] = await Promise.all([
    db().from("social_posts").select("title, body, post_at, status").gte("post_at", from.toISOString()).lt("post_at", to.toISOString()).limit(500),
    db().from("email_campaigns").select("name, scheduled_at, status").gte("scheduled_at", from.toISOString()).lt("scheduled_at", to.toISOString()).limit(200),
    db().from("milestones").select("title, due_on").gte("due_on", first).lt("due_on", next).limit(200),
  ]);
  return [
    ...(posts.data ?? []).map((p) => ({ day: indiaDay(String(p.post_at)), text: `${indiaTime(String(p.post_at))} ${String(p.title || p.body).slice(0, 60)}`, kind: `Post, ${p.status}` })),
    ...(mail.data ?? []).map((c) => ({ day: indiaDay(String(c.scheduled_at)), text: `${indiaTime(String(c.scheduled_at))} ${String(c.name).slice(0, 60)}`, kind: `Email, ${c.status}` })),
    ...(stones.data ?? []).map((s) => ({ day: String(s.due_on), text: String(s.title).slice(0, 60), kind: "Milestone" })),
  ];
}
