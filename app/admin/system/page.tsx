import { requireAdminPage } from "@/lib/adminAuth";
import { getSystemState } from "@/lib/actions/system";
import AdminShell from "@/components/admin/AdminShell";
import IndexNowCard from "@/components/admin/IndexNowCard";
import CronHealthCard from "@/components/admin/CronHealthCard";
import IntegrationsStatusCard from "@/components/admin/IntegrationsStatusCard";
import { PageHeader, Card, EmptyState, DownloadLink, formatReceivedDate } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function SystemAdminPage() {
  await requireAdminPage();
  const { lastBackup, backupStale, errors } = await getSystemState();

  return (
    <AdminShell current="/admin/system">
      <PageHeader title="System" subtitle="Backup, scheduled jobs, connections and errors." />
      <Card className="flex flex-col gap-2">
        <h3 className="font-admin-display text-sm font-semibold text-gray-900">Backup</h3>
        <p className={`text-sm ${backupStale ? "text-amber-700" : "text-gray-600"}`}>
          {lastBackup ? `Last copy taken ${formatReceivedDate(lastBackup)}.` : "No copy has been taken yet."} {backupStale && "Take one now and keep it somewhere safe."}
        </p>
        <p className="text-xs text-gray-500">The first file holds the tables, without passwords or keys. The second holds the uploaded photos and documents; keep it private.</p>
        <div className="flex flex-wrap gap-2"><DownloadLink href="/api/admin/backup" label="Download backup" /><DownloadLink href="/api/admin/backup?stored=latest" label="Download last automatic copy" /><DownloadLink href="/api/admin/backup/files" label="Download uploaded files" /></div>
      </Card>
      <IndexNowCard />
      <CronHealthCard />
      <IntegrationsStatusCard />
      <Card className="flex flex-col gap-2">
        <h3 className="font-admin-display text-sm font-semibold text-gray-900">Latest errors</h3>
        {errors.length === 0 ? (
          <EmptyState>No errors recorded.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2 text-xs">
            {errors.map((e) => (
              <li key={e.id} className="border-b border-gray-100 pb-2 last:border-0">
                <p className="font-semibold text-gray-900">{e.path} · <span className="font-normal text-gray-500">{formatReceivedDate(e.created_at)}</span></p>
                <p className="break-all text-gray-600">{e.message}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminShell>
  );
}
