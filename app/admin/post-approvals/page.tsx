import { requireStaffPage } from "@/lib/staff";
import { getDraftsForApproval } from "@/lib/actions/socialStaff";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import PostApprovalsPanel from "@/components/admin/PostApprovalsPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function PostApprovalsPage() {
  const viewer = await requireStaffPage();
  const { allowed, posts } = await getDraftsForApproval();
  const body = (
    <>
      <PageHeader title="Post approvals" subtitle="Approve or turn down the social media drafts. Drafts with a risky claim wait for the owner." />
      {allowed ? <PostApprovalsPanel posts={posts} /> : <p className="text-sm text-gray-700">The owner has not allowed staff to approve posts.</p>}
    </>
  );
  return viewer.role === "owner" ? <AdminShell current="/admin/posts">{body}</AdminShell> : <StaffShell current="/admin/post-approvals" name={viewer.name}>{body}</StaffShell>;
}
