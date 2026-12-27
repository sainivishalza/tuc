import { requireAdminPage } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import AdminShell from "@/components/admin/AdminShell";
import { Card, EmptyState, PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function ChangesPage() {
  await requireAdminPage();
  const { data } = await getSupabaseAdminClient().from("admin_log").select("*").order("created_at", { ascending: false }).limit(200);
  return (
    <AdminShell current="/admin/changes">
      <PageHeader title="Changes" subtitle="Who changed what in the admin, the latest 200. Times are UTC." />
      {!data?.length ? <EmptyState>No changes noted yet.</EmptyState> : (
        <Card className="flex flex-col divide-y divide-gray-100">
          {data.map((row) => (
            <div key={row.id} className="py-2 text-sm">
              <p className="text-gray-900"><span className="font-semibold">{row.who}</span> · {row.action}</p>
              <p className="break-words text-xs text-gray-500">{new Date(row.created_at).toISOString().slice(0, 16).replace("T", " ")}{row.detail ? ` · ${row.detail}` : ""}</p>
            </div>
          ))}
        </Card>
      )}
    </AdminShell>
  );
}
