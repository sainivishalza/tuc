"use client";

import { useState } from "react";
import { askShipmentReview } from "@/lib/actions/shipmentReviews";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export interface ReviewRow {
  id: string;
  tracking_number: string;
  customer_name: string | null;
  customer_email: string | null;
}

function Row({ row, photoLine }: { row: ReviewRow; photoLine: string }) {
  const [text, setText] = useState(`Hello ${row.customer_name?.trim().split(/\s+/)[0] || "there"},\n\nYour shipment ${row.tracking_number} has been delivered. How was it? Reply to this email with a sentence or two about your order and our service. It helps other buyers, and it tells us what to do better.${photoLine ? `\n\n${photoLine}` : ""}\n\nThank you,\nThe Unique Choice`);
  const { message, isPending, run } = useRun();
  return (
    <li className="border-t border-gray-100 pt-2">
      <details>
        <summary className="cursor-pointer py-1 text-sm text-gray-800"><strong>{row.customer_name || row.customer_email}</strong>, {row.tracking_number}</summary>
        <label className={`mt-2 ${labelClass}`} htmlFor={`ask-${row.id}`}>Email to {row.customer_email}</label>
        <textarea id={`ask-${row.id}`} rows={8} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={isPending || !text.trim()} onClick={() => confirm(`Send this email to ${row.customer_email}?`) && run(async () => (await askShipmentReview(row.id, text)).message)}>Send email</Button>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await askShipmentReview(row.id, null)).message)}>Do not ask</Button>
          {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
        </div>
      </details>
    </li>
  );
}

export default function ReviewRequestPanel({ rows, photoLine = "" }: { rows: ReviewRow[]; photoLine?: string }) {
  if (!rows.length) return null;
  return (
    <Card>
      <h2 className="text-sm font-semibold text-gray-900">Ask for a review: {rows.length} customer{rows.length === 1 ? "" : "s"}</h2>
      <p className="mt-1 text-sm text-gray-600">Their order was delivered. Nothing is sent until you press Send email.</p>
      <ul className="mt-3 flex flex-col gap-2">{rows.map((row) => <Row key={row.id} row={row} photoLine={photoLine} />)}</ul>
    </Card>
  );
}
