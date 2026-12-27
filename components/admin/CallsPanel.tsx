"use client";

import { setCallStatus } from "@/lib/actions/calls";
import type { CallRequest } from "@/lib/crm/calls";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card } from "@/components/admin/ui";

const when = (iso: string, timeZone: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone });

export default function CallsPanel({ calls }: { calls: CallRequest[] }) {
  const { message, isPending, run } = useRun();
  if (!calls.length) return null;
  return (
    <section aria-label="Calls" className="flex flex-col gap-2">
      <h2 className="font-admin-display text-base font-semibold text-gray-900">Calls asked for ({calls.length})</h2>
      <p className="text-sm text-gray-500">Agree the time with the customer yourself. Nothing is sent from here.</p>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      {calls.map((c) => (
        <Card key={c.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900">{c.name} {c.status === "agreed" && <Badge tone="success">Agreed</Badge>}</p>
            <p className="text-xs text-gray-700">{when(c.wanted_at, c.timezone)} for them ({c.timezone}) · {when(c.wanted_at, "Asia/Shanghai")} in China</p>
            <p className="break-all text-xs text-gray-500">{[c.email, c.phone, c.topic].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {c.status === "new" && <Button size="sm" disabled={isPending} onClick={() => run(() => setCallStatus(c.id, "agreed"))}>Time agreed</Button>}
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(() => setCallStatus(c.id, "done"))}>Done</Button>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(() => setCallStatus(c.id, "declined"))}>Not needed</Button>
          </div>
        </Card>
      ))}
    </section>
  );
}
