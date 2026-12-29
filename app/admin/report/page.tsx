import { requireAdminPage } from "@/lib/adminAuth";
import { getSalesReport } from "@/lib/actions/work";
import AdminShell from "@/components/admin/AdminShell";
import { PageHeader, Card } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function ReportPage() {
  await requireAdminPage();
  const { funnel, week, payments } = await getSalesReport();
  const steps = [
    ["Enquiries", funnel.enquiries],
    ["Contacted", funnel.contacted],
    ["Won", funnel.won],
    ["Lost", funnel.lost],
    ["Won out of all", `${funnel.conversion}%`],
    ["Value of won quotes", `$${funnel.revenue.toLocaleString("en-US", { maximumFractionDigits: 0 })}`],
  ];

  return (
    <AdminShell current="/admin/report">
      <PageHeader title="Sales report" subtitle="The funnel over all quote requests, and the last seven days against the seven before." />
      <section aria-label="Sales funnel" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {steps.map(([label, value]) => <Card key={label} className="p-4"><p className="text-xs font-semibold text-gray-500">{label}</p><p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p></Card>)}
      </section>
      <Card className="max-w-2xl">
        <h2 className="mb-2 font-admin-display text-base font-semibold text-gray-900">This week</h2>
        <table className="w-full text-sm text-gray-800">
          <thead><tr className="text-left text-xs text-gray-500"><th className="py-1">What</th><th>Last 7 days</th><th>7 days before</th></tr></thead>
          <tbody>{week.map((w) => <tr key={w.label} className="border-t border-gray-100"><td className="py-2">{w.label}</td><td className="font-semibold">{w.now}</td><td>{w.before}</td></tr>)}</tbody>
        </table>
      </Card>
      {payments && <Card className="max-w-2xl text-sm text-gray-800"><h2 className="mb-1 font-admin-display text-base font-semibold text-gray-900">Order payments</h2>Payment not recorded {payments.unpaid} · Part paid {payments.part} · Paid {payments.paid}<p className="mt-1 text-xs text-gray-500">Record a payment on the shipment&apos;s own page.</p></Card>}
    </AdminShell>
  );
}
