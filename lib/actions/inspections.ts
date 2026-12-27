"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { DEAL_BUCKET, roomUser } from "@/lib/dealRoom";
import { sharedFileType } from "@/lib/fileTypes";
import { cleanImage } from "@/lib/images";
import { logChange } from "@/lib/adminLog";
import { readPoints, type Inspection } from "@/lib/crm/inspections";

const refresh = (quoteId: string) => {
  revalidatePath(`/admin/deals/${quoteId}`);
  revalidatePath(`/portal/deal/${quoteId}`);
};

/** The team sees every report. The customer sees only a shared one, without the storage paths. */
export async function getInspections(quoteId: string): Promise<Inspection[]> {
  const user = await roomUser(quoteId);
  if (!user) return [];
  const { data } = await getSupabaseAdminClient().from("inspections").select("*").eq("quote_request_id", quoteId).order("inspected_on", { ascending: false });
  const rows = (data ?? []) as Inspection[];
  return user.side === "team" ? rows : rows.filter((r) => r.shared).map((r) => ({ ...r, photos: r.photos.map(() => "") }));
}

export async function saveInspection(quoteId: string, id: string | null, formData: FormData): Promise<{ error?: string }> {
  await requireAdminAction();
  const text = (key: string, max: number) => String(formData.get(key) ?? "").trim().slice(0, max);
  const result = text("result", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text("inspected_on", 10))) return { error: "Give the day of the inspection." };
  if (!["pending", "passed", "failed"].includes(result)) return { error: "Choose a result." };
  const supabase = getSupabaseAdminClient();
  const { data: old } = id ? await supabase.from("inspections").select("photos").eq("id", id).eq("quote_request_id", quoteId).maybeSingle() : { data: null };
  if (id && !old) return { error: "This report was not found." };
  const photos: string[] = [...(old?.photos ?? [])];
  for (const file of formData.getAll("photos")) {
    if (!(file instanceof File) || !file.size) continue;
    if (photos.length >= 12) return { error: "A report can hold 12 photos." };
    if (file.size > 4 * 1024 * 1024) return { error: `${file.name} is larger than 4 MB.` };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sharedFileType(file.name, bytes);
    if (!type?.mime.startsWith("image/")) return { error: `${file.name} is not a picture we can use.` };
    const content = await cleanImage(bytes);
    if (!content) return { error: `${file.name} could not be read. Try another picture.` };
    const path = `${quoteId}/inspection-${crypto.randomUUID()}.${type.ext}`;
    const { error } = await supabase.storage.from(DEAL_BUCKET).upload(path, content, { contentType: type.mime });
    if (error) return { error: "A photo could not be saved. Please try again." };
    photos.push(path);
  }
  const row = { quote_request_id: quoteId, inspected_on: text("inspected_on", 10), inspector: text("inspector", 150), place: text("place", 200), result, summary: text("summary", 3000), points: readPoints(text("points", 20_000)), photos, shared: formData.get("shared") === "on" };
  const { error } = id ? await supabase.from("inspections").update(row).eq("id", id) : await supabase.from("inspections").insert(row);
  if (error) return { error: error.message };
  await logChange(id ? "Changed an inspection report" : "Added an inspection report", `${quoteId}, ${result}${row.shared ? ", shared" : ""}`);
  refresh(quoteId);
  return {};
}

export async function deleteInspection(quoteId: string, id: string): Promise<void> {
  await requireAdminAction();
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("inspections").delete().eq("id", id).eq("quote_request_id", quoteId).select("photos").maybeSingle();
  if (data?.photos?.length) await supabase.storage.from(DEAL_BUCKET).remove(data.photos);
  await logChange("Deleted an inspection report", quoteId);
  refresh(quoteId);
}
