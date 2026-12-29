"use client";

import { addTask } from "@/lib/actions/tasks";
import { useRun } from "@/components/admin/useRun";
import { Button } from "@/components/admin/ui";

/** Puts a waiting customer on the owner's task list. Nothing is sent to the customer. */
export default function EscalateButton({ title, person, note, today }: { title: string; person: string; note: string; today: string }) {
  const { message, isPending, run } = useRun();
  if (message) return <span role="status" className="text-xs text-gray-600">{message}</span>;
  return (
    <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await addTask({ title, assignee: "Owner", due_on: today, person, note, link: "/admin/inbox" })).error ?? "On your task list.")}>
      Escalate to me
    </Button>
  );
}
