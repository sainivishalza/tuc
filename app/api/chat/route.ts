import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { takeAttempt, visitorIp } from "@/lib/rateLimit";
import { readJson } from "@/lib/readLimited";
import { askAi } from "@/lib/ai/store";
import { CHAT_FALLBACK, chatMessages } from "@/lib/ai/chat";
import { catalogueNote, matchProducts } from "@/lib/ai/catalogue";
import { getPublicProducts } from "@/lib/actions/supplierProducts";

export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60_000;

async function enabled(): Promise<boolean> {
  const { data } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").single();
  return data?.chat_enabled === true;
}

export async function GET() {
  return Response.json({ enabled: await enabled() });
}

export async function POST(request: Request) {
  if (!(await enabled())) return Response.json({ error: "The chat is off." }, { status: 404 });
  const input = await readJson(request);
  const session = typeof input?.session === "string" && /^[\w-]{8,64}$/.test(input.session) ? input.session : null;
  // Only the new question is taken from the visitor's browser.
  const asked = Array.isArray(input?.turns) ? chatMessages([input.turns.at(-1)]) : null;
  if (!asked || !session) return Response.json({ error: "Write a question." }, { status: 422 });

  // One visitor cannot use up the day's free AI allowance for everyone else.
  const ip = await visitorIp();
  for (const [key, maxAttempts, windowMs] of [[`chat:${ip}`, 20, 15 * 60_000], [`chat-day:${ip}`, 60, DAY], ["chat:all", 500, DAY]] as const) {
    if (!(await takeAttempt(key, { maxAttempts, windowMs })).allowed) return Response.json({ error: "Too many messages. Please try again later." }, { status: 429 });
  }

  // What was said before comes from our own record, so nobody can make up answers we never gave.
  const supabase = getSupabaseAdminClient();
  const { data: earlier } = await supabase.from("chat_messages").select("role, body").eq("session_id", session).order("created_at", { ascending: false }).limit(5);
  const question = asked.at(-1)!.content;
  const messages = chatMessages([...(earlier ?? []).reverse(), { role: "user", body: question }])!;

  const products = await getPublicProducts().catch(() => []);
  const matched = matchProducts(question, products);
  messages[0].content += catalogueNote(matched, products);
  const answer = await askAi(messages, { chat: true, timeoutMs: 12_000, budgetMs: 25_000 });
  const reply = answer?.text.slice(0, 1500) ?? CHAT_FALLBACK;
  await supabase.from("chat_messages").insert([
    { session_id: session, role: "user", body: question },
    { session_id: session, role: "assistant", body: reply },
  ]);
  return Response.json({ reply, products: matched.map((p) => ({ id: p.id, title: p.title })) });
}
