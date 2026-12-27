"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PORTAL_COOKIE_NAME } from "@/lib/portalAuth";
import { endSession } from "@/lib/authMarks";

export async function logout() {
  const jar = await cookies();
  await endSession(jar.get(PORTAL_COOKIE_NAME)?.value);
  jar.delete(PORTAL_COOKIE_NAME);
  redirect("/portal/login");
}
