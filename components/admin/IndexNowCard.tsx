"use client";

import { useState, useTransition } from "react";
import { tellSearchEngines } from "@/lib/actions/indexnow";
import { Button, Card } from "@/components/admin/ui";

export default function IndexNowCard() {
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-admin-display text-sm font-semibold text-gray-900">Search engines</h2>
      <p className="text-xs text-gray-500">After adding or changing pages, ask Bing and others to read the site again. Google finds them from the sitemap.</p>
      <div><Button size="sm" variant="secondary" disabled={isPending} onClick={() => startTransition(async () => setMessage((await tellSearchEngines()).message))}>Send page list</Button></div>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
    </Card>
  );
}
