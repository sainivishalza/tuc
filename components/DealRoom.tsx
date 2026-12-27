"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { postRoomMessage } from "@/lib/actions/dealRoom";
import type { DealMessage } from "@/lib/dealRoom";
import { SHARED_FILES } from "@/lib/fileTypes";

/** One conversation with its files, seen by the customer and by our team. */
export default function DealRoom({ quoteId, side, messages }: { quoteId: string; side: "team" | "client"; messages: DealMessage[] }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <section aria-label="Messages and files" className="no-print flex max-w-3xl flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-5 text-gray-900">
      <h2 className="text-base font-semibold">Messages and files</h2>
      <p className="text-sm text-gray-500">{side === "team" ? "The customer sees everything written here in their portal." : "Write to our team about this request. They see your message in their work list."}</p>
      <div className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto" aria-live="polite">
        {messages.length === 0 && <p className="text-sm text-gray-500">No messages yet.</p>}
        {messages.map((m) => (
          <div key={m.id} dir="auto" className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.sender === side ? "self-end bg-brand-navy text-white" : "self-start bg-gray-100"}`}>
            <p className="text-xs opacity-80">{m.author} · {new Date(m.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC</p>
            {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
            {m.file_name && <a href={`/api/deal-file/${m.id}`} className="break-all font-semibold underline">{m.file_name}</a>}
          </div>
        ))}
      </div>
      <form method="post"
        ref={form}
        className="flex flex-col gap-2 border-t border-gray-100 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(async () => {
            const result = await postRoomMessage(quoteId, data).catch(() => ({ error: "Something went wrong. Please try again." }));
            setError(result.error ?? "");
            if (!result.error) form.current?.reset();
            router.refresh();
          });
        }}
      >
        <textarea name="body" rows={3} maxLength={4000} aria-label="Your message" placeholder="Your message" className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" />
        <label className="text-xs text-gray-600">Add a file (PDF, picture, Excel or Word, up to 4 MB)<input type="file" name="file" accept={SHARED_FILES} className="mt-1 block w-full text-sm" /></label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div><button type="submit" disabled={isPending} className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-brand-navy disabled:opacity-50">{isPending ? "Sending…" : "Send"}</button></div>
      </form>
    </section>
  );
}
