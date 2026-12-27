"use client";

import { useState } from "react";
import { addSample, deleteSample, updateSample } from "@/lib/actions/samples";
import { SAMPLE_LABELS, SAMPLE_STEPS, type SampleOrder, type SampleStatus } from "@/lib/crm/samples";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

function SampleRow({ quoteId, sample }: { quoteId: string; sample: SampleOrder }) {
  const [status, setStatus] = useState<SampleStatus>(sample.status);
  const [tracking, setTracking] = useState(sample.tracking_number);
  const { message, isPending, run } = useRun();
  return (
    <Card className="flex flex-col gap-2 p-4">
      <p className="text-sm font-semibold text-gray-900">{sample.product}</p>
      <p className="text-xs text-gray-600">{[sample.supplier_name, sample.cost !== null ? `$${Number(sample.cost).toFixed(2)}` : "", sample.note].filter(Boolean).join(" · ")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <select aria-label="Step" value={status} onChange={(e) => setStatus(e.target.value as SampleStatus)} className={inputClass}>{SAMPLE_STEPS.map((s) => <option key={s} value={s}>{SAMPLE_LABELS[s]}</option>)}</select>
        <input aria-label="Tracking number" placeholder="Tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} className={inputClass} />
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" disabled={isPending} onClick={() => run(async () => (await updateSample(quoteId, sample.id, status, tracking)).error ?? "Saved.")}>Save</Button>
        <Button size="sm" variant="danger" disabled={isPending} onClick={() => { if (confirm(`Delete the sample "${sample.product}"?`)) run(() => deleteSample(quoteId, sample.id)); }}>Delete</Button>
        {message && <p role="status" className="text-xs text-gray-700">{message}</p>}
      </div>
    </Card>
  );
}

export default function SamplesPanel({ quoteId, samples }: { quoteId: string; samples: SampleOrder[] }) {
  const blank = { product: "", supplier_name: "", cost: "", note: "" };
  const [form, setForm] = useState(blank);
  const { message, isPending, run } = useRun();
  const field = (key: keyof typeof blank, label: string) => (
    <div><label className={labelClass} htmlFor={`sample-${key}`}>{label}</label><input id={`sample-${key}`} value={form[key]} inputMode={key === "cost" ? "decimal" : undefined} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} /></div>
  );
  return (
    <section aria-label="Samples" className="flex max-w-3xl flex-col gap-3">
      <h2 className="font-admin-display text-base font-semibold text-gray-900">Samples</h2>
      <p className="text-sm text-gray-500">The customer sees the product, the step and the tracking number in their portal. Never the supplier, the cost or your note.</p>
      {samples.map((s) => <SampleRow key={s.id} quoteId={quoteId} sample={s} />)}
      <Card className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-3">{field("product", "Product")}{field("supplier_name", "Supplier")}{field("cost", "Cost (USD)")}</div>
        {field("note", "Note for the team")}
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={isPending} onClick={() => run(async () => { const r = await addSample(quoteId, form); if (!r.error) setForm(blank); return r.error ?? "Added."; })}>Add sample</Button>
          {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
        </div>
      </Card>
    </section>
  );
}
