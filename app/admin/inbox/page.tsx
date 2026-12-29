import { requireStaffPage } from "@/lib/staff";
import { getInboxSettings, getThreads } from "@/lib/actions/inbox";
import { getTicketStatuses } from "@/lib/actions/work";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import InboxPanel from "@/components/admin/InboxPanel";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function InboxPage() {
  const viewer = await requireStaffPage();
  const owner = viewer.role === "owner";
  const [threads, settings, statuses] = await Promise.all([getThreads(), owner ? getInboxSettings() : null, getTicketStatuses()]);
  const content = <InboxPanel threads={threads} settings={settings} statuses={statuses} now={new Date().getTime()} />;

  return owner ? (
    <AdminShell current="/admin/inbox" fullWidth>{content}</AdminShell>
  ) : (
    <StaffShell current="/admin/inbox" name={viewer.name}>{content}</StaffShell>
  );
}
