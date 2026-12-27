"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { readCall, type CallInput, type CallRequest } from "@/lib/crm/calls";

export async function requestCall(input: CallInput, turnstileToken: string): Promise<{ ok: boolean }> {
  const call = readCall(input ?? {}, Date.now());
  if (!call) return { ok: false };
  const ip = (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  if (!(await checkRateLimit(`call:${ip}`)).allowed) return { ok: false };
  await recordFailedAttempt(`call:${ip}`, { maxAttempts: 3, windowMs: 60 * 60_000 });
  if (!(await verifyTurnstileToken(turnstileToken, ip))) return { ok: false };
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("call_requests").insert(call);
  if (error) return { ok: false };
  await supabase.from("tasks").insert({ title: `Call ${call.name}: agree the time`, person: call.email, note: call.topic, link: "/admin/tasks", source: "call", due_on: new Date().toISOString().slice(0, 10) });
  return { ok: true };
}

export async function getCalls(): Promise<CallRequest[]> {
  await requireStaffAction();
  const { data } = await getSupabaseAdminClient().from("call_requests").select("*").in("status", ["new", "agreed"]).order("wanted_at").limit(100);
  return (data ?? []) as CallRequest[];
}

export async function setCallStatus(id: string, status: CallRequest["status"]): Promise<void> {
  await requireStaffAction();
  if (!["new", "agreed", "done", "declined"].includes(status)) throw new Error("Unknown status.");
  await getSupabaseAdminClient().from("call_requests").update({ status }).eq("id", id);
  revalidatePath("/admin/tasks");
}
