"use server";

import { logChange } from "@/lib/adminLog";
import { revalidatePath } from "next/cache";
import { requireAdminAction } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { hashPassword } from "@/lib/password";
import { newSecret } from "@/lib/totp";
import { seal } from "@/lib/secretBox";
import { endAllSessions } from "@/lib/authMarks";
import { validEmail } from "@/lib/ai/lead";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

export async function getStaff(): Promise<StaffMember[]> {
  await requireAdminAction();
  const { data } = await getSupabaseAdminClient().from("admin_staff").select("id, name, email, active").order("created_at");
  return (data ?? []) as StaffMember[];
}

export async function addStaff(name: string, email: string, password: string): Promise<{ error?: string; setupKey?: string }> {
  await requireAdminAction();
  const clean = email.trim().toLowerCase();
  if (!name.trim() || !validEmail(clean)) return { error: "Give a name and an email address." };
  if (password.length < 10) return { error: "The password needs at least 10 characters." };
  const setupKey = newSecret();
  const { error } = await getSupabaseAdminClient().from("admin_staff").insert({ name: name.trim(), email: clean, password_hash: hashPassword(password), totp_secret: seal(setupKey) });
  if (error) return { error: error.code === "23505" ? "This email is already on the list." : error.message };
  await logChange("Added a staff member", email);
  revalidatePath("/admin/staff");
  // Shown once, for the staff member's authenticator app.
  return { setupKey };
}

export async function setStaffActive(id: string, active: boolean): Promise<void> {
  await requireAdminAction();
  await getSupabaseAdminClient().from("admin_staff").update({ active }).eq("id", id);
  if (!active) await endAllSessions(`staff:${id}`);
  await logChange(active ? "Let a staff member in" : "Shut a staff member out", id);
  revalidatePath("/admin/staff");
}
