import { requireAdminPage } from "@/lib/adminAuth";
import { getAiProviders } from "@/lib/actions/aiProviders";
import AdminShell from "@/components/admin/AdminShell";
import AiProvidersPanel from "@/components/admin/AiProvidersPanel";
import ChatSettingsCard from "@/components/admin/ChatSettingsCard";
import { getChatAdmin } from "@/lib/actions/aiChat";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AiAdminPage() {
  await requireAdminPage();
  const [providers, chat] = await Promise.all([getAiProviders(), getChatAdmin()]);

  return (
    <AdminShell current="/admin/ai">
      <PageHeader title="AI providers" subtitle="The site asks the top service first and moves down the list when one fails or is over its limit. Keys are stored on the server and never shown again in full." />
      <AiProvidersPanel providers={providers} />
      <ChatSettingsCard enabled={chat.enabled} lines={chat.lines} />
    </AdminShell>
  );
}
