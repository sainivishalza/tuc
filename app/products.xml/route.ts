import { getPublicProducts } from "@/lib/actions/supplierProducts";
import { productFeed } from "@/lib/feed";

export const revalidate = 3600;

export async function GET() {
  const newest = (await getPublicProducts()).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50);
  return new Response(productFeed(newest), { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
