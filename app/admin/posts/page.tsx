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
      <PageHeader title="Social posts" subtitle="Posts for Facebook, Instagram, YouTube, Pinterest, TikTok and LinkedIn. Each one waits for your approval, and goes only to the places switched on in Social agent." />
      <PostsPanel {...data} isOn={isOn} />
    </AdminShell>
  );
}
