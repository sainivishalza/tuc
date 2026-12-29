import { requireAdminPage } from "@/lib/adminAuth";
import { getLedger } from "@/lib/actions/ledger";
import AdminShell from "@/components/admin/AdminShell";
import FinancePanel from "@/components/admin/FinancePanel";
import { PageHeader, EmptyState } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function FinancePage() {
  await requireAdminPage();
  const { entries, problem } = await getLedger();

  return (
    <AdminShell current="/admin/finance">
      <PageHeader title="Money in and out" subtitle="A record you type in. Nothing here pays or charges anyone." />
      {problem ? <EmptyState>{problem}</EmptyState> : <FinancePanel entries={entries} today={new Date().toISOString().slice(0, 10)} />}
    </AdminShell>
  );
}
