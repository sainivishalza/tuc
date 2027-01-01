const DAY = 86_400_000;
const NEEDED = 5;

export type Trip = { destination_country: string | null; milestone_shipped_at: string | null; milestone_delivered_at: string | null };

/** Days from shipped to delivered for one country. Null until five deliveries there have both dates. */
export function daysTo(country: string, trips: Trip[]): { median: number; min: number; max: number; count: number } | null {
  const name = country.trim().toLowerCase();
  if (!name) return null;
  const days = trips
    .filter((t) => (t.destination_country ?? "").toLowerCase().includes(name) && t.milestone_shipped_at && t.milestone_delivered_at)
    .map((t) => Math.round((Date.parse(t.milestone_delivered_at!) - Date.parse(t.milestone_shipped_at!)) / DAY))
    .filter((d) => Number.isFinite(d) && d >= 0)
    .sort((a, b) => a - b);
  if (days.length < NEEDED) return null;
  const mid = Math.floor(days.length / 2);
  return { median: Math.round(days.length % 2 ? days[mid] : (days[mid - 1] + days[mid]) / 2), min: days[0], max: days[days.length - 1], count: days.length };
}
