import type { SupplierProduct } from "@/lib/supabase/types";

type Facts = Pick<SupplierProduct, "title" | "description" | "image_urls" | "price_tiers" | "price_unit" | "moq" | "lead_time" | "category_id" | "port_of_shipment">;

const PARTS: [string, number, (p: Facts) => boolean][] = [
  ["Add at least 3 photos", 25, (p) => p.image_urls.length >= 3],
  ["Write a longer description (80 letters or more)", 20, (p) => (p.description?.trim().length ?? 0) >= 80],
  ["Give a price", 15, (p) => p.price_tiers.length > 0],
  ["Say what the price is for, such as piece or box", 5, (p) => !!p.price_unit],
  ["Choose a category", 10, (p) => !!p.category_id],
  ["Give the minimum order", 10, (p) => !!p.moq],
  ["Give the lead time", 10, (p) => !!p.lead_time],
  ["Name the port of shipment", 5, (p) => !!p.port_of_shipment],
];

export function productQuality(p: Facts): { percent: number; missing: string[] } {
  const missing = PARTS.filter(([, , ok]) => !ok(p));
  return { percent: 100 - missing.reduce((sum, [, points]) => sum + points, 0), missing: missing.map(([text]) => text) };
}
