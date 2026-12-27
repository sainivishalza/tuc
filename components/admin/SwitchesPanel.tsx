"use client";

import { setFlag } from "@/lib/actions/flags";
import { FLAGS, type Flag } from "@/lib/flags";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card } from "@/components/admin/ui";

export default function SwitchesPanel({ flags }: { flags: Record<Flag, boolean> }) {
  const { message, isPending, run } = useRun();
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      {message && <p role="status" className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-800">{message}</p>}
      {(Object.keys(FLAGS) as Flag[]).map((key) => (
        <Card key={key} className="flex flex-wrap items-start justify-between gap-3 p-4">
          <div className="min-w-0 max-w-xl">
            <p className="text-sm font-semibold text-gray-900">{FLAGS[key].title} <Badge tone={flags[key] ? "success" : "neutral"}>{flags[key] ? "On" : "Off"}</Badge></p>
            <p className="mt-1 text-sm text-gray-600">{FLAGS[key].text}</p>
          </div>
          <Button size="sm" variant={flags[key] ? "secondary" : "primary"} disabled={isPending} onClick={() => { if (flags[key] || confirm(`Switch on ${FLAGS[key].title}?`)) run(async () => (await setFlag(key, !flags[key])).error ?? "Saved."); }}>{flags[key] ? "Switch off" : "Switch on"}</Button>
        </Card>
      ))}
    </div>
  );
}
