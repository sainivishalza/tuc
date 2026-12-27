"use server";

import { revalidatePath } from "next/cache";
import { requirePortalEmail } from "@/lib/portalAuth";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { takeAttempt } from "@/lib/rateLimit";
import { logChange } from "@/lib/adminLog";
import { DEAL_BUCKET } from "@/lib/dealRoom";
import { validEmail } from "@/lib/ai/lead";


export async function setWhatsAppUpdates(on: boolean, number: string): Promise<{ message: string }> {
  const email = await requirePortalEmail();
  const digits = number.replace(/\D/g, "").replace(/^00/, "");
  if (on && !/^[1-9]\d{7,14}$/.test(digits)) return { message: "Write the number with its country code, for example +44 7700 900123." };
  const { error } = await getSupabaseAdminClient().from("clients").update({ whatsapp_updates: on, whatsapp_number: on ? digits : "" }).eq("email", email.toLowerCase());
  revalidatePath("/portal");
  return { message: error ? "Something went wrong. Please try again." : on ? "Saved. Shipment updates will also come on WhatsApp." : "Stopped. Your number was removed." };
}

/** Makes a task for the owner. Orders may have to be kept, so a person decides what is erased. */
export async function askToErase(): Promise<{ message: string }> {
  const email = await requirePortalEmail();
  const key = `erase:${email}`;
  if (!(await takeAttempt(key, { maxAttempts: 1, windowMs: 7 * 86_400_000 })).allowed) return { message: "We already have your request." };
  const { error } = await getSupabaseAdminClient().from("tasks").insert({ title: "Asked to have their data deleted", person: email, link: "/admin/clients", source: "erase", due_on: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10) });
  return { message: error ? "Something went wrong. Please write to us." : "We have your request and will answer you by email." };
}

/** Removes a person's details. Requests stay as nameless records and shipments are not touched, because order records may be required by law. */
export async function erasePerson(input: string): Promise<{ message: string }> {
  await requireAdminAction();
  const email = input.trim().toLowerCase();
  if (!validEmail(email)) return { message: "Write a full email address." };
  const supabase = getSupabaseAdminClient();
  const { data: quotes } = await supabase.from("quote_requests").select("id").eq("email", email);
  const ids = (quotes ?? []).map((q) => q.id);
  const { data: files } = ids.length ? await supabase.from("deal_messages").select("file_path").in("quote_request_id", ids).eq("sender", "client").not("file_path", "is", null) : { data: [] };
  const paths = (files ?? []).map((f) => String(f.file_path));
  if (paths.length) await supabase.storage.from(DEAL_BUCKET).remove(paths);
  const nameless = "Deleted on request";
  // Sessions on the chat are named by the address the person left, so their chats go too.
  const work = [
    supabase.from("quote_requests").update({ name: nameless, email: "deleted@invalid", whatsapp: null, message: null }).eq("email", email),
    supabase.from("sourcing_requests").update({ customer_name: nameless, customer_email: "deleted@invalid", customer_whatsapp: null }).eq("customer_email", email),
    supabase.from("supplier_reviews").update({ reviewer_name: nameless, reviewer_email: "deleted@invalid" }).eq("reviewer_email", email),
    supabase.from("tasks").update({ person: "", note: "" }).eq("person", email).neq("source", "erase"),
    supabase.from("inbox_messages").delete().eq("thread", email),
    supabase.from("call_requests").delete().eq("email", email),
    supabase.from("quote_drafts").delete().eq("email", email),
    supabase.from("product_alerts").delete().eq("email", email),
    supabase.from("product_questions").update({ name: "Visitor", email: "" }).eq("email", email),
    supabase.from("newsletter_subscribers").delete().eq("email", email),
    supabase.from("referrals").delete().eq("email", email),
    supabase.from("referral_codes").delete().eq("email", email),
    supabase.from("client_notes").delete().eq("email", email),
    supabase.from("company_inquiries").delete().eq("email", email),
    supabase.from("email_prospects").delete().eq("email", email),
    supabase.from("email_campaign_recipients").delete().eq("email", email),
    supabase.from("email_events").delete().eq("recipient_email", email),
    supabase.from("clients").delete().eq("email", email),
    ...(ids.length ? [supabase.from("deal_messages").delete().in("quote_request_id", ids).eq("sender", "client")] : []),
  ];
  const problems = (await Promise.all(work)).flatMap((r) => (r.error ? [r.error.message] : []));
  await logChange("Erased a person's details", problems.length ? "with problems" : "done");
  revalidatePath("/admin/clients");
  return { message: problems.length ? `Not everything was removed: ${problems.join("; ")}` : `Done. ${ids.length} request(s) are now nameless. Shipments were not changed.` };
}
