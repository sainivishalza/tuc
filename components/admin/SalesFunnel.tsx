import Link from "next/link";
import { getSalesReport } from "@/lib/actions/work";
import { Card } from "@/components/admin/ui";

/** Enquiry, contacted, won, as a strip on the dashboard. */
export default async function SalesFunnel() {
  const { funnel } = await getSalesReport();
  const widest = Math.max(funnel.enquiries, 1);
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-admin-display text-base font-semibold text-gray-900">Sales funnel</h2>
        <Link href="/admin/report" className="text-sm underline">Weekly report</Link>
      </div>
      {[["Enquiries", funnel.enquiries], ["Contacted", funnel.contacted], ["Won", funnel.won]].map(([label, value]) => (
        <div key={label} className="mb-2 flex items-center gap-3 text-sm text-gray-700">
          <span className="w-24 shrink-0">{label}</span>
          <div className="h-3 flex-1 rounded-full bg-gray-100"><div className="h-3 rounded-full bg-accent" style={{ width: `${(Number(value) / widest) * 100}%` }} /></div>
          <span className="w-10 shrink-0 text-right font-semibold">{value}</span>
        </div>
      ))}
      <p className="text-xs text-gray-500">Won {funnel.conversion}% of all enquiries.</p>
    </Card>
  );
}
