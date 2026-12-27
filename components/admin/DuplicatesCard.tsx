"use client";

import { mergeClients } from "@/lib/actions/deals";
import { findDuplicates, type ClientRow } from "@/lib/crm/duplicates";
import { useRun } from "@/components/admin/useRun";
import { Button, Card } from "@/components/admin/ui";

export default function DuplicatesCard({ clients }: { clients: ClientRow[] }) {
  const { message, isPending, run } = useRun();
  const pairs = findDuplicates(clients).slice(0, 20);
  if (!pairs.length && !message) return null;
  const merge = (from: ClientRow, to: ClientRow) => {
    if (confirm(`Move all requests of ${from.email} to ${to.email}? This cannot be undone. ${to.email} will see those requests in the client portal, and ${from.email} will not.`)) run(async () => (await mergeClients(from.email, to.email)).message);
  };
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-admin-display text-sm font-semibold text-gray-900">Maybe the same person ({pairs.length})</h2>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      {pairs.map(({ a, b, why }) => (
        <div key={a.email + b.email} className="border-t border-gray-100 pt-3 text-sm text-gray-700">
          <p>{a.name}: {a.email} ({a.quote_count}) and {b.name}: {b.email} ({b.quote_count}). {why}.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => merge(b, a)}>Keep {a.email}</Button>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => merge(a, b)}>Keep {b.email}</Button>
          </div>
        </div>
      ))}
    </Card>
  );
}
