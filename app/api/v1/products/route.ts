import { getPublicProducts } from "@/lib/actions/supplierProducts";
import { apiList } from "@/lib/publicApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Fields are named one by one, so a new private column is never published by accident.
  return apiList(request, async () =>
    (await getPublicProducts()).map((p) => ({ id: p.id, title: p.title, description: p.description, category: p.category_name, supplier: p.supplier_company_name, images: p.image_urls, price_tiers: p.price_tiers, price_unit: p.price_unit, moq: p.moq, lead_time: p.lead_time, unit: p.unit })),
  );
}
