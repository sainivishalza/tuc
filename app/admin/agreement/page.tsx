import { requireAdminPage } from "@/lib/adminAuth";
import { getAgreementAdmin } from "@/lib/actions/supplierTrust";
import AdminShell from "@/components/admin/AdminShell";
import AgreementPanel from "@/components/admin/AgreementPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AgreementPage() {
  await requireAdminPage();
  return (
    <AdminShell current="/admin/agreement">
      <PageHeader title="Supplier agreement" subtitle="The text suppliers sign online, and who has signed." />
      <AgreementPanel {...await getAgreementAdmin()} />
    </AdminShell>
  );
}
