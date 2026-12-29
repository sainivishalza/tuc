import { requireAdminPage } from "@/lib/adminAuth";
import { getFaqs } from "@/lib/actions/work";
import { locales } from "@/lib/i18n";
import AdminShell from "@/components/admin/AdminShell";
import FaqPanel from "@/components/admin/FaqPanel";
import { PageHeader, EmptyState } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function FaqPage() {
  await requireAdminPage();
  const { faqs, problem } = await getFaqs();

  return (
    <AdminShell current="/admin/faq">
      <PageHeader title="Home page questions" subtitle="Your own questions and answers, per language." />
      {problem ? <EmptyState>{problem}</EmptyState> : <FaqPanel faqs={faqs} languages={[...locales]} />}
    </AdminShell>
  );
}
