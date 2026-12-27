"use client";

import { useState } from "react";
import Link from "next/link";
import { answerTrackingReview, type TrackingReview } from "@/lib/actions/trackingReviews";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

function Line({ row }: { row: TrackingReview }) {
  const [text, setText] = useState(row.draft);
  const { message, isPending, run } = useRun();
  const answer = (a: "added" | "skipped") => run(async () => (await answerTrackingReview(row.id, a, text)).message);
  return (
    <li className="flex flex-col gap-2 border-t border-gray-100 pt-3">
      <p className="text-sm text-gray-800"><Link href={`/admin/shipments/${row.shipment_id}`} className="font-semibold underline">{row.tracking_number}</Link> · {row.event_at.slice(0, 16).replace("T", " ")} UTC</p>
      <p className="text-sm text-gray-600">{row.original}</p>
      <label className={labelClass} htmlFor={`tr-${row.id}`}>Update for the customer (draft by AI, check it)</label>
      <textarea id={`tr-${row.id}`} rows={2} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={isPending || !text.trim()} onClick={() => answer("added")}>Add to shipment</Button>
        <Button size="sm" variant="secondary" disabled={isPending} onClick={() => answer("skipped")}>Leave out</Button>
        {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      </div>
    </li>
  );
}

export default function TrackingReviewPanel({ reviews }: { reviews: TrackingReview[] }) {
  if (!reviews.length) return null;
  return (
    <Card className="mb-6">
      <h2 className="text-sm font-semibold text-gray-900">{reviews.length} tracking update{reviews.length === 1 ? "" : "s"} to check</h2>
      <p className="mt-1 text-sm text-gray-600">DDU56 wrote these in words the site does not know. Customers do not see them until you add them. If the status changed too, set it on the shipment.</p>
      <ul className="mt-3 flex flex-col gap-3">{reviews.map((row) => <Line key={row.id} row={row} />)}</ul>
    </Card>
  );
}
