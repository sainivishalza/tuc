"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { moveDeal, type DealExtra } from "@/lib/actions/deals";
import ClientLink from "@/components/admin/ClientLink";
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

export default function DealsBoard({ deals, owner, extras }: { deals: QuoteRequest[]; owner: boolean; extras: Record<string, DealExtra> }) {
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
              const extra = extras[deal.id] ?? {};
              return (
                <Card key={deal.id} className="flex flex-col gap-2 p-3">
                  <button type="button" aria-expanded={open === deal.id} onClick={() => setOpen(open === deal.id ? null : deal.id)} className="text-left">
                    <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-gray-900">{deal.name}</span><Badge tone={TONE[lead.label]}>{lead.label}</Badge></span>
                    <span className="block truncate text-xs text-gray-500">{[deal.product, deal.quantity].filter(Boolean).join(" · ") || deal.email}</span>
                  </button>
                  {extra.answer && <span><Badge tone={extra.answer === "accepted" ? "success" : "warning"}>{extra.answer === "accepted" ? "Quote accepted" : "Wants a change"}</Badge></span>}
                  {open === deal.id && (
                    <div className="flex flex-col gap-2 border-t border-gray-100 pt-2 text-xs text-gray-700">
                      <p className="break-all">{deal.email}{deal.whatsapp ? ` · ${deal.whatsapp}` : ""}</p>
                      {deal.message && <p className="whitespace-pre-wrap">{deal.message}</p>}
                      {extra.note && <p className="whitespace-pre-wrap">Their answer: {extra.note}</p>}
                      {extra.referredBy && <p className="break-all">Referred by {extra.referredBy}</p>}
                      {extra.quoteLink && <ClientLink label="Quote link" url={extra.quoteLink} phone={deal.whatsapp} message={`Hello ${deal.name}, here is your quote from The Unique Choice:`} />}
                      {extra.reviewLink && <ClientLink label="Review link" url={extra.reviewLink} phone={deal.whatsapp} message={`Hello ${deal.name}, thank you for working with us. Would you leave a short review?`} />}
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
