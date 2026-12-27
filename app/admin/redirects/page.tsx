import { requireAdminPage } from "@/lib/adminAuth";
import { getRedirects } from "@/lib/actions/redirects";
import AdminShell from "@/components/admin/AdminShell";
import RedirectsPanel from "@/components/admin/RedirectsPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function RedirectsAdminPage() {
  await requireAdminPage();
  const redirects = await getRedirects();

  return (
    <AdminShell current="/admin/redirects">
      <PageHeader title="Redirects" subtitle="Send an old or broken address to a page that exists." />
      <RedirectsPanel redirects={redirects} />
    </AdminShell>
  );
}
