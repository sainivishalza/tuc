import { getPublicProducts } from "@/lib/actions/supplierProducts";
import { metaCatalogCsv } from "@/lib/catalogFeed";
import { socialSettings } from "@/lib/socialStore";

// Read fresh, so switching sharing on or off takes effect at once. Meta and Google fetch it a few times a day.
export const dynamic = "force-dynamic";

/** The product list Meta reads for the Facebook and Instagram shops and the WhatsApp catalogue. Off until switched on in Social agent. */
export async function GET() {
  if (!(await socialSettings()).catalog_on) return new Response("Not found", { status: 404 });
  return new Response(metaCatalogCsv(await getPublicProducts()), { headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
