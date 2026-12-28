import { requireAdminPage } from "@/lib/adminAuth";
import { getSocialAdmin } from "@/lib/actions/social";
import AdminShell from "@/components/admin/AdminShell";
import SocialAgentPanel from "@/components/admin/SocialAgentPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function SocialAgentPage({ searchParams }: { searchParams: Promise<{ youtube?: string }> }) {
  await requireAdminPage();
  const [view, params] = await Promise.all([getSocialAdmin(), searchParams]);
  return (
    <AdminShell current="/admin/social">
      <PageHeader title="Social agent" subtitle="Writes daily drafts from your products and reply drafts for comments. Nothing is posted or sent until you approve it." />
      <SocialAgentPanel view={view} youtube={params.youtube === "connected" ? "connected" : params.youtube ? "failed" : null} />
    </AdminShell>
  );
}
