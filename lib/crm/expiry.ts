/** Makes a task when a supplier's check ends within 30 days. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { CHECKS, endingChecks, isCheck, type SupplierCheck } from "@/lib/supplierChecks";

export async function noteEndingChecks(): Promise<number> {
  const supabase = getSupabaseAdminClient();
  const [{ data: checks }, { data: suppliers }, { data: tasks }] = await Promise.all([
    supabase.from("supplier_checks").select("*").not("expires_on", "is", null),
    supabase.from("suppliers").select("id, company_name"),
    supabase.from("tasks").select("title").eq("source", "expiry"),
  ]);
  const names = new Map((suppliers ?? []).map((s) => [s.id, String(s.company_name)]));
  const known = new Set((tasks ?? []).map((t) => String(t.title)));
  const rows = endingChecks((checks ?? []) as SupplierCheck[], new Date().toISOString().slice(0, 10))
    .filter((c) => isCheck(c.check_key))
    .map((c) => ({ title: `${names.get(c.supplier_id) ?? "Supplier"}: "${CHECKS[c.check_key].en}" ends ${c.expires_on}`.slice(0, 200), link: `/admin/suppliers/${c.supplier_id}`, source: "expiry", due_on: c.expires_on }))
    .filter((t) => !known.has(t.title));
  if (rows.length) await supabase.from("tasks").insert(rows);
  return rows.length;
}
