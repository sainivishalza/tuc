"use server";

import { requireAdminAction } from "@/lib/adminAuth";
import { askAi } from "@/lib/ai/store";
import { blogMessages, parseBlogDraft, type BlogDraft } from "@/lib/ai/blogDraft";

export async function draftBlogPost(topic: string, language: string): Promise<{ draft?: BlogDraft; error?: string }> {
  await requireAdminAction();
  if (topic.trim().length < 5) return { error: "Say what the article is about." };
  const answer = await askAi(blogMessages(topic, language), { timeoutMs: 45_000, budgetMs: 90_000 });
  const draft = answer && parseBlogDraft(answer.text);
  return draft ? { draft } : { error: "No AI service gave a usable draft. Try again, or check AI providers." };
}
