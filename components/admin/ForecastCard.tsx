import { countReasons, forecast, type ForecastDeal } from "@/lib/crm/forecast";
import { Card } from "@/components/admin/ui";

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export default function ForecastCard({ deals }: { deals: (ForecastDeal & { lost_reason: string | null })[] }) {
  const f = forecast(deals);
  const reasons = countReasons(deals);
  if (!f.open && !f.unpriced && !reasons.length) return null;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="flex flex-col gap-2">
        <h2 className="font-admin-display text-sm font-semibold text-gray-900">Money that may come in</h2>
        <p className="text-sm text-gray-700">Open quotes {money(f.open)} · likely <span className="font-semibold">{money(f.likely)}</span></p>
        {f.months.map((m) => <p key={m.month} className="flex justify-between text-sm text-gray-600"><span>{m.month ? new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "No date set"}</span><span>{money(m.likely)}</span></p>)}
        <p className="text-xs text-gray-500">A rough guide: 90% of an accepted quote, 50% when a change is asked, 30% in progress, 10% new. Sales value, not profit.{f.unpriced ? ` ${f.unpriced} open without a price are not counted.` : ""}</p>
      </Card>
      {reasons.length > 0 && (
        <Card className="flex flex-col gap-2">
          <h2 className="font-admin-display text-sm font-semibold text-gray-900">Why deals were lost</h2>
          {reasons.map(([reason, n]) => <p key={reason} className="flex justify-between text-sm text-gray-600"><span>{reason}</span><span>{n}</span></p>)}
        </Card>
      )}
    </div>
  );
}
