"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { DEAL_BUCKET, roomUser, type DealMessage, type RoomUser } from "@/lib/dealRoom";
import { sharedFileType } from "@/lib/fileTypes";
import { cleanImage } from "@/lib/images";

export async function getRoom(quoteId: string): Promise<{ user: RoomUser; messages: DealMessage[] } | null> {
  const user = await roomUser(quoteId);
  if (!user) return null;
  const { data } = await getSupabaseAdminClient().from("deal_messages").select("id, sender, author, body, file_name, created_at").eq("quote_request_id", quoteId).order("created_at").limit(500);
  return { user, messages: (data ?? []) as DealMessage[] };
}

export async function postRoomMessage(quoteId: string, formData: FormData): Promise<{ error?: string }> {
  const user = await roomUser(quoteId);
  if (!user) return { error: "Please sign in again." };
  if (user.side === "client") {
    if (!(await checkRateLimit(`room:${quoteId}`)).allowed) return { error: "Too many messages. Please wait a few minutes." };
    await recordFailedAttempt(`room:${quoteId}`, { maxAttempts: 30, windowMs: 15 * 60_000 });
  }
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const file = formData.get("file");
  const supabase = getSupabaseAdminClient();
  let stored: { file_path: string; file_name: string } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > 4 * 1024 * 1024) return { error: "The file must be smaller than 4 MB." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sharedFileType(file.name, bytes);
    if (!type) return { error: "Send a PDF, picture, Excel or Word file." };
    const content = type.mime.startsWith("image/") ? await cleanImage(bytes) : bytes;
    if (!content) return { error: "This picture could not be read. Try another one." };
    const file_path = `${quoteId}/${crypto.randomUUID()}.${type.ext}`;
    const { error } = await supabase.storage.from(DEAL_BUCKET).upload(file_path, content, { contentType: type.mime });
    if (error) return { error: "The file could not be saved. Please try again." };
    stored = { file_path, file_name: file.name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(-120) };
  }
  if (!body && !stored) return { error: "Write a message or add a file." };
  const { error } = await supabase.from("deal_messages").insert({ quote_request_id: quoteId, sender: user.side, author: user.name, body, ...stored });
  if (error) return { error: "The message could not be saved. Please try again." };
  if (user.side === "client") {
    // One open task is enough, however many messages arrive.
    const link = `/admin/deals/${quoteId}`;
    const { data: open } = await supabase.from("tasks").select("id").eq("link", link).eq("source", "room").eq("status", "open").limit(1);
    if (!open?.length) await supabase.from("tasks").insert({ title: `${user.name} wrote in the deal room`, link, source: "room", due_on: new Date().toISOString().slice(0, 10) });
  }
  revalidatePath(`/admin/deals/${quoteId}`);
  revalidatePath(`/portal/deal/${quoteId}`);
  return {};
}
