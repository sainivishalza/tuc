"use client";

import { useState } from "react";
import { addBrandNote, deleteBrandNote, type BrandNote } from "@/lib/actions/work";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function BrandPanel({ notes }: { notes: BrandNote[] }) {
  const blank = { title: "", note: "", url: "" };
  const [form, setForm] = useState(blank);
  const { message, isPending, run } = useRun();
  const set = (name: keyof typeof blank) => (e: { target: { value: string } }) => setForm({ ...form, [name]: e.target.value });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {notes.map((n) => (
          <Card key={n.id} className="flex flex-col gap-2 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- an address the owner typed, shown only to him */}
            {n.image_url && <img src={n.image_url} alt={n.title} className="h-40 w-full rounded-lg object-cover" loading="lazy" />}
            <p className="text-sm font-semibold text-gray-900">{n.title}</p>
            {n.note && <p className="whitespace-pre-wrap text-xs text-gray-600">{n.note}</p>}
            <div><Button size="sm" variant="secondary" disabled={isPending} onClick={() => confirm(`Remove "${n.title}"?`) && run(async () => (await deleteBrandNote(n.id)).error)}>Remove</Button></div>
          </Card>
        ))}
      </div>
      <Card className="max-w-2xl">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await addBrandNote(form.title, form.note, form.url); if (!r.error) setForm(blank); return r.error; }); }}>
          <div><label className={labelClass} htmlFor="brand-title">Name</label><input id="brand-title" value={form.title} onChange={set("title")} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="brand-note">Note (voice, style, do and do not)</label><textarea id="brand-note" rows={3} value={form.note} onChange={set("note")} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="brand-url">Picture address (optional)</label><input id="brand-url" value={form.url} onChange={set("url")} className={inputClass} /></div>
          <div><Button type="submit" disabled={isPending}>Add to board</Button></div>
          {message && <p role="status" className="text-sm text-red-700">{message}</p>}
        </form>
      </Card>
    </div>
  );
}
