export const SAMPLE_STEPS = ["requested", "being_made", "sent", "received", "approved", "rejected"] as const;
export type SampleStatus = (typeof SAMPLE_STEPS)[number];

export const SAMPLE_LABELS: Record<SampleStatus, string> = {
  requested: "Requested",
  being_made: "Being made",
  sent: "On its way",
  received: "Received",
  approved: "Approved",
  rejected: "Needs changes",
};

export interface SampleOrder {
  id: string;
  quote_request_id: string;
  product: string;
  supplier_name: string;
  status: SampleStatus;
  tracking_number: string;
  cost: number | null;
  note: string;
  created_at: string;
  updated_at: string;
}

/** What the customer may see: never the supplier, the cost or our note. */
export type PublicSample = Pick<SampleOrder, "id" | "product" | "status" | "tracking_number" | "updated_at">;
export const publicSample = (s: SampleOrder): PublicSample => ({ id: s.id, product: s.product, status: s.status, tracking_number: s.tracking_number, updated_at: s.updated_at });
