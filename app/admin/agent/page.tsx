import { requireAdminPage } from "@/lib/adminAuth";
import { getAgentAdmin } from "@/lib/actions/agent";
import AdminShell from "@/components/admin/AdminShell";
import AgentPanel from "@/components/admin/AgentPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AgentAdminPage() {
  await requireAdminPage();
  const { enabled, searches, items } = await getAgentAdmin();

  return (
    <AdminShell current="/admin/agent">
      <PageHeader title="AI agent" subtitle="Works through new requests and your searches using the AI providers, then waits for your yes." />
      <AgentPanel enabled={enabled} searches={searches} items={items} />
    </AdminShell>
  );
}
