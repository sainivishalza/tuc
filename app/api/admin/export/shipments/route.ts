import { isAdminRequest } from "@/lib/adminAuth";
import { getAllShipments } from "@/lib/actions/shipments";
import { getAllCarriers } from "@/lib/actions/carriers";
import { STATUS_LABELS } from "@/lib/shipmentStatus";
import { toCsv, csvResponse } from "@/lib/csv";

const day = (iso: string | null) => iso?.slice(0, 10) ?? "";

export async function GET() {
  if (!(await isAdminRequest())) {
    return new Response("Unauthorized", { status: 401 });
  }
  const [shipments, carriers] = await Promise.all([getAllShipments(), getAllCarriers()]);
  const carrier = new Map(carriers.map((c) => [c.id, c.name]));
  const csv = toCsv(
    shipments.map((s) => ({
      ...s,
      carrier: s.carrier_id ? carrier.get(s.carrier_id) : "",
      status: STATUS_LABELS[s.status] ?? s.status,
      received: day(s.milestone_received_at),
      departed: day(s.milestone_departed_at),
      arrived: day(s.milestone_arrived_at),
      delivered: day(s.milestone_delivered_at),
      last_update: day(s.last_event_at),
    })),
    [
      { key: "tracking_number", label: "Tracking number" },
      { key: "carrier", label: "Carrier" },
      { key: "carrier_reference_no", label: "Carrier reference" },
      { key: "customer_name", label: "Customer" },
      { key: "customer_email", label: "Email" },
      { key: "customer_reference", label: "Your reference" },
      { key: "status", label: "Status" },
      { key: "current_location", label: "Location" },
      { key: "destination_country", label: "Destination" },
      { key: "total_pieces", label: "Pieces" },
      { key: "received", label: "Received" },
      { key: "departed", label: "Departed" },
      { key: "expected_arrival", label: "Expected arrival" },
      { key: "arrived", label: "Arrived" },
      { key: "expected_delivery", label: "Likely delivery" },
      { key: "delivered", label: "Delivered" },
      { key: "last_update", label: "Last update" },
      { key: "last_event", label: "Last update text" },
    ],
  );
  // The mark at the start makes Excel read names in every script correctly.
  return csvResponse(`shipments-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${csv}`);
}
