"use client";

import { useState } from "react";
import Link from "next/link";
import { addTask, deleteTask, setTaskDone, type TaskPage } from "@/lib/actions/tasks";
import { dueState } from "@/lib/crm/tasks";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

const DUE = { late: ["danger", "Late"], today: ["warning", "Today"], later: ["neutral", ""], none: ["neutral", "No date"] } as const;

export default function TasksPanel({ tasks, people, contact, owner, today }: TaskPage & { owner: boolean; today: string }) {
  const blank = { title: "", assignee: people[0], due_on: "", person: "", note: "" };
  const [form, setForm] = useState(blank);
  const [who, setWho] = useState("");
  const [showDone, setShowDone] = useState(false);
  const { message, isPending, run } = useRun();
  const shown = tasks.filter((t) => (showDone ? t.status === "done" : t.status === "open") && (!who || t.assignee === who));

  return (
    <div className="flex flex-col gap-6">
      {message && <p role="status" className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-800">{message}</p>}
      <section aria-label="Contact today" className="flex flex-col gap-2">
        <h2 className="font-admin-display text-base font-semibold text-gray-900">Contact today ({contact.length})</h2>
        {contact.length === 0 && <EmptyState>Nobody is waiting for you.</EmptyState>}
        <div className="grid gap-2 md:grid-cols-2">
          {contact.map((c) => (
            <Card key={c.id} className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900">{c.name}</p>
                <p className="break-all text-xs text-gray-500">{[c.product, c.email].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 text-xs text-gray-700">{c.reason} · {c.days} day{c.days === 1 ? "" : "s"}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <Link href="/admin/deals" className="text-xs font-semibold underline">Open deals</Link>
                <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await addTask({ title: `Contact ${c.name}`, assignee: people[0], due_on: today, person: c.email, note: c.reason, link: "/admin/deals" })).error ?? "Task added.")}>Make a task</Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section aria-label="Tasks" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-admin-display text-base font-semibold text-gray-900">{showDone ? "Done" : "To do"} ({shown.length})</h2>
          <div className="flex gap-2">
            <select aria-label="Whose tasks" value={who} onChange={(e) => setWho(e.target.value)} className={`${inputClass} w-auto! py-1.5`}>
              <option value="">Everyone</option>
              {people.map((p) => <option key={p}>{p}</option>)}
            </select>
            <Button size="sm" variant="secondary" onClick={() => setShowDone(!showDone)}>{showDone ? "Show to do" : "Show done"}</Button>
          </div>
        </div>
        {shown.length === 0 && <EmptyState>No tasks here.</EmptyState>}
        {shown.map((t) => {
          const [tone, label] = DUE[dueState(t.due_on, today)];
          return (
            <Card key={t.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">{t.title} {t.status === "open" && label && <Badge tone={tone}>{label}</Badge>}</p>
                <p className="break-all text-xs text-gray-500">{[`For ${t.assignee}`, t.due_on, t.person].filter(Boolean).join(" · ")}{t.link && <> · <Link href={t.link} className="underline">Open</Link></>}</p>
                {t.note && <p className="mt-1 whitespace-pre-wrap text-xs text-gray-700">{t.note}</p>}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant={t.status === "open" ? "primary" : "secondary"} disabled={isPending} onClick={() => run(() => setTaskDone(t.id, t.status === "open"))}>{t.status === "open" ? "Done" : "Open again"}</Button>
                {owner && <Button size="sm" variant="danger" disabled={isPending} onClick={() => { if (confirm(`Delete "${t.title}"?`)) run(() => deleteTask(t.id)); }}>Delete</Button>}
              </div>
            </Card>
          );
        })}
      </section>

      <Card className="flex max-w-2xl flex-col gap-3">
        <h2 className="font-admin-display text-sm font-semibold text-gray-900">Add a task</h2>
        <div><label className={labelClass} htmlFor="task-title">What needs doing</label><input id="task-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className={labelClass} htmlFor="task-who">Who does it</label><select id="task-who" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className={inputClass}>{people.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div><label className={labelClass} htmlFor="task-due">By when</label><input id="task-due" type="date" value={form.due_on} onChange={(e) => setForm({ ...form, due_on: e.target.value })} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="task-person">About whom</label><input id="task-person" value={form.person} onChange={(e) => setForm({ ...form, person: e.target.value })} className={inputClass} /></div>
        </div>
        <div><label className={labelClass} htmlFor="task-note">Note</label><textarea id="task-note" rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputClass} /></div>
        <div><Button size="sm" disabled={isPending} onClick={() => run(async () => { const r = await addTask(form); if (!r.error) setForm(blank); return r.error ?? "Task added."; })}>Add task</Button></div>
      </Card>
    </div>
  );
}
