import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { askAi } from "@/lib/ai/store";
import { CHAT_FALLBACK, chatMessages } from "@/lib/ai/chat";
import { catalogueNote, matchProducts } from "@/lib/ai/catalogue";
import { getPublicProducts } from "@/lib/actions/supplierProducts";

export const dynamic = "force-dynamic";

async function enabled(): Promise<boolean> {
  const { data } = await getSupabaseAdminClient().from("platform_settings").select("*").eq("id", "default").single();
  return data?.chat_enabled === true;
}

export async function GET() {
  return Response.json({ enabled: await enabled() });
}

export async function POST(request: Request) {
  if (!(await enabled())) return Response.json({ error: "The chat is off." }, { status: 404 });
  const input = (await request.json().catch(() => null)) as { session?: unknown; turns?: unknown } | null;
  const messages = chatMessages(input?.turns);
  const session = typeof input?.session === "string" && /^[\w-]{8,64}$/.test(input.session) ? input.session : null;
  if (!messages || !session) return Response.json({ error: "Write a question." }, { status: 422 });

  // One limit per visitor and one for the whole day, so nobody can use up the free AI allowance.
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const limits = [
    { key: `chat:${ip}`, maxAttempts: 20, windowMs: 15 * 60 * 1000 },
    { key: "chat:all", maxAttempts: 500, windowMs: 24 * 60 * 60 * 1000 },
  ];
  for (const limit of limits) {
    if (!(await checkRateLimit(limit.key)).allowed) return Response.json({ error: "Too many messages. Please try again later." }, { status: 429 });
  }
  for (const { key, ...options } of limits) await recordFailedAttempt(key, options);

  const products = await getPublicProducts().catch(() => []);
  const matched = matchProducts(messages.at(-1)!.content, products);
  messages[0].content += catalogueNote(matched, products);
  const answer = await askAi(messages, { chat: true, timeoutMs: 12_000, budgetMs: 25_000 });
  const reply = answer?.text.slice(0, 1500) ?? CHAT_FALLBACK;
  await getSupabaseAdminClient().from("chat_messages").insert([
    { session_id: session, role: "user", body: messages.at(-1)!.content },
    { session_id: session, role: "assistant", body: reply },
  ]);
  return Response.json({ reply, products: matched.map((p) => ({ id: p.id, title: p.title })) });
}
