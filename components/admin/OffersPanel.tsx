"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addOffer, deleteOffer } from "@/lib/actions/offers";
import { updateQuoteValue } from "@/lib/actions/quoteRequests";
import { offerTotals, type Offer } from "@/lib/offers";
import { Badge, Button, Card, inputClass, labelClass } from "@/components/admin/ui";

const blank = { supplier_name: "", unit_price: "", quantity: "", freight: "", lead_days: "", note: "" };
const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function OffersPanel({ quoteId, offers, quotedValue }: { quoteId: string; offers: Offer[]; quotedValue: number | null }) {
  const router = useRouter();
  const [margin, setMargin] = useState("15");
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const rows = offers.map((o) => ({ offer: o, ...offerTotals(o, Number(margin) || 0) })).sort((a, b) => a.price / a.offer.quantity - b.price / b.offer.quantity);
  const field = (key: keyof typeof blank, label: string, numeric = false) => (
    <div>
      <label className={labelClass} htmlFor={`offer-${key}`}>{label}</label>
      <input id={`offer-${key}`} inputMode={numeric ? "decimal" : undefined} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} />
    </div>
  );

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <div className="w-32">
          <label className={labelClass} htmlFor="offer-margin">Your margin %</label>
          <input id="offer-margin" inputMode="decimal" value={margin} onChange={(e) => setMargin(e.target.value)} className={inputClass} />
        </div>
        <p className="text-sm text-gray-600">Quoted value now: {quotedValue === null ? "not set" : money(Number(quotedValue))}</p>
        {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      </Card>
      {rows.map((r, i) => (
        <Card key={r.offer.id} className="flex flex-col gap-2 p-4">
          <p className="text-sm font-semibold text-gray-900">{r.offer.supplier_name} {i === 0 && rows.length > 1 && <Badge tone="success">Lowest per unit</Badge>}</p>
          <p className="text-xs text-gray-600">{r.offer.quantity} × {money(Number(r.offer.unit_price))} + freight {money(Number(r.offer.freight))}{r.offer.lead_days ? ` · ${r.offer.lead_days} days` : ""}{r.offer.note ? ` · ${r.offer.note}` : ""}</p>
          <p className="text-sm text-gray-800">Cost {money(r.cost)} · <span className="font-semibold">Customer pays {money(r.price)}</span> ({money(r.unit)} each) · profit {money(r.profit)}</p>
          <div className="flex gap-2">
            <Button size="sm" disabled={isPending} onClick={() => startTransition(async () => { await updateQuoteValue(quoteId, r.price); setMessage("Saved as the quoted value."); router.refresh(); })}>Use as quoted value</Button>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => { if (confirm(`Remove ${r.offer.supplier_name}?`)) startTransition(async () => { await deleteOffer(quoteId, r.offer.id); router.refresh(); }); }}>Remove</Button>
          </div>
        </Card>
      ))}
      <Card className="flex flex-col gap-3">
        <h3 className="font-admin-display text-sm font-semibold text-gray-900">Add a supplier&apos;s price (USD)</h3>
        {field("supplier_name", "Supplier")}
        <div className="grid grid-cols-2 gap-3">
          {field("unit_price", "Price per unit", true)}
          {field("quantity", "Quantity", true)}
          {field("freight", "Freight, total", true)}
          {field("lead_days", "Days to deliver", true)}
        </div>
        {field("note", "Note")}
        <div><Button size="sm" disabled={isPending} onClick={() => startTransition(async () => { const r = await addOffer(quoteId, form); setMessage(r.error ?? "Added."); if (!r.error) { setForm(blank); router.refresh(); } })}>Add</Button></div>
      </Card>
    </div>
  );
}
