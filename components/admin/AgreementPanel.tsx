"use client";

import { useState } from "react";
import { saveAgreementText, type SignedAgreement } from "@/lib/actions/supplierTrust";
import { AGREEMENT_DRAFT } from "@/lib/agreementDraft";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

export default function AgreementPanel({ text, signed }: { text: string; signed: SignedAgreement[] }) {
  const [value, setValue] = useState(text);
  const { message, isPending, run } = useRun();
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <p className="text-sm text-gray-700">{text ? "Suppliers can read and sign this in their portal." : "Suppliers see nothing until you save a text here."} Changing the text asks everyone to sign again. Have a lawyer read it first.</p>
        <div><label className={labelClass} htmlFor="agreement">Agreement</label><textarea id="agreement" rows={18} value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} /></div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={isPending || value.trim() === text} onClick={() => { if (confirm(value.trim() ? "Show this text to all suppliers for signing?" : "Remove the agreement?")) run(async () => (await saveAgreementText(value)).error ?? "Saved."); }}>Save</Button>
          {!value.trim() && <Button size="sm" variant="secondary" onClick={() => setValue(AGREEMENT_DRAFT)}>Start from a draft</Button>}
          {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
        </div>
      </Card>
      <h2 className="font-admin-display text-base font-semibold text-gray-900">Signed ({signed.length})</h2>
      {signed.length === 0 && <EmptyState>Nobody has signed yet.</EmptyState>}
      {signed.map((s) => <Card key={s.id} className="p-4 text-sm text-gray-700"><p className="font-semibold text-gray-900">{s.company} <Badge tone={s.current ? "success" : "warning"}>{s.current ? "This version" : "Older version"}</Badge></p><p>{s.signed_name}, {new Date(s.signed_at).toISOString().slice(0, 10)}</p></Card>)}
    </div>
  );
}
