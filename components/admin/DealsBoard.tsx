"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { moveDeal } from "@/lib/actions/deals";
import { leadScore } from "@/lib/leadScore";
import type { QuoteRequest } from "@/lib/supabase/types";
import ReplyDraft from "@/components/admin/ReplyDraft";
import { Badge, Card, inputClass } from "@/components/admin/ui";

const COLUMNS: { status: QuoteRequest["status"]; label: string }[] = [
  { status: "new", label: "Pending" },
  { status: "contacted", label: "In Progress" },
  { status: "closed", label: "Complete" },
  { status: "lost", label: "Failed" },
];
const TONE = { Hot: "danger", Warm: "warning", Cold: "neutral" } as const;

export default function DealsBoard({ deals, owner }: { deals: QuoteRequest[]; owner: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((column) => {
        const rows = deals.filter((d) => d.status === column.status).sort((a, b) => leadScore(b).score - leadScore(a).score);
        const value = rows.reduce((sum, d) => sum + Number(d.quoted_value ?? 0), 0);
        return (
          <section key={column.status} aria-label={column.label} className="flex min-w-0 flex-col gap-2">
            <h2 className="text-sm font-semibold text-gray-900">{column.label} <span className="font-normal text-gray-500">{rows.length}{value > 0 ? ` · $${value.toLocaleString("en-US")}` : ""}</span></h2>
            {rows.map((deal) => {
              const lead = leadScore(deal);
              return (
                <Card key={deal.id} className="flex flex-col gap-2 p-3">
                  <button type="button" aria-expanded={open === deal.id} onClick={() => setOpen(open === deal.id ? null : deal.id)} className="text-left">
                    <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-gray-900">{deal.name}</span><Badge tone={TONE[lead.label]}>{lead.label}</Badge></span>
                    <span className="block truncate text-xs text-gray-500">{[deal.product, deal.quantity].filter(Boolean).join(" · ") || deal.email}</span>
                  </button>
                  {open === deal.id && (
                    <div className="flex flex-col gap-2 border-t border-gray-100 pt-2 text-xs text-gray-700">
                      <p className="break-all">{deal.email}{deal.whatsapp ? ` · ${deal.whatsapp}` : ""}</p>
                      {deal.message && <p className="whitespace-pre-wrap">{deal.message}</p>}
                      {owner && <Link href={`/admin/deals/${deal.id}`} className="font-semibold underline">Compare supplier prices</Link>}
                      <ReplyDraft kind="quote" id={deal.id} />
                    </div>
                  )}
                  <select aria-label={`Move ${deal.name}`} className={inputClass} value={deal.status} disabled={isPending} onChange={(e) => { const next = e.target.value as QuoteRequest["status"]; startTransition(async () => { await moveDeal(deal.id, next); router.refresh(); }); }}>
                    {COLUMNS.map((c) => <option key={c.status} value={c.status}>{c.label}</option>)}
                  </select>
                </Card>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
