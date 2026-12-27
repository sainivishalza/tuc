/** Who is signed in: the owner, an active staff member, or nobody. */
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE_NAME, verifySessionToken, verifyStaffToken } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export type Viewer = { role: "owner"; name: string } | { role: "staff"; name: string } | null;

export async function getViewer(): Promise<Viewer> {
  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (verifySessionToken(token, secret)) return { role: "owner", name: "Owner" };
  const id = verifyStaffToken(token, secret);
  if (!id) return null;
  // Read every time, so switching a staff member off takes effect at once.
  const { data } = await getSupabaseAdminClient().from("admin_staff").select("name, active").eq("id", id).maybeSingle();
  return data?.active ? { role: "staff", name: String(data.name) } : null;
}

export async function requireStaffPage(): Promise<NonNullable<Viewer>> {
  const viewer = await getViewer();
  if (!viewer) redirect("/admin/login");
  return viewer;
}

export async function requireStaffAction(): Promise<void> {
  if (!(await getViewer())) throw new Error("Not authenticated");
}
