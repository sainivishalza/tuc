import { requireAdminPage } from "@/lib/adminAuth";
import { getTemplates } from "@/lib/actions/templates";
import AdminShell from "@/components/admin/AdminShell";
import TemplatesPanel from "@/components/admin/TemplatesPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function Page() {
  await requireAdminPage();
  return (
    <AdminShell current="/admin/templates">
      <PageHeader title="Saved replies" subtitle="Texts you use often. Pick one when you answer in Deals or the Inbox." />
      <TemplatesPanel templates={await getTemplates()} />
    </AdminShell>
  );
}
