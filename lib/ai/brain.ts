/** Asks the saved AI services in order and moves on when one fails or is over its limit. No database or framework code here, so it is easy to test. */
export interface AiProviderRow {
  id: string;
  name: string;
  base_url: string;
  model: string;
  api_key: string;
  is_active: boolean;
  chat_only: boolean;
  can_see: boolean;
  sort: number;
  paused_until: string | null;
  last_ok_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
}

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** A question with a picture. Only services marked as able to see get it. */
export interface AiPictureMessage {
  role: "user";
  content: ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
}

export type AiResult = { ok: true; text: string; provider: string } | { ok: false; reason: string; pauseUntil: Date | null };

export type AiRecord = (id: string, patch: Partial<AiProviderRow>) => Promise<void>;

const DAY = 86_400_000;

/** When a service that said "over limit" may be asked again: what it says, else ten minutes, never more than a day. */
export function pauseUntil(retryAfter: string | null, reset: string | null, now = new Date()): Date {
  let at = now.getTime() + 600_000;
  if (retryAfter && /^\d+$/.test(retryAfter)) at = now.getTime() + Number(retryAfter) * 1000;
  else if (reset && Number(reset) > 1e12) at = Number(reset);
  return new Date(Math.max(Math.min(at, now.getTime() + DAY), now.getTime() + 60_000));
}

export function chatUrl(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
}

export async function askOne(p: AiProviderRow, messages: (AiMessage | AiPictureMessage)[], fetcher: typeof fetch = fetch, timeoutMs = 30_000): Promise<AiResult> {
  const fail = (reason: string, pause: Date | null = null): AiResult => ({ ok: false, reason, pauseUntil: pause });
  let res: Response;
  try {
    res = await fetcher(chatUrl(p.base_url), {
      method: "POST",
      headers: { Authorization: `Bearer ${p.api_key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ model: p.model, messages, temperature: 0.3, max_tokens: 1500 }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return fail("could not be reached");
  }
  if (res.status === 429) return fail("over its limit (HTTP 429)", pauseUntil(res.headers.get("retry-after"), res.headers.get("x-ratelimit-reset")));
  if (res.status === 402) return fail("is out of credit (HTTP 402)", new Date(Date.now() + 6 * 3_600_000));
  if (!res.ok) return fail(`answered HTTP ${res.status}`);
  const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
  const text = data?.choices?.[0]?.message?.content?.trim();
  return text ? { ok: true, text, provider: `${p.name}: ${p.model}` } : fail("gave no usable answer");
}

/** Saves how a call went. A success removes the old problem. */
export async function recordResult(id: string, result: AiResult, record: AiRecord): Promise<void> {
  const now = new Date().toISOString();
  await record(
    id,
    result.ok
      ? { last_ok_at: now, paused_until: null, last_error: null, last_error_at: null }
      : { last_error: result.reason, last_error_at: now, ...(result.pauseUntil ? { paused_until: result.pauseUntil.toISOString() } : {}) },
  );
}

/** The chat box tries its own services first; written drafts never use those. */
export function queueFor(providers: AiProviderRow[], chat: boolean, now = new Date(), picture = false): AiProviderRow[] {
  return providers
    .filter((p) => p.is_active && p.api_key && !(p.paused_until && new Date(p.paused_until) > now) && (chat || !p.chat_only) && (!picture || p.can_see))
    .sort((a, b) => (chat ? Number(b.chat_only) - Number(a.chat_only) : 0) || a.sort - b.sort);
}

export async function askInOrder(providers: AiProviderRow[], messages: (AiMessage | AiPictureMessage)[], options: { chat?: boolean; record: AiRecord; fetcher?: typeof fetch; timeoutMs?: number; budgetMs?: number }): Promise<{ text: string; provider: string } | null> {
  const stopAt = Date.now() + (options.budgetMs ?? 60_000);
  for (const p of queueFor(providers, options.chat ?? false, new Date(), messages.some((m) => typeof m.content !== "string"))) {
    if (Date.now() >= stopAt) break;
    const result = await askOne(p, messages, options.fetcher, Math.min(options.timeoutMs ?? 30_000, stopAt - Date.now()));
    await recordResult(p.id, result, options.record);
    if (result.ok) return { text: result.text, provider: result.provider };
    console.warn(`[ai] ${p.name} ${p.model}: ${result.reason}`);
  }
  return null;
}
