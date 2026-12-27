import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { openClientLink } from "@/lib/openClientLink";
import { getViewer } from "@/lib/staff";
import { quoteOpened } from "@/lib/crm/hot";
import QuoteAnswer from "@/components/QuoteAnswer";
import type { QuoteRequest } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const id = await openClientLink("quote", token);
  const supabase = getSupabaseAdminClient();
  const { data } = id ? await supabase.from("quote_requests").select("*").eq("id", id).maybeSingle() : { data: null };
  const quote = data as QuoteRequest | null;
  // The team checking its own link is not a customer opening it.
  if (quote && quote.quoted_value !== null && !quote.quote_opened_at && !(await getViewer())) await quoteOpened(quote.id);
  const { data: response } = quote ? await supabase.from("quote_responses").select("answer").eq("quote_request_id", quote.id).maybeSingle() : { data: null };

  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-12">
      <p className="eyebrow accent-text text-sm">The Unique Choice</p>
      {!quote || quote.quoted_value === null ? (
        <p className="mt-6 text-sm text-muted">This link is no longer valid. Write to hello@theuniquechoice.com and we will send a new one.</p>
      ) : (
        <>
          <h1 className="font-display mt-3 text-2xl font-semibold">Your quote, {quote.name}</h1>
          <dl className="glass-strong mt-6 grid gap-3 rounded-2xl p-5 text-sm">
            {(quote.items?.length ? quote.items.map((i) => [i.product, i.quantity || ""]) : [[quote.product || "Sourcing service", quote.quantity || ""]]).map(([product, quantity], n) => (
              <div key={n} className="flex justify-between gap-4"><dt>{product}</dt><dd className="text-muted">{quantity}</dd></div>
            ))}
            <div className="flex justify-between gap-4 border-t border-border pt-3 text-lg font-semibold"><dt>Total</dt><dd>${Number(quote.quoted_value).toLocaleString("en-US", { minimumFractionDigits: 2 })}</dd></div>
          </dl>
          <p className="mt-3 text-sm"><a className="underline" href={`/quote/${token}/pdf`}>Download as PDF</a></p>
          <QuoteAnswer token={token} answered={(response?.answer as string | undefined) ?? null} />
        </>
      )}
    </main>
  );
}
