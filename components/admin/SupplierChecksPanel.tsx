"use client";

import { useState } from "react";
import { saveSupplierCheck } from "@/lib/actions/supplierChecks";
import { CHECKS, type CheckKey, type SupplierCheck } from "@/lib/supplierChecks";
import { useRun } from "@/components/admin/useRun";
import { Button, inputClass, labelClass } from "@/components/admin/ui";

function CheckRow({ supplierId, checkKey, saved }: { supplierId: string; checkKey: CheckKey; saved?: SupplierCheck }) {
  const [form, setForm] = useState({ done: !!saved, checked_on: saved?.checked_on ?? "", expires_on: saved?.expires_on ?? "", note: saved?.note ?? "" });
  const { message, isPending, run } = useRun();
  const id = `check-${checkKey}`;
  return (
    <div className="flex flex-col gap-2 border-t border-gray-100 py-3">
      <label className="flex items-center gap-2 text-sm font-medium text-gray-900"><input type="checkbox" checked={form.done} onChange={(e) => setForm({ ...form, done: e.target.checked })} className="h-4 w-4 accent-accent" />{CHECKS[checkKey].en}</label>
      {form.done && (
        <div className="grid gap-2 sm:grid-cols-3">
          <div><label className={labelClass} htmlFor={`${id}-on`}>Checked on</label><input id={`${id}-on`} type="date" value={form.checked_on} onChange={(e) => setForm({ ...form, checked_on: e.target.value })} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor={`${id}-end`}>Valid until (if it ends)</label><input id={`${id}-end`} type="date" value={form.expires_on} onChange={(e) => setForm({ ...form, expires_on: e.target.value })} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor={`${id}-note`}>Note (team only)</label><input id={`${id}-note`} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputClass} /></div>
        </div>
      )}
      {(form.done || saved) && (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await saveSupplierCheck(supplierId, checkKey, form)).error ?? "Saved.")}>Save</Button>
          {message && <p role="status" className="text-xs text-gray-700">{message}</p>}
        </div>
      )}
    </div>
  );
}

export default function SupplierChecksPanel({ supplierId, checks }: { supplierId: string; checks: SupplierCheck[] }) {
  return (
    <section aria-label="Checks">
      <h2 className="font-admin-display text-base font-semibold text-gray-900">Checks</h2>
      <p className="mb-2 mt-1 text-sm text-gray-500">Tick only what a person really checked. Buyers see each ticked check and its date on the supplier&apos;s page.</p>
      {(Object.keys(CHECKS) as CheckKey[]).map((key) => <CheckRow key={key} supplierId={supplierId} checkKey={key} saved={checks.find((c) => c.check_key === key)} />)}
    </section>
  );
}
