/** Not a server action on purpose: it writes for any supplier id, so only our own checked code may call it. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

/** Replace-all sync, same simple pattern as a gallery's keep/add list —
 * this is what actually makes the category-match supplier-notification
 * email (in sourcingRequests.ts, around "justApproved") and the
 * supplier/admin matching UI below mean anything; supplier_categories
 * had no write path at all before this, so every category match query
 * against it was silently finding zero rows. */
export async function syncSupplierCategories(supplierId: string, categoryIds: string[]): Promise<void> {
  const supabase = getSupabaseAdminClient();
  await supabase.from("supplier_categories").delete().eq("supplier_id", supplierId);
  const unique = Array.from(new Set(categoryIds.filter(Boolean)));
  if (unique.length > 0) {
    await supabase.from("supplier_categories").insert(unique.map((category_id) => ({ supplier_id: supplierId, category_id })));
  }
}
