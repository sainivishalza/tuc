"use client";

import { useState } from "react";
import { deleteAnswerBlock, saveAnswerBlock, setAnswerBlockLive, type AnswerBlockRow } from "@/lib/actions/answerBlocks";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

const languageName = (code: string) => new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export default function AnswerBlockPanel({ rows, languages }: { rows: AnswerBlockRow[]; languages: string[] }) {
  const blank = { id: "", path: "", locale: "en", question: "", answer: "", sort: "", is_live: false };
  const [form, setForm] = useState(blank);
  const { message, isPending, run } = useRun();
  const count = words(form.answer);

  return (
    <div className="flex flex-col gap-4">
      <Card className="max-w-2xl">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await saveAnswerBlock({ ...form, sort: Number(form.sort) }); if (!r.error) setForm({ ...blank, locale: form.locale }); return r.error ?? (form.is_live ? "Saved. The page shows it now." : "Saved, switched off."); }); }}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2"><label className={labelClass} htmlFor="ab-path">Page address</label><input id="ab-path" placeholder="/shipping" value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} className={inputClass} /></div>
            <div><label className={labelClass} htmlFor="ab-language">Language</label><select id="ab-language" value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value })} className={inputClass}>{languages.map((l) => <option key={l} value={l}>{languageName(l)}</option>)}</select></div>
          </div>
          <div><label className={labelClass} htmlFor="ab-q">Question, as people search it</label><input id="ab-q" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} className={inputClass} /></div>
          <div>
            <label className={labelClass} htmlFor="ab-a">Answer</label>
            <textarea id="ab-a" rows={3} value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} className={inputClass} />
            <p className={`mt-1 text-xs ${count > 0 && (count < 30 || count > 70) ? "text-amber-700" : "text-gray-500"}`}>Two sentences, 40 to 60 words: the direct answer with a real number first, then the one condition that matters. Only true facts. Now {count} words.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelClass} htmlFor="ab-sort">Order (1 is first)</label><input id="ab-sort" type="number" placeholder="1" value={form.sort} onChange={(e) => setForm({ ...form, sort: e.target.value })} className={inputClass} /></div>
            <label className="flex min-h-11 items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={form.is_live} onChange={(e) => setForm({ ...form, is_live: e.target.checked })} /> Show on the page</label>
          </div>
          <div className="flex gap-2"><Button type="submit" disabled={isPending}>{form.id ? "Save changes" : "Add answer block"}</Button>{form.id && <Button type="button" variant="secondary" onClick={() => setForm(blank)}>Cancel</Button>}</div>
          {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
        </form>
      </Card>
      {rows.length === 0 && <EmptyState>None added yet. The starting set on Shipping, Products and the Guide shows without any.</EmptyState>}
      {rows.map((r) => (
        <Card key={r.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900">
              {r.is_live ? <Badge tone="success">On the page</Badge> : <Badge>Off</Badge>} <Badge>{languageName(r.locale)}</Badge> {r.source === "search" && <Badge tone="info">From Google searches</Badge>} <span className="ml-1">{r.question}</span>
            </p>
            <p className="mt-1 break-all text-xs text-gray-500">{r.path}{r.impressions != null && ` · shown ${r.impressions} times, ${r.clicks ?? 0} clicks, position ${r.position ?? "-"}`}</p>
            <p className={`mt-1 text-xs ${r.answer ? "text-gray-600" : "text-amber-700"}`}>{r.answer || "Not written yet."}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={isPending || (!r.is_live && !r.answer)} onClick={() => run(async () => (await setAnswerBlockLive(r.id, !r.is_live)).error)}>{r.is_live ? "Take off the page" : "Show on the page"}</Button>
            <Button size="sm" variant="secondary" onClick={() => { setForm({ id: r.id, path: r.path, locale: r.locale, question: r.question, answer: r.answer, sort: String(r.sort), is_live: r.is_live }); window.scrollTo({ top: 0 }); }}>Edit</Button>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => confirm("Delete this answer block?") && run(async () => (await deleteAnswerBlock(r.id)).error)}>Delete</Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
