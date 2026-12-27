/** Who is signed in: the owner, an active staff member, or nobody. */
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminSecret, isAdminRequest, issuedAt, verifyStaffToken } from "@/lib/adminAuth";
import { stillOpen } from "@/lib/authMarks";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export type Viewer = { role: "owner"; name: string } | { role: "staff"; name: string } | null;

export async function getViewer(): Promise<Viewer> {
  if (await isAdminRequest()) return { role: "owner", name: "Owner" };
  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  const id = verifyStaffToken(token, adminSecret());
  if (!token || !id || !(await stillOpen(token, `staff:${id}`, issuedAt(token)))) return null;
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
