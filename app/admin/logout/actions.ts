"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE_NAME } from "@/lib/adminAuth";
import { endSession } from "@/lib/authMarks";

export async function logout() {
  const jar = await cookies();
  await endSession(jar.get(ADMIN_COOKIE_NAME)?.value);
  jar.delete(ADMIN_COOKIE_NAME);
  redirect("/admin/login");
}
