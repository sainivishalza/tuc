"use client";

import { useState } from "react";
import { addEntry, addLines, deleteEntry } from "@/lib/actions/ledger";
import { CATEGORIES, monthTotals, unusual, type Entry } from "@/lib/finance";
import { niceDay, niceMonth } from "@/lib/teamWork";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

const money = (amount: number, currency: string) => `${currency} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FinancePanel({ entries, today }: { entries: Entry[]; today: string }) {
  const blank = { happened_on: today, kind: "expense", amount: "", currency: "USD", category: "", party: "", note: "" };
  const [form, setForm] = useState(blank);
  const [lines, setLines] = useState("");
  const { message, isPending, run } = useRun();
  const flags = unusual(entries);
  const totals = monthTotals(entries).slice(0, 12);
  const set = (name: keyof typeof blank) => (e: { target: { value: string } }) => setForm({ ...form, [name]: e.target.value });

  return (
    <div className="flex flex-col gap-6">
      {message && <p role="status" className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-800">{message}</p>}

      <section aria-label="Monthly summary" className="flex flex-col gap-2">
        <h2 className="font-admin-display text-base font-semibold text-gray-900">By month</h2>
        {totals.length === 0 && <EmptyState>No entries yet. Add the first one below.</EmptyState>}
        <div className="grid gap-2 md:grid-cols-3">
          {totals.map((t) => (
            <Card key={`${t.month}${t.currency}`} className="p-4">
              <p className="text-xs font-semibold text-gray-500">{niceMonth(t.month)} · {t.currency}</p>
              <p className="mt-1 text-sm text-gray-700">In {money(t.income, t.currency)}</p>
              <p className="text-sm text-gray-700">Out {money(t.expense, t.currency)}</p>
              <p className="mt-1 text-base font-semibold text-gray-900">Left {money(t.left, t.currency)}</p>
            </Card>
          ))}
        </div>
      </section>

      {flags.length > 0 && (
        <section aria-label="Worth a second look" className="flex flex-col gap-2">
          <h2 className="font-admin-display text-base font-semibold text-gray-900">Worth a second look ({flags.length})</h2>
          {flags.slice(0, 20).map((f) => {
            const e = entries.find((x) => x.id === f.id);
            return e && <Card key={`${f.id}${f.reason}`} className="p-4 text-sm text-gray-800"><Badge tone="warning">{f.reason}</Badge> <span className="ml-1">{niceDay(e.happened_on)} · {money(e.amount, e.currency)} · {e.party || e.category}</span></Card>;
          })}
        </section>
      )}

      <Card className="flex max-w-2xl flex-col gap-3">
        <h2 className="font-admin-display text-sm font-semibold text-gray-900">Add one entry</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <div><label className={labelClass} htmlFor="money-day">Date</label><input id="money-day" type="date" value={form.happened_on} onChange={set("happened_on")} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="money-kind">Type</label><select id="money-kind" value={form.kind} onChange={set("kind")} className={inputClass}><option value="expense">Expense</option><option value="income">Income</option></select></div>
          <div><label className={labelClass} htmlFor="money-amount">Amount</label><input id="money-amount" inputMode="decimal" value={form.amount} onChange={set("amount")} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="money-currency">Currency</label><input id="money-currency" maxLength={3} value={form.currency} onChange={set("currency")} className={inputClass} /></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={labelClass} htmlFor="money-party">Who</label><input id="money-party" value={form.party} onChange={set("party")} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="money-category">Category</label><select id="money-category" value={form.category} onChange={set("category")} className={inputClass}><option value="">Choose for me</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        </div>
        <div><label className={labelClass} htmlFor="money-note">Note</label><input id="money-note" value={form.note} onChange={set("note")} className={inputClass} /></div>
        <Button className="self-start" disabled={isPending || !form.amount} onClick={() => run(async () => { const r = await addEntry(form); if (!r.error) setForm({ ...blank, currency: form.currency }); return r.error ?? "Saved."; })}>Save entry</Button>
      </Card>

      <Card className="flex max-w-2xl flex-col gap-2">
        <label className={labelClass} htmlFor="money-lines">Or paste many lines: date, income or expense, amount, currency, who, note</label>
        <textarea id="money-lines" rows={4} value={lines} onChange={(e) => setLines(e.target.value)} placeholder="2026-12-01,expense,120.50,USD,DHL,parcel to Delhi" className={inputClass} />
        <Button className="self-start" variant="secondary" disabled={isPending || !lines.trim()} onClick={() => run(async () => { const r = await addLines(lines); if (r.added) setLines(""); return r.errors.length ? r.errors.slice(0, 5).join(" ") : `${r.added} entries saved.`; })}>Save lines</Button>
      </Card>

      <section aria-label="Entries" className="flex flex-col gap-2">
        <h2 className="font-admin-display text-base font-semibold text-gray-900">Entries ({entries.length})</h2>
        {entries.slice(0, 100).map((e) => (
          <Card key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900">{e.kind === "income" ? "+" : "−"} {money(e.amount, e.currency)} <Badge>{e.category}</Badge></p>
              <p className="break-words text-xs text-gray-500">{[e.happened_on, e.party, e.note].filter(Boolean).join(" · ")}</p>
            </div>
            <Button size="sm" variant="danger" disabled={isPending} onClick={() => { if (confirm(`Delete ${money(e.amount, e.currency)} of ${e.happened_on}?`)) run(() => deleteEntry(e.id)); }}>Delete</Button>
          </Card>
        ))}
      </section>
    </div>
  );
}
