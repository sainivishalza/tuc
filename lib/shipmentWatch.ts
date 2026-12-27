/** What the tracking updates of a shipment say about its arrival, and which shipments a person should look at. Pure, so it can be tested. */
import type { ShipmentStatus } from "@/lib/supabase/types";

const ARRIVAL = /estimated arrival(?: time)?(?: is| updated to)?\s*:?\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})/i;
const BEFORE_ARRIVAL = new Set<ShipmentStatus>(["ready_to_ship", "in_transit", "delayed"]);

/** The newest arrival date given in the updates, as "2026-12-21". Null once the shipment has arrived. */
export function expectedArrival(status: ShipmentStatus, events: { event_at: string; description: string }[]): string | null {
  if (!BEFORE_ARRIVAL.has(status)) return null;
  const newest = events.filter((e) => ARRIVAL.test(e.description)).sort((a, b) => new Date(b.event_at).getTime() - new Date(a.event_at).getTime())[0];
  const m = newest?.description.match(ARRIVAL);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
}

export interface WatchedShipment {
  id: string;
  tracking_number: string;
  customer_name: string | null;
  status: ShipmentStatus;
  created_at: string;
  last_event_at: string | null;
  expected_arrival: string | null;
  /** The last check did not find its number. */
  not_found: boolean;
}

const DAY = 86_400_000;
const QUIET_DAYS = 14;

/** Shipments on the way where something looks wrong, the longest silence first. */
export function needsLook<T extends WatchedShipment>(shipments: T[], now: number): { shipment: T; reasons: string[] }[] {
  return shipments
    .filter((s) => s.status !== "delivered")
    .map((shipment) => {
      const since = shipment.last_event_at ?? shipment.created_at;
      const quiet = Math.floor((now - new Date(since).getTime()) / DAY);
      const reasons: string[] = [];
      if (quiet >= QUIET_DAYS) reasons.push(`No new update for ${quiet} days`);
      if (shipment.expected_arrival && now - new Date(shipment.expected_arrival).getTime() >= 2 * DAY) reasons.push(`Was expected on ${shipment.expected_arrival}, no arrival yet`);
      if (shipment.not_found) reasons.push("The carrier's page does not know this number");
      return { shipment, reasons, quiet };
    })
    .filter((row) => row.reasons.length)
    .sort((a, b) => b.quiet - a.quiet)
    .map(({ shipment, reasons }) => ({ shipment, reasons }));
}

export interface PastTrip {
  received: string | null;
  departed: string | null;
  arrived: string | null;
  delivered: string | null;
}

const ENOUGH_TRIPS = 3;

/** The likely delivery day: the middle time that delivered shipments took from the same point. Null without enough of them, or once that day has passed. */
export function expectedDelivery(trip: PastTrip, past: PastTrip[], now: number): string | null {
  if (trip.delivered) return null;
  for (const point of ["arrived", "departed", "received"] as const) {
    const from = trip[point];
    if (!from) continue;
    const took = past
      .flatMap((p) => (p[point] && p.delivered ? [new Date(p.delivered).getTime() - new Date(p[point]!).getTime()] : []))
      .filter((ms) => ms > 0)
      .sort((a, b) => a - b);
    if (took.length < ENOUGH_TRIPS) return null;
    const day = new Date(from).getTime() + took[Math.floor(took.length / 2)];
    return day >= now ? new Date(day).toISOString().slice(0, 10) : null;
  }
  return null;
}

export interface ReviewCandidate {
  id: string;
  tracking_number: string;
  customer_name: string | null;
  customer_email: string | null;
  status: ShipmentStatus;
  milestone_delivered_at: string | null;
  review_asked_at: string | null;
}

/** One delivered shipment per customer, and nobody who was asked or passed over before. */
export function askForReview<T extends ReviewCandidate>(shipments: T[]): T[] {
  const email = (s: T) => s.customer_email?.trim().toLowerCase() ?? "";
  const asked = new Set(shipments.filter((s) => s.review_asked_at).map(email));
  const newest = shipments.filter((s) => s.status === "delivered" && email(s) && !asked.has(email(s))).sort((a, b) => (b.milestone_delivered_at ?? "").localeCompare(a.milestone_delivered_at ?? ""));
  return newest.filter((s, i) => newest.findIndex((o) => email(o) === email(s)) === i);
}
