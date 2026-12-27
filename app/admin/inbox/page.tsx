import { requireStaffPage } from "@/lib/staff";
import { getInboxSettings, getThreads } from "@/lib/actions/inbox";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import InboxPanel from "@/components/admin/InboxPanel";
import InboxSettingsCard from "@/components/admin/InboxSettingsCard";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function InboxPage() {
  const viewer = await requireStaffPage();
  const owner = viewer.role === "owner";
  const [threads, settings] = await Promise.all([getThreads(), owner ? getInboxSettings() : null]);
  const content = (
    <>
      <PageHeader title="Inbox" subtitle="Email, Facebook, Instagram and WhatsApp in one place. Nothing is sent until you press Send." />
      <InboxPanel threads={threads} />
      {settings && <InboxSettingsCard settings={settings} />}
    </>
  );

  return owner ? (
    <AdminShell current="/admin/inbox">{content}</AdminShell>
  ) : (
    <StaffShell current="/admin/inbox" name={viewer.name}>{content}</StaffShell>
  );
}
