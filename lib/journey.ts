/** One order, start to finish: the production steps, the shipment steps and customs, in the order they happen. */

export const PRODUCTION_STAGES = [
  ["milestone_deposit_paid_at", "depositPaid"],
  ["milestone_sample_approved_at", "sampleApproved"],
  ["milestone_production_started_at", "productionStarted"],
  ["milestone_qc_passed_at", "qcPassed"],
  ["milestone_ready_to_ship_at", "readyToShip"],
] as const;

export const SHIPPING_STAGES = [
  ["milestone_received_at", "received"],
  ["milestone_shipped_at", "shipped"],
  ["milestone_departed_at", "departed"],
  ["milestone_arrived_at", "arrived"],
  ["milestone_out_for_delivery_at", "outForDelivery"],
  ["milestone_delivered_at", "delivered"],
] as const;

export type StageKey = (typeof PRODUCTION_STAGES)[number][1] | (typeof SHIPPING_STAGES)[number][1] | "customs";

export interface Stage {
  key: StageKey;
  /** When our team recorded it; null when not recorded. Customs has no date of its own. */
  date: string | null;
  done: boolean;
  current: boolean;
}

type Milestones = { status: string } & Record<string, unknown>;

/**
 * A step counts as done when it, or any later step, has been recorded. Customs comes between Arrived and
 * Out for delivery: it is the current step while the status says so, and done once delivery has started.
 * Nothing is dated that nobody recorded.
 */
export function journey(shipment: Milestones): { stages: Stage[]; percent: number; started: boolean } {
  const date = (field: string) => (typeof shipment[field] === "string" ? (shipment[field] as string) : null);
  const list: { key: StageKey; date: string | null }[] = [
    ...PRODUCTION_STAGES.map(([f, key]) => ({ key, date: date(f) })),
    ...SHIPPING_STAGES.map(([f, key]) => ({ key, date: date(f) })),
  ];
  const customsAt = list.findIndex((s) => s.key === "outForDelivery");
  list.splice(customsAt, 0, { key: "customs", date: null });

  const inCustoms = shipment.status === "customs_clearance" || shipment.status === "customs_inspection";
  let last = list.reduce((found, s, i) => (s.date ? i : found), -1);
  if (inCustoms && last < customsAt) last = customsAt;
  if (shipment.status === "delivered") last = list.length - 1;

  const stages = list.map((s, i) => ({
    ...s,
    done: i < last || (i === last && !(inCustoms && i === customsAt)),
    current: i === last && shipment.status !== "delivered",
  }));
  return { stages, percent: Math.round((stages.filter((s) => s.done).length / stages.length) * 100), started: last >= 0 };
}

/** Steps dated earlier than a step that comes before them, so the team can spot a typing slip. */
export function datesOutOfOrder(values: Partial<Record<string, string>>): { key: StageKey; after: StageKey }[] {
  const wrong: { key: StageKey; after: StageKey }[] = [];
  let latest: { key: StageKey; value: string } | null = null;
  for (const [field, key] of [...PRODUCTION_STAGES, ...SHIPPING_STAGES]) {
    const value = values[field];
    if (!value) continue;
    if (latest && value < latest.value) wrong.push({ key, after: latest.key });
    else latest = { key, value };
  }
  return wrong;
}
