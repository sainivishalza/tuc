import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { openClientLink } from "@/lib/openClientLink";
import { buildInvoicePdf } from "@/lib/pdfDocuments";
import type { QuoteRequest } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const id = await openClientLink("quote", (await params).token);
  const { data } = id ? await getSupabaseAdminClient().from("quote_requests").select("*").eq("id", id).maybeSingle() : { data: null };
  const quote = data as QuoteRequest | null;
  if (!quote || quote.quoted_value === null) return new Response("This link is no longer valid.", { status: 404 });
  const pdf = await buildInvoicePdf(quote, "Quotation");
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="quotation-${quote.id.slice(0, 8)}.pdf"`, "Cache-Control": "no-store" } });
}
