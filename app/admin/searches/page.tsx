import { requireAdminPage } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import AdminShell from "@/components/admin/AdminShell";
import { Badge, Card, EmptyState, PageHeader, formatReceivedDate } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function SearchesPage() {
  await requireAdminPage();
  const { data } = await getSupabaseAdminClient().from("search_terms").select("*").order("times", { ascending: false }).limit(100);
  const rows = (data ?? []) as { term: string; times: number; results: number; last_at: string }[];

  return (
    <AdminShell current="/admin/searches">
      <PageHeader title="Searches" subtitle="What visitors look for in Products. Nothing found means something to source." />
      {rows.length === 0 && <EmptyState>No searches recorded yet.</EmptyState>}
      <div className="flex max-w-2xl flex-col gap-2">
        {rows.map((r) => (
          <Card key={r.term} className="flex flex-wrap items-center justify-between gap-2 p-4">
            <p className="break-all text-sm font-semibold text-gray-900">{r.term}</p>
            <p className="text-xs text-gray-500">{r.times}× · {formatReceivedDate(r.last_at)} {r.results === 0 ? <Badge tone="warning">Nothing found</Badge> : `· ${r.results} shown`}</p>
          </Card>
        ))}
      </div>
    </AdminShell>
  );
}
