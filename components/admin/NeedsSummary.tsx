"use client";

import { useState, useTransition } from "react";
import { summarizeNeeds } from "@/lib/actions/launch";
import { Button } from "@/components/admin/ui";

export default function NeedsSummary({ domain }: { domain: string }) {
  const [text, setText] = useState("");
  const [isPending, start] = useTransition();
  return (
    <div className="w-full">
      <Button size="sm" type="button" variant="secondary" disabled={isPending} onClick={() => start(async () => { const r = await summarizeNeeds(domain).catch(() => ({ summary: undefined, error: "Something went wrong." })); setText(r.summary ?? r.error ?? ""); })}>
        {isPending ? "Reading…" : "What they may need"}
      </Button>
      {text && <p role="status" className="mt-2 whitespace-pre-wrap text-xs text-gray-700">{text}</p>}
    </div>
  );
}
