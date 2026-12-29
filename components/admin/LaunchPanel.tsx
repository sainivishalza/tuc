"use client";

import { useState } from "react";
import { approveLaunch, createLaunch, deleteLaunch, type Launch } from "@/lib/actions/launch";
import { LAUNCH_SECTIONS, niceDay } from "@/lib/teamWork";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

export default function LaunchPanel({ launches }: { launches: Launch[] }) {
  const [brief, setBrief] = useState("");
  const { message, isPending, run } = useRun();

  return (
    <div className="flex flex-col gap-4">
      <Card className="max-w-2xl">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await createLaunch(brief); if (!r.error) setBrief(""); return r.error ?? "Draft ready below."; }); }}>
          <div><label className={labelClass} htmlFor="launch-brief">What are you launching?</label><textarea id="launch-brief" rows={3} value={brief} onChange={(e) => setBrief(e.target.value)} className={inputClass} placeholder="For example: sourcing solar garden lights for Indian retailers, start in March." /></div>
          <div><Button type="submit" disabled={isPending}>{isPending ? "Writing…" : "Prepare the launch package"}</Button></div>
          {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
        </form>
      </Card>
      {launches.length === 0 && <EmptyState>No drafts yet.</EmptyState>}
      {launches.map((l) => (
        <Card key={l.id} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-gray-900">{l.brief}</p>
              <p className="text-xs text-gray-500"><Badge tone={l.status === "approved" ? "neutral" : "warning"}>{l.status === "approved" ? "Approved" : "Draft"}</Badge> {niceDay(l.created_at)} · written by {l.written_by}</p>
            </div>
            <div className="flex gap-2">
              {l.status === "draft" && <Button size="sm" disabled={isPending} onClick={() => run(async () => (await approveLaunch(l.id)).error)}>Approve</Button>}
              <Button size="sm" variant="secondary" disabled={isPending} onClick={() => confirm("Delete this draft?") && run(() => deleteLaunch(l.id))}>Delete</Button>
            </div>
          </div>
          {LAUNCH_SECTIONS.filter(([k]) => l.sections[k]).map(([k, heading]) => (
            <details key={k} className="rounded-xl border border-gray-200 px-4 py-2">
              <summary className="cursor-pointer text-sm font-semibold text-gray-800">{heading}</summary>
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{l.sections[k]}</p>
            </details>
          ))}
        </Card>
      ))}
      <p className="text-xs text-gray-500">An AI writes these drafts. Check every line before using it. Approving only marks the draft: nothing is sent or posted.</p>
    </div>
  );
}
