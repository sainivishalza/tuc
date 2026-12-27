"use server";

import { logChange } from "@/lib/adminLog";
import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { isCheck, validChecks, type CheckKey, type SupplierCheck } from "@/lib/supplierChecks";

const today = () => new Date().toISOString().slice(0, 10);

export async function getSupplierChecks(supplierId: string): Promise<SupplierCheck[]> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("supplier_checks").select("*").eq("supplier_id", supplierId);
  return (data ?? []) as SupplierCheck[];
}

/** For the public page: which checks and when, never our notes. */
export async function getSupplierPassport(supplierId: string): Promise<{ key: CheckKey; on: string }[]> {
  const { data } = await getSupabaseAdminClient().from("supplier_checks").select("check_key, checked_on, expires_on").eq("supplier_id", supplierId);
  return validChecks((data ?? []) as SupplierCheck[], today()).map((c) => ({ key: c.check_key, on: c.checked_on }));
}

export async function saveSupplierCheck(supplierId: string, key: string, input: { done: boolean; checked_on: string; expires_on: string; note: string }): Promise<{ error?: string }> {
  await requireAdminAction();
  if (!isCheck(key)) return { error: "Unknown check." };
  const table = getSupabaseAdminClient().from("supplier_checks");
  const date = /^\d{4}-\d{2}-\d{2}$/;
  if (input.done && (!date.test(input.checked_on) || input.checked_on > today())) return { error: "Give the day it was checked, not a future day." };
  if (input.expires_on && !date.test(input.expires_on)) return { error: "Check the end date." };
  const { error } = input.done
    ? await table.upsert({ supplier_id: supplierId, check_key: key, checked_on: input.checked_on, expires_on: input.expires_on || null, note: input.note.trim().slice(0, 500) })
    : await table.delete().eq("supplier_id", supplierId).eq("check_key", key);
  if (error) return { error: error.message };
  await logChange(input.done ? "Recorded a supplier check" : "Removed a supplier check", `${key}, ${supplierId}`);
  revalidatePath(`/admin/suppliers/${supplierId}`);
  revalidatePath("/[locale]/suppliers/[id]", "page");
  return {};
}
