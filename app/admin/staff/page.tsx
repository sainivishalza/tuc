import { requireAdminPage } from "@/lib/adminAuth";
import { getStaff } from "@/lib/actions/staff";
import AdminShell from "@/components/admin/AdminShell";
import StaffPanel from "@/components/admin/StaffPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function StaffAdminPage() {
  await requireAdminPage();
  const staff = await getStaff();

  return (
    <AdminShell current="/admin/staff">
      <PageHeader title="Staff" subtitle="Staff sign in with their email and password. They see the deals board and the inbox, nothing else." />
      <StaffPanel staff={staff} />
    </AdminShell>
  );
}
