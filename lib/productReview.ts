import type { SupplierProduct } from "@/lib/supabase/types";

/** Rows from before this column existed count as approved. */
export const isApproved = (p: Pick<SupplierProduct, "review_status">): boolean => (p.review_status ?? "approved") === "approved";

type Shown = Pick<SupplierProduct, "title" | "description" | "image_urls">;

/** New words or photos need a new look; a changed price or stock does not. */
export function reviewAfterEdit(before: Shown & Pick<SupplierProduct, "review_status">, after: Shown): SupplierProduct["review_status"] {
  const same = before.title === after.title && (before.description ?? null) === after.description && JSON.stringify(before.image_urls) === JSON.stringify(after.image_urls);
  return same ? before.review_status : "pending";
}
