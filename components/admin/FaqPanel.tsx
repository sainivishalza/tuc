"use client";

import { useState } from "react";
import { deleteFaq, saveFaq, type SiteFaq } from "@/lib/actions/work";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

const languageName = (code: string) => new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;

export default function FaqPanel({ faqs, languages }: { faqs: SiteFaq[]; languages: string[] }) {
  const blank = { id: "", locale: "en", question: "", answer: "", sort: "" };
  const [form, setForm] = useState(blank);
  const { message, isPending, run } = useRun();

  return (
    <div className="flex flex-col gap-4">
      <Card className="max-w-2xl">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await saveFaq({ ...form, sort: Number(form.sort) }); if (!r.error) setForm({ ...blank, locale: form.locale }); return r.error ?? "Saved. The home page now shows your questions for this language."; }); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelClass} htmlFor="faq-language">Language</label><select id="faq-language" value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value })} className={inputClass}>{languages.map((l) => <option key={l} value={l}>{languageName(l)}</option>)}</select></div>
            <div><label className={labelClass} htmlFor="faq-sort">Order (1 is first)</label><input id="faq-sort" type="number" placeholder="1" value={form.sort} onChange={(e) => setForm({ ...form, sort: e.target.value })} className={inputClass} /></div>
          </div>
          <div><label className={labelClass} htmlFor="faq-q">Question</label><input id="faq-q" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="faq-a">Answer</label><textarea id="faq-a" rows={3} value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} className={inputClass} /></div>
          <div className="flex gap-2"><Button type="submit" disabled={isPending}>{form.id ? "Save changes" : "Add question"}</Button>{form.id && <Button type="button" variant="secondary" onClick={() => setForm(blank)}>Cancel</Button>}</div>
          {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
        </form>
      </Card>
      {faqs.length === 0 && <EmptyState>None typed yet, so the home page shows the built-in questions.</EmptyState>}
      {faqs.map((f) => (
        <Card key={f.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900"><Badge>{languageName(f.locale)}</Badge> <span className="ml-1">{f.question}</span></p>
            <p className="mt-1 text-xs text-gray-600">{f.answer}</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => { setForm({ ...f, sort: String(f.sort) }); window.scrollTo({ top: 0 }); }}>Edit</Button>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => confirm("Delete this question?") && run(async () => (await deleteFaq(f.id)).error)}>Delete</Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
