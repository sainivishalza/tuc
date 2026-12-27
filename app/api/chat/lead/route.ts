import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { takeAttempt, visitorIp } from "@/lib/rateLimit";
import { notifyNewQuoteRequest } from "@/lib/notify";
import { readJson } from "@/lib/readLimited";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { readLead, leadMessage } from "@/lib/ai/lead";

export const dynamic = "force-dynamic";

/** The visitor asks for a person: their details and what they wrote become a request and a task for the team. */
export async function POST(request: Request) {
  const supabase = getSupabaseAdminClient();
  const { data: settings } = await supabase.from("platform_settings").select("*").eq("id", "default").single();
  if (settings?.chat_enabled !== true) return Response.json({ error: "The chat is off." }, { status: 404 });
  const input = await readJson(request);
  const lead = readLead(input);
  if (!lead) return Response.json({ error: "Write your name and a valid email address." }, { status: 422 });

  const ip = await visitorIp();
  if (!(await verifyTurnstileToken(String(input?.turnstileToken ?? ""), ip))) return Response.json({ error: "Something went wrong. Please try again." }, { status: 403 });
  for (const [key, maxAttempts, windowMs] of [[`chat-lead:${ip}`, 3, 60 * 60_000], [`chat-lead-mail:${lead.email}`, 3, 24 * 60 * 60_000], ["chat-lead:all", 100, 24 * 60 * 60_000]] as const) {
    if (!(await takeAttempt(key, { maxAttempts, windowMs })).allowed) return Response.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const { data: lines } = await supabase.from("chat_messages").select("role, body").eq("session_id", lead.session).order("created_at").limit(40);
  const message = leadMessage((lines ?? []) as { role: string; body: string }[]);
  const row = { name: lead.name, email: lead.email, whatsapp: lead.whatsapp || null, product: null, quantity: null, timeline: null, message };
  const { error } = await supabase.from("quote_requests").insert(row);
  if (error) return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  await supabase.from("tasks").insert({ title: `Answer ${lead.name} from the website chat`, person: lead.email, link: "/admin/deals", source: "chat", due_on: new Date().toISOString().slice(0, 10) });
  await notifyNewQuoteRequest(row);
  return Response.json({ ok: true });
}
