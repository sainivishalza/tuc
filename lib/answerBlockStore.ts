/** Answer blocks in the database: the ones switched on for a page, and the weekly suggestions from Search Console. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { locales } from "@/lib/i18n";
import { normalizePath, sameQuestion, suggestFromRows, type Answer, type SearchRow } from "@/lib/answerBlocks";

const table = () => getSupabaseAdminClient().from("answer_blocks");

/** The questions switched on for this page in this language. None, or no table yet: the page's own answers only. */
export async function liveAnswers(path: string, locale: string): Promise<Answer[]> {
  try {
    const { data } = await table().select("question, answer").eq("path", normalizePath(path, locales)).eq("locale", locale).eq("is_live", true).order("sort").order("created_at").limit(20);
    return (data ?? []).map((r) => ({ question: String(r.question ?? ""), answer: String(r.answer ?? "") }));
  } catch {
    return [];
  }
}

/** Adds new suggestions, switched off, and refreshes the numbers of the ones already there. Never changes a question or an answer. */
export async function saveSuggestions(rows: SearchRow[]): Promise<number> {
  const suggestions = suggestFromRows(rows, { host: "theuniquechoice.com", brand: "The Unique Choice", locales });
  if (!suggestions.length) return 0;
  const { data } = await table().select("id, path, question").eq("locale", "en").limit(2000);
  const existing = (data ?? []) as { id: string; path: string; question: string }[];
  let made = 0;
  for (const s of suggestions) {
    const numbers = { impressions: s.impressions, clicks: s.clicks, position: s.position, updated_at: new Date().toISOString() };
    const same = existing.find((e) => e.path === s.path && sameQuestion(e.question) === sameQuestion(s.query));
    if (same) {
      await table().update(numbers).eq("id", same.id);
      continue;
    }
    const { error } = await table().insert({ ...numbers, path: s.path, locale: "en", question: s.question, answer: "", is_live: false, source: "search", search_query: s.query });
    if (!error) made++;
  }
  return made;
}
