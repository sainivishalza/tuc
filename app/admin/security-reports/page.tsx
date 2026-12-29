import { requireAdminPage } from "@/lib/adminAuth";
import type { CspReportRow } from "@/lib/cspReports";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import AdminShell from "@/components/admin/AdminShell";
import { Card, EmptyState, PageHeader, formatReceivedDate } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function SecurityReportsPage() {
  await requireAdminPage();
  const { data, error } = await getSupabaseAdminClient().from("csp_reports").select("*").order("last_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as CspReportRow[];

  return (
    <AdminShell current="/admin/security-reports">
      <PageHeader title="Security reports" subtitle="What a stricter security rule would block on the public pages. Nothing is blocked today. Kinds not seen for 30 days drop off." />
      {error && <EmptyState>The reports could not be read.</EmptyState>}
      {!error && rows.length === 0 && <EmptyState>No reports. When this stays empty for some days, the stricter rule can be considered.</EmptyState>}
      <div className="flex max-w-2xl flex-col gap-2">
        {rows.map((r) => (
          <Card key={r.kind} className="p-4">
            <p className="break-all text-sm font-semibold text-gray-900">
              {r.directive}: {r.blocked || "not named"}
            </p>
            <p className="break-all text-xs text-gray-500">
              Seen in {r.times} {r.times === 1 ? "hour" : "hours"} · {formatReceivedDate(r.last_at)} · {r.page}
            </p>
          </Card>
        ))}
      </div>
    </AdminShell>
  );
}
