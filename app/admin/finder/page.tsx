import { requireAdminPage } from "@/lib/adminAuth";
import { hasSearchKey } from "@/lib/actions/finder";
import AdminShell from "@/components/admin/AdminShell";
import FinderPanel from "@/components/admin/FinderPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function FinderAdminPage() {
  await requireAdminPage();
  const hasKey = await hasSearchKey();

  return (
    <AdminShell current="/admin/finder">
      <PageHeader title="Supplier and client finder" subtitle="Searches the web, reads each company's own contact page and lists the email. You choose who to keep." />
      <FinderPanel hasKey={hasKey} />
    </AdminShell>
  );
}
