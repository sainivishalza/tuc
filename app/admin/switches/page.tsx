import { requireAdminPage } from "@/lib/adminAuth";
import { getFlags } from "@/lib/flagStore";
import AdminShell from "@/components/admin/AdminShell";
import SwitchesPanel from "@/components/admin/SwitchesPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function Page() {
  await requireAdminPage();
  return (
    <AdminShell current="/admin/switches">
      <PageHeader title="Switches" subtitle="These features write to people or post outside. Each one is off until you switch it on here." />
      <SwitchesPanel flags={await getFlags()} />
    </AdminShell>
  );
}
