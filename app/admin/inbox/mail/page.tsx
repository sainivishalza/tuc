import { requireAdminPage } from "@/lib/adminAuth";
import { listMail } from "@/lib/actions/mailbox";
import AdminShell from "@/components/admin/AdminShell";
import MailboxPanel from "@/components/admin/MailboxPanel";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function MailboxPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  await requireAdminPage();
  const folder = (await searchParams).folder === "sent" ? "sent" : "drafts";
  const { mail, error } = await listMail(folder);

  return (
    <AdminShell current="/admin/inbox">
      <MailboxPanel key={folder} folder={folder} mail={mail ?? []} error={error} />
    </AdminShell>
  );
}
