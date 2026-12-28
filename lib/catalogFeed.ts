/** Product lists in the shapes Meta (Facebook and Instagram shops, and the WhatsApp catalogue) and Google Merchant Center read,
 * plus the stock words search engines and Pinterest read from each product page. Only live, approved products with a photo
 * and a price go in. Plain functions, so they can be tested. */

export interface FeedProduct {
  id: string;
  title: string;
  description: string | null;
  image_urls: string[];
  price_tiers: { min_qty: number; price: number }[];
  price_unit: string | null;
  moq: string | null;
  lead_time: string | null;
  stock_status: "in_stock" | "made_to_order" | "out_of_stock";
  category_name?: string | null;
}

const SITE = "https://theuniquechoice.com";
export const productLink = (id: string, locale = "en") => `${SITE}/${locale}/products/${id}`;

/** The price shown for the smallest order, with its currency. Null when there is no usable price. */
export function feedPrice(p: Pick<FeedProduct, "price_tiers" | "price_unit">): { amount: number; currency: string } | null {
  const tiers = (p.price_tiers ?? []).filter((t) => Number.isFinite(t.price) && t.price > 0 && Number.isFinite(t.min_qty));
  if (!tiers.length) return null;
  const first = [...tiers].sort((a, b) => a.min_qty - b.min_qty)[0];
  // The site shows supplier prices in US dollars unless the unit names another currency.
  const named = /\b(usd|inr|eur|gbp|aed|cny|rmb|hkd|sar|kes|ngn|zar)\b/i.exec(p.price_unit ?? "")?.[1]?.toUpperCase();
  const code = named === "RMB" ? "CNY" : named ?? "USD";
  return { amount: Math.round(first.price * 100) / 100, currency: code };
}

const plain = (s: string | null | undefined, max: number) => (s ?? "").replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Days until a made-to-order product is ready, read from its lead time ("15-20 days" gives 20). 30 when unknown. */
export function leadDays(lead: string | null): number {
  const nums = (lead ?? "").match(/\d+/g)?.map(Number) ?? [];
  const most = nums.length ? Math.max(...nums) : 30;
  const weeks = /week/i.test(lead ?? "") ? 7 : 1;
  return Math.min(180, Math.max(1, most * weeks));
}

export function feedReady(p: FeedProduct): boolean {
  return p.image_urls.length > 0 && !!plain(p.title, 150) && feedPrice(p) !== null;
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Meta's catalogue file. The same catalogue feeds Facebook and Instagram shops and the WhatsApp Business catalogue. */
export function metaCatalogCsv(products: FeedProduct[]): string {
  const head = ["id", "title", "description", "availability", "condition", "price", "link", "image_link", "additional_image_link", "brand", "product_type"];
  const rows = products.filter(feedReady).map((p) => {
    const price = feedPrice(p)!;
    const availability = p.stock_status === "in_stock" ? "in stock" : p.stock_status === "made_to_order" ? "available for order" : "out of stock";
    const description = plain(p.description, 4900) || plain(p.title, 150);
    const moq = p.moq ? ` Minimum order: ${plain(p.moq, 60)}.` : "";
    return [p.id, plain(p.title, 150), `${description}${moq}`.slice(0, 5000), availability, "new", `${price.amount.toFixed(2)} ${price.currency}`, productLink(p.id), p.image_urls[0], p.image_urls.slice(1, 10).join(","), "The Unique Choice", plain(p.category_name, 750)].map(csvCell).join(",");
  });
  return [head.join(","), ...rows].join("\n") + "\n";
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** Google Merchant Center's product feed, for free listings in the Shopping tab. */
export function googleMerchantXml(products: FeedProduct[], now = Date.now()): string {
  const items = products.filter(feedReady).map((p) => {
    const price = feedPrice(p)!;
    const availability = p.stock_status === "in_stock" ? "in_stock" : p.stock_status === "made_to_order" ? "backorder" : "out_of_stock";
    const ready = p.stock_status === "made_to_order" ? `<g:availability_date>${new Date(now + leadDays(p.lead_time) * 86_400_000).toISOString().slice(0, 10)}</g:availability_date>` : "";
    const extra = p.image_urls.slice(1, 10).map((u) => `<g:additional_image_link>${xml(u)}</g:additional_image_link>`).join("");
    return `<item><g:id>${xml(p.id)}</g:id><g:title>${xml(plain(p.title, 150))}</g:title><g:description>${xml(plain(p.description, 5000) || plain(p.title, 150))}</g:description><g:link>${xml(productLink(p.id))}</g:link><g:image_link>${xml(p.image_urls[0])}</g:image_link>${extra}<g:availability>${availability}</g:availability>${ready}<g:price>${price.amount.toFixed(2)} ${price.currency}</g:price><g:condition>new</g:condition><g:identifier_exists>no</g:identifier_exists>${p.category_name ? `<g:product_type>${xml(plain(p.category_name, 750))}</g:product_type>` : ""}</item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>The Unique Choice</title><link>${SITE}</link><description>Products from The Unique Choice</description>${items.join("")}</channel></rss>\n`;
}

/** The stock state as schema.org words, which Google and Pinterest's Rich Pins read from each product page. */
export function schemaAvailability(stock: FeedProduct["stock_status"] | undefined): string {
  return stock === "out_of_stock" ? "https://schema.org/OutOfStock" : stock === "made_to_order" ? "https://schema.org/BackOrder" : "https://schema.org/InStock";
}
