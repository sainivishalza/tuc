import { getPublicProducts } from "@/lib/actions/supplierProducts";
import { googleMerchantXml } from "@/lib/catalogFeed";
import { socialSettings } from "@/lib/socialStore";

// Read fresh, so switching sharing on or off takes effect at once. Meta and Google fetch it a few times a day.
export const dynamic = "force-dynamic";

/** The product list Google Merchant Center reads for free listings in the Shopping tab. Off until switched on in Social agent. */
export async function GET() {
  if (!(await socialSettings()).catalog_on) return new Response("Not found", { status: 404 });
  return new Response(googleMerchantXml(await getPublicProducts()), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
