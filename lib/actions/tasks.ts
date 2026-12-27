"use server";

import { revalidatePath } from "next/cache";
import { getViewer, requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { contactToday, sortTasks, type ContactRow, type Task } from "@/lib/crm/tasks";

export interface TaskPage {
  tasks: Task[];
  people: string[];
  contact: { id: string; name: string; email: string; product: string; reason: string; days: number }[];
}

export async function getTaskPage(): Promise<TaskPage> {
  await requireStaffAction();
  const supabase = getSupabaseAdminClient();
  const [tasks, staff, deals, sent] = await Promise.all([
    supabase.from("tasks").select("*").order("created_at", { ascending: false }).limit(300),
    supabase.from("admin_staff").select("name, active"),
    supabase.from("quote_requests").select("*").order("created_at", { ascending: false }).limit(300),
    supabase.from("inbox_messages").select("thread, created_at, direction").eq("direction", "out").order("created_at").limit(1000),
  ]);
  const lastContact: Record<string, string> = {};
  for (const m of sent.data ?? []) lastContact[String(m.thread).toLowerCase()] = String(m.created_at);
  const open = ((deals.data ?? []) as (ContactRow & { product: string | null })[]).filter((d) => d.status === "new" || d.status === "contacted");
  return {
    tasks: sortTasks((tasks.data ?? []) as Task[]),
    people: ["Owner", ...(staff.data ?? []).filter((s) => s.active).map((s) => String(s.name))],
    contact: contactToday(open, lastContact, Date.now()).slice(0, 15).map(({ deal, reason, days }) => ({ id: deal.id, name: deal.name, email: deal.email, product: deal.product ?? "", reason, days })),
  };
}

export async function addTask(input: { title: string; assignee: string; due_on: string; person: string; note: string; link?: string }): Promise<{ error?: string }> {
  await requireStaffAction();
  const title = input.title.trim().slice(0, 200);
  if (!title) return { error: "Say what needs doing." };
  if (input.due_on && !/^\d{4}-\d{2}-\d{2}$/.test(input.due_on)) return { error: "Check the date." };
  const link = input.link?.startsWith("/admin/") ? input.link.slice(0, 300) : "";
  const { error } = await getSupabaseAdminClient().from("tasks").insert({ title, assignee: input.assignee.trim().slice(0, 100) || "Owner", due_on: input.due_on || null, person: input.person.trim().slice(0, 200), note: input.note.trim().slice(0, 2000), link });
  if (error) return { error: error.message };
  revalidatePath("/admin/tasks");
  return {};
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
  await requireStaffAction();
  await getSupabaseAdminClient().from("tasks").update({ status: done ? "done" : "open", done_at: done ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath("/admin/tasks");
}

export async function deleteTask(id: string): Promise<void> {
  if ((await getViewer())?.role !== "owner") throw new Error("Only the owner can delete a task.");
  await getSupabaseAdminClient().from("tasks").delete().eq("id", id);
  revalidatePath("/admin/tasks");
}
