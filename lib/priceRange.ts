/** What products like this usually cost on the site. Shown only from three products up, sold by the same unit. */
import { lowest, type AlertProduct } from "@/lib/alerts/match";

type Priced = Pick<AlertProduct, "id" | "category_id" | "price_tiers"> & { price_unit: string | null };

const unit = (p: Priced) => (p.price_unit ?? "").trim().toLowerCase();

export function priceRange(product: Priced, products: Priced[]): { low: number; high: number; count: number } | null {
  if (!product.category_id) return null;
  const prices = products
    .filter((p) => p.category_id === product.category_id && unit(p) === unit(product))
    .map(lowest)
    .filter((p): p is number => p !== null && p > 0)
    .sort((a, b) => a - b);
  if (prices.length < 3) return null;
  // The middle half, so that one odd price does not stretch the range.
  const at = (share: number) => prices[Math.round((prices.length - 1) * share)];
  return { low: at(0.25), high: at(0.75), count: prices.length };
}

/** Same category first, then the nearest price. */
export function similarProducts<T extends Priced>(product: T, products: T[], limit = 4): T[] {
  const price = lowest(product) ?? 0;
  return products
    .filter((p) => p.id !== product.id && product.category_id && p.category_id === product.category_id)
    .sort((a, b) => Math.abs((lowest(a) ?? 0) - price) - Math.abs((lowest(b) ?? 0) - price))
    .slice(0, limit);
}
