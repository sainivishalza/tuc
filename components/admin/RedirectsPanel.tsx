"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addRedirect, deleteRedirect } from "@/lib/actions/redirects";
import type { Redirect } from "@/lib/redirects";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function RedirectsPanel({ redirects }: { redirects: Redirect[] }) {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <div>
          <label className={labelClass} htmlFor="redirect-from">Old address</label>
          <input id="redirect-from" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="/old-page" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="redirect-to">New address</label>
          <input id="redirect-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="/en/products" className={inputClass} />
        </div>
        <div><Button size="sm" disabled={isPending} onClick={() => startTransition(async () => { const r = await addRedirect(from, to); setMessage(r.error ?? "Added. It works within a minute."); if (!r.error) { setFrom(""); setTo(""); router.refresh(); } })}>Add</Button></div>
        {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      </Card>
      {redirects.map((r) => (
        <Card key={r.id} className="flex items-center justify-between gap-3 p-4">
          <p className="break-all text-sm text-gray-800">{r.from_path} → {r.to_path}</p>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => startTransition(async () => { await deleteRedirect(r.id); router.refresh(); })}>Remove</Button>
        </Card>
      ))}
    </div>
  );
}
