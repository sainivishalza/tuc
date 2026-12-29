"use server";

import { isSystemSender } from "@/lib/agent/plan";
import { seal } from "@/lib/secretBox";
import { logChange } from "@/lib/adminLog";
import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";
import { askAi } from "@/lib/ai/store";
import { frameReply, replyHtml, replyMessages } from "@/lib/ai/replyDraft";
import { fetchMail, inboxSettings, saveMessages } from "@/lib/inbox/store";
import { replyRequest } from "@/lib/inbox/meta";
import type { Channel, InboxSettings, NewMessage } from "@/lib/inbox/types";

export interface InboxMessage extends NewMessage {
  id: string;
  is_read: boolean;
}

export interface Thread {
  key: string;
  channel: Channel;
  thread: string;
  name: string;
  unread: number;
  messages: InboxMessage[];
}

export async function getThreads(): Promise<Thread[]> {
  await requireStaffAction();
  const { data } = await getSupabaseAdminClient().from("inbox_messages").select("*").order("created_at", { ascending: false }).limit(500);
  const threads = new Map<string, Thread>();
  for (const message of (data ?? []) as InboxMessage[]) {
    const key = `${message.channel}:${message.thread}`;
    const t = threads.get(key) ?? { key, channel: message.channel, thread: message.thread, name: message.thread, unread: 0, messages: [] };
    if (message.direction === "in" && message.sender_name) t.name = message.sender_name;
    if (message.direction === "in" && !message.is_read) t.unread++;
    t.messages.unshift(message);
    threads.set(key, t);
  }
  return [...threads.values()];
}

export async function getUnreadInboxCount(): Promise<number> {
  await requireStaffAction();
  const { data } = await getSupabaseAdminClient().from("inbox_messages").select("channel, thread").eq("direction", "in").eq("is_read", false).limit(500);
  return (data ?? []).filter((m) => !isSystemSender(String(m.channel), String(m.thread))).length;
}

export async function markRead(channel: Channel, thread: string): Promise<void> {
  await requireStaffAction();
  await getSupabaseAdminClient().from("inbox_messages").update({ is_read: true }).eq("channel", channel).eq("thread", thread);
}

/** The stored conversation decides who is written to, never the browser. */
async function history(channel: Channel, thread: string): Promise<InboxMessage[]> {
  const { data } = await getSupabaseAdminClient().from("inbox_messages").select("*").eq("channel", channel).eq("thread", thread).order("created_at", { ascending: false }).limit(10);
  return ((data ?? []) as InboxMessage[]).reverse();
}

export async function draftInboxReply(channel: Channel, thread: string): Promise<{ body?: string; error?: string }> {
  await requireStaffAction();
  const messages = await history(channel, thread);
  const name = [...messages].reverse().find((m) => m.direction === "in")?.sender_name ?? "";
  const answer = await askAi(replyMessages({ customer: name, asked: messages.map((m) => `${m.direction === "in" ? "Customer" : "Us"}: ${m.body}`) }));
  if (!answer) return { error: "No AI service answered." };
  return { body: channel === "email" ? frameReply(name, answer.text) : answer.text };
}

export async function sendInboxReply(channel: Channel, thread: string, text: string): Promise<{ ok: boolean; message: string }> {
  await requireStaffAction();
  const body = text.trim().slice(0, 4000);
  const messages = await history(channel, thread);
  const last = [...messages].reverse().find((m) => m.direction === "in");
  if (!body || !last) return { ok: false, message: "Write a message." };

  if (channel === "email") {
    const subject = last.subject.startsWith("Re:") ? last.subject : `Re: ${last.subject || "your message"}`;
    const sent = await sendEmail({ to: thread, subject, html: replyHtml(body), text: body });
    if (!sent.ok) return { ok: false, message: sent.message };
  } else {
    const request = replyRequest(channel, thread, body, await inboxSettings());
    if ("error" in request) return { ok: false, message: request.error };
    const res = await fetch(request.url, { method: "POST", headers: { Authorization: `Bearer ${request.token}`, "Content-Type": "application/json" }, body: JSON.stringify(request.body), signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!res?.ok) return { ok: false, message: `Meta did not accept the message${res ? ` (HTTP ${res.status})` : ""}. It only allows replies within 24 hours of the customer's last message.` };
  }
  await saveMessages([{ channel, thread, sender_name: "", direction: "out", subject: "", body, external_id: `out:${crypto.randomUUID()}`, created_at: new Date().toISOString() }]);
  revalidatePath("/admin/inbox");
  return { ok: true, message: "Sent." };
}

export async function checkMail(): Promise<{ message: string }> {
  await requireStaffAction();
  const result = await fetchMail();
  revalidatePath("/admin/inbox");
  return { message: result.problem ?? `${result.added} new email${result.added === 1 ? "" : "s"}.` };
}

export interface InboxSettingsView {
  imap_user: string;
  meta_verify_token: string;
  whatsapp_phone_id: string;
  whatsapp_template: string;
  instagram_id: string;
  google_client_id: string;
  saved: { imap_password: boolean; meta_app_secret: boolean; meta_page_token: boolean; whatsapp_token: boolean; google_client_secret: boolean };
}

export async function getInboxSettings(): Promise<InboxSettingsView> {
  await requireAdminAction();
  const s = await inboxSettings();
  return { imap_user: s.imap_user, meta_verify_token: s.meta_verify_token, whatsapp_phone_id: s.whatsapp_phone_id, whatsapp_template: s.whatsapp_template, instagram_id: s.instagram_id, google_client_id: s.google_client_id, saved: { google_client_secret: !!s.google_client_secret, imap_password: !!s.imap_password, meta_app_secret: !!s.meta_app_secret, meta_page_token: !!s.meta_page_token, whatsapp_token: !!s.whatsapp_token } };
}

/** Empty secret boxes keep what is already saved. */
export async function saveInboxSettings(input: Partial<InboxSettings>): Promise<{ error?: string }> {
  await requireAdminAction();
  const current = await inboxSettings();
  const next = { ...current };
  for (const key of ["imap_user", "imap_password", "meta_app_secret", "meta_page_token", "whatsapp_token", "whatsapp_phone_id", "whatsapp_template", "instagram_id", "google_client_id", "google_client_secret"] as const) {
    const value = input[key]?.trim();
    if (value) next[key] = value;
  }
  next.meta_verify_token ||= crypto.randomUUID().replaceAll("-", "");
  const { error } = await getSupabaseAdminClient().from("inbox_settings").upsert({ id: "default", ...Object.fromEntries(Object.entries(next).map(([key, value]) => [key, /password|secret|token/.test(key) ? seal(value) : value])) });
  if (error) return { error: error.message };
  await logChange("Changed the inbox connections", Object.keys(input).join(", "));
  revalidatePath("/admin/inbox");
  return {};
}

export async function postToFacebookPage(text: string): Promise<{ ok: boolean; message: string }> {
  await requireAdminAction();
  const { meta_page_token: token } = await inboxSettings();
  if (!token) return { ok: false, message: "Add the Facebook Page token first." };
  if (!text.trim()) return { ok: false, message: "Write the post." };
  const res = await fetch("https://graph.facebook.com/me/feed", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ message: text.trim().slice(0, 5000) }), signal: AbortSignal.timeout(15_000) }).catch(() => null);
  return res?.ok ? { ok: true, message: "Posted on your Facebook Page." } : { ok: false, message: `Facebook did not accept the post${res ? ` (HTTP ${res.status})` : ""}.` };
}
