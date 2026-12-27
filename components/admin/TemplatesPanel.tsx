"use client";

import { useState } from "react";
import { deleteTemplate, saveTemplate, type ReplyTemplate } from "@/lib/actions/templates";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

export default function TemplatesPanel({ templates }: { templates: ReplyTemplate[] }) {
  const [form, setForm] = useState<{ id: string | null; title: string; body: string }>({ id: null, title: "", body: "" });
  const { message, isPending, run } = useRun();
  const clear = () => setForm({ id: null, title: "", body: "" });

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {message && <p role="status" className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-800">{message}</p>}
      <Card className="flex flex-col gap-3">
        <h2 className="font-admin-display text-sm font-semibold text-gray-900">{form.id ? "Change this reply" : "Add a saved reply"}</h2>
        <div><label className={labelClass} htmlFor="template-title">Name</label><input id="template-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></div>
        <div>
          <label className={labelClass} htmlFor="template-body">Text</label>
          <textarea id="template-body" rows={7} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className={inputClass} />
          <p className="mt-1 text-xs text-gray-500">Write {"{name}"} where the customer&apos;s first name should go.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" disabled={isPending} onClick={() => run(async () => { const r = await saveTemplate(form.id, form.title, form.body); if (!r.error) clear(); return r.error ?? "Saved."; })}>Save</Button>
          {form.id && <Button size="sm" variant="secondary" onClick={clear}>Cancel</Button>}
        </div>
      </Card>
      {templates.length === 0 && <EmptyState>No saved replies yet.</EmptyState>}
      {templates.map((t) => (
        <Card key={t.id} className="flex flex-col gap-2 p-4">
          <p className="text-sm font-semibold text-gray-900">{t.title}</p>
          <p dir="auto" className="whitespace-pre-wrap text-sm text-gray-600">{t.body}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setForm(t)}>Change</Button>
            <Button size="sm" variant="danger" disabled={isPending} onClick={() => { if (confirm(`Delete "${t.title}"?`)) run(() => deleteTemplate(t.id)); }}>Delete</Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
