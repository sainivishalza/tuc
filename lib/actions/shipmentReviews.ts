"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { requireAdminAction } from "@/lib/adminAuth";
import { logChange } from "@/lib/adminLog";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";
import { validReviewLink } from "@/lib/reviewLinks";

/** Sends the text the owner has read and approved to this one customer, or passes the customer over. Nothing is ever sent by itself. */
export async function askShipmentReview(shipmentId: string, text: string | null): Promise<{ message: string }> {
  await requireAdminAction();
  const db = getSupabaseAdminClient();
  const { data: shipment } = await db.from("shipments").select("tracking_number, customer_email, status, review_asked_at").eq("id", shipmentId).maybeSingle();
  if (!shipment?.customer_email || shipment.status !== "delivered") return { message: "This shipment is not delivered or has no email." };
  if (shipment.review_asked_at) return { message: "This customer was asked already." };
  const body = text?.trim().slice(0, 3000);
  if (text !== null && !body) return { message: "Write the email first." };
  // Marked first: a second press must not send a second email.
  const { data: marked, error } = await db.from("shipments").update({ review_asked_at: new Date().toISOString() }).eq("id", shipmentId).is("review_asked_at", null).select("id");
  if (error || !marked?.length) return { message: error?.message ?? "This customer was asked already." };
  if (body) {
    const sent = await sendEmail({ to: shipment.customer_email, subject: "How was your order?", html: replyHtml(body), text: body });
    if (!sent.ok) {
      await db.from("shipments").update({ review_asked_at: null }).eq("id", shipmentId);
      return { message: `Not sent: ${sent.message}` };
    }
  }
  await logChange(body ? "Asked for a review" : "Passed over a review request", `${shipment.tracking_number} ${shipment.customer_email}`);
  revalidatePath("/admin/shipments");
  return { message: body ? "Sent." : "Passed over." };
}

export async function getReviewLinks(): Promise<{ google: string; trustpilot: string }> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("platform_settings").select("google_review_url, trustpilot_review_url").eq("id", "default").maybeSingle();
  return { google: data?.google_review_url ?? "", trustpilot: data?.trustpilot_review_url ?? "" };
}

/** Saving sends nothing: the links only appear in the text of a review request the owner reads and sends. */
export async function saveReviewLinks(google: string, trustpilot: string): Promise<{ message: string }> {
  await requireAdminAction();
  const links = { google_review_url: google.trim(), trustpilot_review_url: trustpilot.trim() };
  if (!Object.values(links).every(validReviewLink)) return { message: "Each link must start with https://." };
  const { error } = await getSupabaseAdminClient().from("platform_settings").update(links).eq("id", "default");
  if (error) return { message: error.message };
  await logChange("Saved review links", "Shipments");
  revalidatePath("/admin/shipments");
  return { message: "Saved." };
}
