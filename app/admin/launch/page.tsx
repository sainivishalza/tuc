import { requireAdminPage } from "@/lib/adminAuth";
import AdminShell from "@/components/admin/AdminShell";
import { getLaunches } from "@/lib/actions/launch";
import LaunchPanel from "@/components/admin/LaunchPanel";
import { PageHeader, EmptyState } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function LaunchPage() {
  await requireAdminPage();
  const { launches, problem } = await getLaunches();

  return (
    <AdminShell current="/admin/launch">
      <PageHeader title="Launch package" subtitle="One request, a draft from every role, for you to approve." />
      {problem ? <EmptyState>{problem}</EmptyState> : <LaunchPanel launches={launches} />}
    </AdminShell>
  );
}
