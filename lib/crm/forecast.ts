/** Money that may come in. The chances are plain rules of thumb, shown to the owner as such. */
export interface ForecastDeal {
  status: string;
  quoted_value: number | null;
  expected_close: string | null;
  answer?: "accepted" | "changes";
}

export function chance(deal: Pick<ForecastDeal, "status" | "answer">): number {
  if (deal.status !== "new" && deal.status !== "contacted") return 0;
  if (deal.answer === "accepted") return 90;
  if (deal.answer === "changes") return 50;
  return deal.status === "contacted" ? 30 : 10;
}

export function forecast(deals: ForecastDeal[]): { open: number; likely: number; months: { month: string; likely: number }[]; unpriced: number } {
  const months = new Map<string, number>();
  let open = 0;
  let likely = 0;
  let unpriced = 0;
  for (const deal of deals) {
    const percent = chance(deal);
    if (!percent) continue;
    const value = Number(deal.quoted_value ?? 0);
    if (!value) {
      unpriced++;
      continue;
    }
    open += value;
    likely += (value * percent) / 100;
    const month = deal.expected_close?.slice(0, 7) ?? "";
    months.set(month, (months.get(month) ?? 0) + (value * percent) / 100);
  }
  return { open, likely: Math.round(likely), unpriced, months: [...months].sort(([a], [b]) => (a || "9999").localeCompare(b || "9999")).map(([month, sum]) => ({ month, likely: Math.round(sum) })) };
}

export const LOST_REASONS = ["Price too high", "Bought from someone else", "Timing", "No answer", "We could not source it", "Other"] as const;

export function countReasons(deals: { status: string; lost_reason: string | null }[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const d of deals) if (d.status === "lost") counts.set(d.lost_reason || "Not given", (counts.get(d.lost_reason || "Not given") ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
