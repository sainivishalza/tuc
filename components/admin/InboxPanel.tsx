"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkMail, draftInboxReply, markRead, sendInboxReply, type Thread } from "@/lib/actions/inbox";
import TemplatePicker from "@/components/admin/TemplatePicker";
import { Badge, Button, Card, EmptyState, inputClass } from "@/components/admin/ui";

const CHANNEL = { email: "Email", facebook: "Facebook", instagram: "Instagram", whatsapp: "WhatsApp" } as const;

export default function InboxPanel({ threads }: { threads: Thread[] }) {
  const router = useRouter();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const open = threads.find((t) => t.key === openKey);
  const run = (work: () => Promise<string | null>) =>
    startTransition(async () => {
      try {
        setMessage(await work());
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Something went wrong.");
      }
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3">
      <div><Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await checkMail()).message)}>Check mail</Button></div>
      {message && <p role="status" className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-800">{message}</p>}
      {threads.length === 0 && <EmptyState>No messages yet.</EmptyState>}
      <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
        <ul className={`flex min-w-0 flex-col gap-2 ${open ? "hidden lg:flex" : ""}`}>
          {threads.map((t) => (
            <li key={t.key}>
              <button type="button" aria-current={t.key === openKey} onClick={() => { setOpenKey(t.key); setReply(""); setMessage(null); if (t.unread) run(async () => { await markRead(t.channel, t.thread); return null; }); }} className={`w-full rounded-2xl border bg-white p-3 text-left ${t.key === openKey ? "border-gray-900" : "border-gray-200"}`}>
                <span className="flex items-center justify-between gap-2"><span className={`truncate text-sm ${t.unread ? "font-bold" : "font-medium"} text-gray-900`}>{t.name}</span><Badge tone={t.unread ? "warning" : "neutral"}>{CHANNEL[t.channel]}{t.unread ? ` · ${t.unread}` : ""}</Badge></span>
                <span className="block truncate text-xs text-gray-500">{t.messages.at(-1)?.body}</span>
              </button>
            </li>
          ))}
        </ul>
        {open && (
          <Card className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 break-all text-sm font-semibold text-gray-900">{open.name} <span className="font-normal text-gray-500">{open.thread !== open.name ? open.thread : ""}</span></p>
              <Button size="sm" variant="secondary" onClick={() => setOpenKey(null)}>Close</Button>
            </div>
            <div className="flex max-h-[26rem] flex-col gap-2 overflow-y-auto">
              {open.messages.map((m) => (
                <div key={m.id} dir="auto" className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${m.direction === "out" ? "self-end bg-gray-900 text-white" : "self-start bg-gray-100 text-gray-800"}`}>
                  {m.subject && <p className="font-semibold">{m.subject}</p>}
                  {m.body}
                </div>
              ))}
            </div>
            <TemplatePicker name={open.name} onPick={setReply} />
            <textarea aria-label="Your reply" rows={5} value={reply} onChange={(e) => setReply(e.target.value)} className={inputClass} placeholder="Your reply" />
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => { const r = await draftInboxReply(open.channel, open.thread); if (r.body) setReply(r.body); return r.error ?? null; })}>Draft with AI</Button>
              <Button size="sm" disabled={isPending || !reply.trim()} onClick={() => { if (confirm(`Send this to ${open.name}?`)) run(async () => { const r = await sendInboxReply(open.channel, open.thread, reply); if (r.ok) setReply(""); return r.message; }); }}>Send</Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
