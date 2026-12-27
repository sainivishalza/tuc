/** Keeps a server error for Admin, System and writes to the owner at most once an hour. Never throws. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendEmail } from "@/lib/email";

export function cleanError(message: string): string {
  // Addresses, keys and query strings do not belong in a log or an email.
  return message.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]").replace(/\b(sk|re|key|eyJ)[\w-]{12,}(\.[\w-]+)*/g, "[key]").replace(/\?\S+/g, "?…").slice(0, 500);
}

export async function recordError(path: string, message: string): Promise<void> {
  try {
    const supabase = getSupabaseAdminClient();
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const { data: recent } = await supabase.from("site_errors").select("id").eq("alerted", true).gte("created_at", hourAgo).limit(1);
    const to = process.env.LEAD_NOTIFICATION_EMAIL;
    const alert = !recent?.length && !!to;
    const clean = { path: path.split("?")[0].slice(0, 200), message: cleanError(message) };
    const { error } = await supabase.from("site_errors").insert({ ...clean, alerted: alert });
    if (!error && alert) {
      const text = `The website had an error on ${clean.path}: ${clean.message}\n\nSee Admin, System.`;
      await sendEmail({ to: to!, subject: "Website error", html: `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`, text });
    }
  } catch {
    // Recording a problem must never cause one.
  }
}
