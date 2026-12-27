"use client";

import { useState } from "react";
import Link from "next/link";
import { checkAllNow, isCheckFinished, updateFromPaste, type CheckStart } from "@/lib/actions/trackingChecks";
import type { TrackingCheck } from "@/lib/ddu56/check";
import { STATUS_LABELS } from "@/lib/shipmentStatus";
import type { ShipmentStatus } from "@/lib/supabase/types";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

const KINDS = { weekly: "Weekly check", button: "Check by button", paste: "Pasted list" };
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

async function waitFor(start: Promise<CheckStart>): Promise<string> {
  const { id, message } = await start;
  if (!id) return message;
  for (let i = 0; i < 100; i++) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    if (await isCheckFinished(id)) return "Done. The result is below.";
  }
  return "The check is still running. Open this page again in a few minutes.";
}

function Result({ check }: { check: TrackingCheck }) {
  const updates = check.changes.reduce((sum, c) => sum + c.added, 0);
  return (
    <div className="border-t border-gray-100 pt-3 text-sm text-gray-800">
      <p>
        <strong>{KINDS[check.kind]}</strong>, {check.started_at.slice(0, 16).replace("T", " ")} UTC: {check.finished_at ? `${count(check.checked, "shipment")} checked, ${count(updates, "new update")} on ${count(check.changes.length, "shipment")}, ${check.review} to check.` : "not finished."}
      </p>
      {check.problem && <p className="mt-1 text-red-700">{check.problem}</p>}
      {check.unmatched.length > 0 && <p className="mt-1 text-amber-800">Not among your shipments: {check.unmatched.join(", ")}</p>}
      {check.missing.length > 0 && <p className="mt-1 text-amber-800">Not found on DDU56: {check.missing.join(", ")}</p>}
      {check.failed.map((line) => <p key={line} className="mt-1 text-red-700">{line}</p>)}
      {check.changes.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer py-1 underline">What changed</summary>
          <ul className="mt-1 flex flex-col gap-1.5">
            {check.changes.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/shipments/${c.id}`} className="font-semibold underline">{c.number}</Link>: {count(c.added, "update")}{c.status ? `, now ${STATUS_LABELS[c.status as ShipmentStatus] ?? c.status}` : ""}{c.latest && <span className="block text-gray-600">{c.latest}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function TrackingCheckPanel({ checks, warning }: { checks: TrackingCheck[]; warning: string | null }) {
  const [text, setText] = useState("");
  const { message, isPending, run } = useRun();
  const last = checks[0];
  const weekly = checks.find((c) => c.kind === "weekly");
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">DDU56 tracking</h2>
          <p className="mt-1 text-sm text-gray-600">Checked by itself once a week. Delivered shipments are left out. Customers get an email about it only if you turn that on in Switches.</p>
        </div>
        <Button size="sm" disabled={isPending} onClick={() => run(() => waitFor(checkAllNow()))}>{isPending ? "Checking, about a minute" : "Check all now"}</Button>
      </div>
      {warning && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{warning}</p>}
      <details>
        <summary className="cursor-pointer py-1 text-sm font-semibold text-gray-900">Update many shipments at once</summary>
        <label className={`mt-2 ${labelClass}`} htmlFor="tracking-paste">Tracking numbers, or everything from the copy button on the DDU56 page</label>
        <textarea id="tracking-paste" rows={6} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} placeholder={"FZBZA0000001\nFZBZA0000002"} />
        <Button size="sm" className="mt-2" disabled={isPending || !text.trim()} onClick={() => run(() => waitFor(updateFromPaste(text)))}>{isPending ? "Updating" : "Update these shipments"}</Button>
      </details>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      {last && <Result check={last} />}
      {weekly && weekly.id !== last?.id && <Result check={weekly} />}
    </Card>
  );
}
