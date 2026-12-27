/** Which alerts have news. Pure, so it can be tested. */
export interface ProductAlert {
  id: string;
  kind: "search" | "price";
  email: string;
  locale: string;
  query: string;
  category_id: string | null;
  max_price: number | null;
  product_id: string | null;
  last_price: number | null;
  confirmed_at: string | null;
  checked_at: string;
}

export interface AlertProduct {
  id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  price_tiers: { min_qty: number; price: number }[];
  approved_at: string | null;
  created_at: string;
}

export const lowest = (p: Pick<AlertProduct, "price_tiers">): number | null => (p.price_tiers.length ? Math.min(...p.price_tiers.map((t) => t.price)) : null);

export function newMatches<T extends AlertProduct>(alert: ProductAlert, products: T[]): T[] {
  const words = alert.query.toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter((p) => {
    if ((p.approved_at ?? p.created_at) <= alert.checked_at) return false;
    if (alert.category_id && p.category_id !== alert.category_id) return false;
    const price = lowest(p);
    if (alert.max_price !== null && (price === null || price > Number(alert.max_price))) return false;
    const text = `${p.title} ${p.description ?? ""}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** The new lower price, or null when it did not fall. */
export function droppedPrice(alert: ProductAlert, product: AlertProduct | undefined): number | null {
  const price = product ? lowest(product) : null;
  return price !== null && alert.last_price !== null && price < Number(alert.last_price) ? price : null;
}
