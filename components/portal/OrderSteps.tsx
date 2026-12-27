import type { Shipment } from "@/lib/supabase/types";

const STEPS: [keyof Shipment, string][] = [
  ["milestone_deposit_paid_at", "Deposit paid"],
  ["milestone_sample_approved_at", "Sample approved"],
  ["milestone_production_started_at", "Production started"],
  ["milestone_qc_passed_at", "Quality check passed"],
  ["milestone_ready_to_ship_at", "Ready to ship"],
  ["milestone_shipped_at", "Shipped"],
  ["milestone_arrived_at", "Arrived"],
  ["milestone_delivered_at", "Delivered"],
];

/** Where an order stands. Nothing is shown until our team has recorded a first step. */
export default function OrderSteps({ shipment }: { shipment: Shipment }) {
  const done = STEPS.filter(([key]) => shipment[key]);
  if (!done.length) return null;
  const last = STEPS.findLastIndex(([key]) => shipment[key]);
  const next = STEPS[last + 1];
  return (
    <ol className="mt-4 flex w-full flex-wrap gap-x-5 gap-y-2 border-t border-border pt-4 text-xs">
      {done.map(([key, label]) => (
        <li key={key}><span className="font-semibold">✓ {label}</span> <span className="text-muted">{new Date(String(shipment[key])).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></li>
      ))}
      {next && <li className="text-muted">Next: {next[1]}</li>}
    </ol>
  );
}
