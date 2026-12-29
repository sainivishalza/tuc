"use client";

import { useState } from "react";
import { addWorkItem, deleteWorkItem, restartChecks, setWorkItem, type WorkItem } from "@/lib/actions/work";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

export default function QualityPanel({ items }: { items: WorkItem[] }) {
  const [kind, setKind] = useState("bug");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const { message, isPending, run } = useRun();
  const lists = [
    { heading: "Bugs", rows: items.filter((i) => i.kind === "bug"), empty: "No bugs written down." },
    { heading: "Testing checklist", rows: items.filter((i) => i.kind === "check").reverse(), empty: "No checks yet. Add what you test after each change." },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card className="max-w-2xl">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await addWorkItem(kind, title, detail); if (!r.error) { setTitle(""); setDetail(""); } return r.error; }); }}>
          <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            <div><label className={labelClass} htmlFor="item-kind">Type</label><select id="item-kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputClass}><option value="bug">Bug</option><option value="check">Check</option></select></div>
            <div><label className={labelClass} htmlFor="item-title">Title</label><input id="item-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} /></div>
          </div>
          <div><label className={labelClass} htmlFor="item-detail">Details</label><textarea id="item-detail" rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} className={inputClass} /></div>
          <div><Button type="submit" disabled={isPending}>Add</Button></div>
        </form>
      </Card>
      {message && <p role="status" className="text-sm text-red-700">{message}</p>}
      {lists.map((list) => (
        <section key={list.heading} aria-label={list.heading} className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-admin-display text-base font-semibold text-gray-900">{list.heading} ({list.rows.filter((r) => !r.done).length} open)</h2>
            {list.heading === "Testing checklist" && list.rows.length > 0 && <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await restartChecks()).error)}>Start a new round</Button>}
          </div>
          {list.rows.length === 0 && <EmptyState>{list.empty}</EmptyState>}
          {list.rows.map((i) => (
            <Card key={i.id} className="flex items-start gap-3 p-4">
              <input type="checkbox" aria-label={`Done: ${i.title}`} checked={i.done} disabled={isPending} onChange={(e) => { const on = e.target.checked; run(async () => (await setWorkItem(i.id, on)).error); }} className="mt-1" />
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-medium ${i.done ? "text-gray-400 line-through" : "text-gray-900"}`}>{i.title}</p>
                {i.detail && <p className="whitespace-pre-wrap text-xs text-gray-600">{i.detail}</p>}
              </div>
              <Button size="sm" variant="secondary" disabled={isPending} onClick={() => confirm(`Delete "${i.title}"?`) && run(async () => (await deleteWorkItem(i.id)).error)}>Delete</Button>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}
