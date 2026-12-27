import { requireAdminPage } from "@/lib/adminAuth";
import { getTwoStep } from "@/lib/actions/twoStep";
import AdminShell from "@/components/admin/AdminShell";
import TwoStepPanel from "@/components/admin/TwoStepPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function SecurityAdminPage() {
  await requireAdminPage();
  const on = await getTwoStep();

  return (
    <AdminShell current="/admin/security">
      <PageHeader title="Login security" subtitle="A second step for signing in to this panel." />
      <TwoStepPanel on={on} />
    </AdminShell>
  );
}
