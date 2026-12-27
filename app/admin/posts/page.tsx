import { requireAdminPage } from "@/lib/adminAuth";
import { getPosts } from "@/lib/actions/social";
import { flagOn } from "@/lib/flagStore";
import AdminShell from "@/components/admin/AdminShell";
import PostsPanel from "@/components/admin/PostsPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function PostsPage() {
  await requireAdminPage();
  const [data, isOn] = await Promise.all([getPosts(), flagOn("socialPosts")]);
  return (
    <AdminShell current="/admin/posts">
      <PageHeader title="Social posts" subtitle="Plan posts for your Facebook Page and Instagram. Each one waits for your approval." />
      <PostsPanel {...data} isOn={isOn} />
    </AdminShell>
  );
}
