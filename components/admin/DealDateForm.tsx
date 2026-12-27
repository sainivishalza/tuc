"use client";

import { useState } from "react";
import { setExpectedClose } from "@/lib/actions/deals";
import { useRun } from "@/components/admin/useRun";
import { Button, inputClass, labelClass } from "@/components/admin/ui";

export default function DealDateForm({ id, date }: { id: string; date: string | null }) {
  const [value, setValue] = useState(date ?? "");
  const { message, isPending, run } = useRun();
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div><label className={labelClass} htmlFor="deal-close">When may this close?</label><input id="deal-close" type="date" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} /></div>
      <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await setExpectedClose(id, value)).error ?? "Saved.")}>Save</Button>
      {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
    </div>
  );
}
