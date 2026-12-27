import type { SupplierProduct } from "@/lib/supabase/types";

/** Rows from before this column existed count as approved. */
export const isApproved = (p: Pick<SupplierProduct, "review_status">): boolean => (p.review_status ?? "approved") === "approved";

/** Everything a supplier writes or uploads that a visitor reads. Prices, sample price and stock change often and need no new look. */
const WORDS = ["title", "description", "price_unit", "moq", "lead_time", "unit", "customization_notes", "port_of_shipment"] as const;

type Shown = Partial<Pick<SupplierProduct, (typeof WORDS)[number]>> & Pick<SupplierProduct, "image_urls">;

/** New words or photos need a new look; a changed price or stock does not. */
export function reviewAfterEdit(before: Shown & Pick<SupplierProduct, "review_status">, after: Shown): SupplierProduct["review_status"] {
  const same = WORDS.every((key) => (before[key] || null) === (after[key] || null)) && JSON.stringify(before.image_urls) === JSON.stringify(after.image_urls);
  return same ? before.review_status : "pending";
}
