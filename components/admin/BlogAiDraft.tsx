"use client";

import { useState, useTransition } from "react";
import { draftBlogPost } from "@/lib/actions/blogDraft";
import type { BlogDraft } from "@/lib/ai/blogDraft";
import { Button, inputClass, labelClass } from "@/components/admin/ui";

export default function BlogAiDraft({ language, onDraft }: { language: string; onDraft: (draft: BlogDraft) => void }) {
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-gray-50 p-3">
      <label className={labelClass} htmlFor="ai-topic">Start with an AI draft</label>
      <div className="flex gap-2">
        <input id="ai-topic" value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Topic" className={inputClass} />
        <Button type="button" size="sm" variant="secondary" disabled={isPending} onClick={() => startTransition(async () => { const r = await draftBlogPost(topic, language); if (r.draft) onDraft(r.draft); setMessage(r.error ?? "Draft filled in below. Read and correct it before publishing."); })}>{isPending ? "Writing…" : "Write"}</Button>
      </div>
      {message && <p role="status" className="text-xs text-gray-600">{message}</p>}
    </div>
  );
}
