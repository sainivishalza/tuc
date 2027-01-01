"use client";

import { useState } from "react";
import { saveReviewLinks } from "@/lib/actions/shipmentReviews";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function ReviewLinksPanel({ initial }: { initial: { google: string; trustpilot: string } }) {
  const [values, setValues] = useState(initial);
  const { message, isPending, run } = useRun();
  return (
    <Card>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-gray-900">Public review links</summary>
        <p className="mt-1 text-sm text-gray-600">Added to the review request email only when filled in. Saving sends nothing.</p>
        {(["google", "trustpilot"] as const).map((key) => (
          <label key={key} className="mt-2 block">
            <span className={labelClass}>{key === "google" ? "Google review link" : "Trustpilot link"}</span>
            <input value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} placeholder="https://…" className={inputClass} />
          </label>
        ))}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={isPending} onClick={() => run(async () => (await saveReviewLinks(values.google, values.trustpilot)).message)}>Save</Button>
          {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
        </div>
      </details>
    </Card>
  );
}
