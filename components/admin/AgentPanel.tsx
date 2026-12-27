"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { approveAgentItem, dismissAgentItem, runAgentNow, saveAgentSettings, type AgentItem } from "@/lib/actions/agent";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function AgentPanel({ enabled, searches, items }: { enabled: boolean; searches: string; items: AgentItem[] }) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [lines, setLines] = useState(searches);
  const [edits, setEdits] = useState<Record<string, { subject: string; body: string }>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = (work: () => Promise<string>) =>
    startTransition(async () => {
      try {
        setMessage(await work());
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Something went wrong.");
      }
      router.refresh();
    });
  const save = (next: boolean) =>
    run(async () => {
      const r = await saveAgentSettings(next, lines);
      if (!r.error) setOn(next);
      return r.error ?? "Saved.";
    });

  return (
    <div className="flex flex-col gap-6">
      {message && <p role="status" className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-800">{message}</p>}
      <Card className="flex max-w-2xl flex-col gap-3">
        <p className="text-sm text-gray-700">{on ? "The agent is on." : "The agent is off."} It writes reply drafts and finds companies. It never sends anything by itself.</p>
        <div>
          <label className={labelClass} htmlFor="agent-searches">Companies to look for, one search per line</label>
          <textarea id="agent-searches" rows={4} value={lines} onChange={(e) => setLines(e.target.value)} placeholder={"LED lamp manufacturer Shenzhen\nfurniture importer Kenya"} className={inputClass} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={on ? "secondary" : "primary"} disabled={isPending} onClick={() => save(!on)}>{on ? "Switch off" : "Switch on"}</Button>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => save(on)}>Save searches</Button>
          <Button size="sm" variant="secondary" disabled={isPending || !on} onClick={() => run(async () => { const r = await runAgentNow(); return r.problem ?? `${r.drafts} reply drafts and ${r.companies} companies added.`; })}>{isPending ? "Working…" : "Run now"}</Button>
        </div>
      </Card>

      <h3 className="font-admin-display text-sm font-semibold text-gray-900">Waiting for you ({items.length})</h3>
      {items.map((item) => {
        const draft = edits[item.id] ?? { subject: item.data.subject ?? "", body: item.data.body ?? "" };
        const change = (patch: Partial<typeof draft>) => setEdits({ ...edits, [item.id]: { ...draft, ...patch } });
        return (
          <Card key={item.id} className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-gray-900">{item.title}</p>
            {item.kind === "reply" ? (
              <>
                <p className="text-xs text-gray-500">Reply to {item.data.to} · {item.data.writtenBy}</p>
                {item.data.requestKind !== "inbox" && <input aria-label="Subject" value={draft.subject} onChange={(e) => change({ subject: e.target.value })} className={inputClass} />}
                <textarea aria-label="Message" rows={8} value={draft.body} onChange={(e) => change({ body: e.target.value })} className={inputClass} />
              </>
            ) : (
              <p className="break-all text-xs text-gray-500">
                {item.data.email} · <a href={item.data.page} target="_blank" rel="noopener noreferrer" className="underline">where it was found</a> · {item.data.query}
              </p>
            )}
            <div className="flex gap-2">
              <Button size="sm" disabled={isPending} onClick={() => { if (item.kind === "company" || confirm(`Send this message to ${item.data.to}?`)) run(async () => (await approveAgentItem(item.id, draft.subject, draft.body)).message); }}>
                {item.kind === "reply" ? "Send" : "Add to prospects"}
              </Button>
              <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => { await dismissAgentItem(item.id); return "Dismissed."; })}>Dismiss</Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
