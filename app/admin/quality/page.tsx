import { requireAdminPage } from "@/lib/adminAuth";
import AdminShell from "@/components/admin/AdminShell";
import { getWorkItems } from "@/lib/actions/work";
import QualityPanel from "@/components/admin/QualityPanel";
import { PageHeader, EmptyState } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function QualityPage() {
  await requireAdminPage();
  const { items, problem } = await getWorkItems();

  return (
    <AdminShell current="/admin/quality">
      <PageHeader title="Bugs and testing" subtitle="Write down faults, and what to test after a change." />
      {problem ? <EmptyState>{problem}</EmptyState> : <QualityPanel items={items} />}
    </AdminShell>
  );
}
