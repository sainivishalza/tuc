import type { BlogBodyBlock } from "@/lib/supabase/types";

export interface BlogDraft {
  title: string;
  slug: string;
  excerpt: string;
  summary: string;
  body: BlogBodyBlock[];
}

export function blogMessages(topic: string, language: string) {
  return [
    { role: "system" as const, content: `You draft an article for The Unique Choice, a sourcing and shipping company. Write in the language with code "${language}". Do not invent statistics, prices, laws, quotes or customer stories. Answer with one JSON object only: {"title": string, "slug": lowercase-latin-words-with-hyphens, "excerpt": string, "summary": string, "sections": [{"heading": string, "paragraphs": [string], "list": [string]}]}. 3 to 5 sections, about 500 words.` },
    { role: "user" as const, content: `Topic: ${topic.slice(0, 200)}` },
  ];
}

/** Turns the answer into the blocks the blog editor uses. Null when the answer cannot be used. */
export function parseBlogDraft(text: string): BlogDraft | null {
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  try {
    const data = JSON.parse(json) as { title?: unknown; slug?: unknown; excerpt?: unknown; summary?: unknown; sections?: { heading?: unknown; paragraphs?: unknown; list?: unknown }[] };
    const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const strings = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
    const body: BlogBodyBlock[] = [];
    for (const section of Array.isArray(data.sections) ? data.sections : []) {
      if (str(section.heading)) body.push({ type: "heading", text: str(section.heading) });
      for (const paragraph of strings(section.paragraphs)) body.push({ type: "paragraph", text: paragraph });
      const items = strings(section.list);
      if (items.length) body.push({ type: "list", items });
    }
    const title = str(data.title);
    if (!title || !body.length) return null;
    const slug = str(data.slug).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
    return { title, slug, excerpt: str(data.excerpt), summary: str(data.summary), body };
  } catch {
    return null;
  }
}
