"use server";

import { revalidatePath } from "next/cache";
import { getViewer, requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { logChange } from "@/lib/adminLog";
import { approvalProblem, readPost, type SocialPost } from "@/lib/social";
import { socialSettings } from "@/lib/socialStore";

/** Drafts waiting for approval, for a staff member the owner allowed to approve. */
export async function getDraftsForApproval(): Promise<{ allowed: boolean; posts: SocialPost[] }> {
  await requireStaffAction();
  const viewer = await getViewer();
  const settings = await socialSettings();
  const allowed = viewer?.role === "owner" || settings.staff_can_approve;
  if (!allowed) return { allowed, posts: [] };
  const { data } = await getSupabaseAdminClient().from("social_posts").select("*").eq("status", "draft").order("post_at").limit(50);
  return { allowed, posts: (data ?? []).map(readPost) };
}

/** A staff member approves or turns down one draft. Drafts with a risky claim stay for the owner. */
export async function staffDecide(id: string, approve: boolean, reason = ""): Promise<{ message: string }> {
  await requireStaffAction();
  const viewer = await getViewer();
  const settings = await socialSettings();
  if (viewer?.role !== "owner" && !settings.staff_can_approve) return { message: "The owner has not allowed staff to approve posts." };
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_posts").select("*").eq("id", id).maybeSingle();
  if (!data) return { message: "Not found." };
  const post = readPost(data);
  if (post.status !== "draft") return { message: "This post is no longer a draft." };
  if (approve && post.risk) return { message: `This draft has ${post.risk}, so only the owner can approve it.` };
  const problem = approve ? approvalProblem(post) : null;
  if (problem) return { message: `Cannot approve it as it is: ${problem} The owner can change it in Social posts.` };
  const { data: changed } = await supabase.from("social_posts").update(approve ? { status: "approved", problem: "" } : { status: "rejected", reject_reason: reason.trim().slice(0, 300) }).eq("id", id).eq("status", "draft").select("id");
  if (!changed?.length) return { message: "This post has already changed." };
  await logChange(approve ? `${viewer?.name ?? "Staff"} approved a social post` : `${viewer?.name ?? "Staff"} turned down a social post`, post.body.slice(0, 80));
  revalidatePath("/admin/post-approvals");
  revalidatePath("/admin/posts");
  return { message: approve ? "Approved. It goes out at its planned time." : "Turned down." };
}
