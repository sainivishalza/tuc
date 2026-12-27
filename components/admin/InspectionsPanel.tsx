"use client";

import { useState } from "react";
import { deleteInspection, saveInspection } from "@/lib/actions/inspections";
import { RESULT_LABELS, writePoints, type Inspection } from "@/lib/crm/inspections";
import InspectionReport from "@/components/InspectionReport";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, fileInputClass, inputClass, labelClass } from "@/components/admin/ui";

export default function InspectionsPanel({ quoteId, inspections }: { quoteId: string; inspections: Inspection[] }) {
  const [edit, setEdit] = useState<Inspection | "new" | null>(null);
  const { message, isPending, run } = useRun();
  const old = edit === "new" ? null : edit;
  return (
    <section aria-label="Inspection reports" className="flex max-w-3xl flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-admin-display text-base font-semibold text-gray-900">Inspection reports</h2>
        {!edit && <Button size="sm" variant="secondary" onClick={() => setEdit("new")}>Add a report</Button>}
      </div>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      {edit && (
        <Card>
          <form key={old?.id ?? "new"} className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); run(async () => { const r = await saveInspection(quoteId, old?.id ?? null, data); if (!r.error) setEdit(null); return r.error ?? "Saved."; }); }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass} htmlFor="insp-on">Day</label><input id="insp-on" name="inspected_on" type="date" required defaultValue={old?.inspected_on} className={inputClass} /></div>
              <div><label className={labelClass} htmlFor="insp-result">Result</label><select id="insp-result" name="result" defaultValue={old?.result ?? "pending"} className={inputClass}>{Object.entries(RESULT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              <div><label className={labelClass} htmlFor="insp-by">Who inspected</label><input id="insp-by" name="inspector" defaultValue={old?.inspector} className={inputClass} /></div>
              <div><label className={labelClass} htmlFor="insp-place">Where</label><input id="insp-place" name="place" defaultValue={old?.place} className={inputClass} /></div>
            </div>
            <div><label className={labelClass} htmlFor="insp-points">Points, one per line. Start with + for good or - for a problem</label><textarea id="insp-points" name="points" rows={6} defaultValue={old ? writePoints(old.points) : ""} placeholder={"+ Stitching: even\n- Colour: darker than the sample"} className={inputClass} /></div>
            <div><label className={labelClass} htmlFor="insp-summary">Summary</label><textarea id="insp-summary" name="summary" rows={3} defaultValue={old?.summary} className={inputClass} /></div>
            <div><label className={labelClass} htmlFor="insp-photos">Photos (up to 12, 4 MB each, about 9 MB at a time)</label><input id="insp-photos" name="photos" type="file" multiple accept=".jpg,.jpeg,.png,.webp" className={fileInputClass} /></div>
            <label className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" name="shared" defaultChecked={old?.shared} className="h-4 w-4 accent-accent" />Show this report to the customer in their portal</label>
            <div className="flex gap-2"><Button size="sm" type="submit" disabled={isPending}>{isPending ? "Saving…" : "Save"}</Button><Button size="sm" type="button" variant="secondary" onClick={() => setEdit(null)}>Cancel</Button></div>
          </form>
        </Card>
      )}
      {inspections.map((r) => (
        <div key={r.id} className="flex flex-col gap-2">
          <InspectionReport report={r} />
          <div className="flex items-center gap-2">
            <Badge tone={r.shared ? "success" : "neutral"}>{r.shared ? "Customer sees it" : "Team only"}</Badge>
            <Button size="sm" variant="secondary" onClick={() => setEdit(r)}>Change</Button>
            <Button size="sm" variant="danger" disabled={isPending} onClick={() => { if (confirm("Delete this report and its photos?")) run(() => deleteInspection(quoteId, r.id)); }}>Delete</Button>
          </div>
        </div>
      ))}
    </section>
  );
}
