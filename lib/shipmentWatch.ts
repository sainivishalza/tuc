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
  last_api_sync_at: string | null;
  /** The carrier's updates come in by themselves. */
  automatic: boolean;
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
      // Checked every three hours, so a day without a check means the number was not found.
      if (shipment.automatic && now - new Date(shipment.last_api_sync_at ?? shipment.created_at).getTime() >= DAY) reasons.push("The carrier's page does not know this number");
      return { shipment, reasons, quiet };
    })
    .filter((row) => row.reasons.length)
    .sort((a, b) => b.quiet - a.quiet)
    .map(({ shipment, reasons }) => ({ shipment, reasons }));
}
