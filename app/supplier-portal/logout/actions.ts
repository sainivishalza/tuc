"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SUPPLIER_COOKIE_NAME } from "@/lib/supplierAuth";
import { endSession } from "@/lib/authMarks";

export async function logout() {
  const jar = await cookies();
  await endSession(jar.get(SUPPLIER_COOKIE_NAME)?.value);
  jar.delete(SUPPLIER_COOKIE_NAME);
  redirect("/supplier-portal/login");
}
