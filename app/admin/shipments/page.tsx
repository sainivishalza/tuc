import { Plus } from "lucide-react";
import { requireAdminPage } from "@/lib/adminAuth";
import { getAllShipments } from "@/lib/actions/shipments";
import { getAllCarriers } from "@/lib/actions/carriers";
import AdminShell from "@/components/admin/AdminShell";
import { Card, PageHeader, LinkButton } from "@/components/admin/ui";
import TrackingReviewPanel from "@/components/admin/TrackingReviewPanel";
import { getTrackingReviews } from "@/lib/actions/trackingReviews";
import { needsLook } from "@/lib/shipmentWatch";
import ShipmentKanban from "@/components/admin/ShipmentKanban";
import ShipmentsListView from "@/components/admin/ShipmentsListView";
import ShipmentsViewSwitcher from "@/components/admin/ShipmentsViewSwitcher";
import Link from "next/link";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function ShipmentsAdminPage() {
  await requireAdminPage();
  const [shipments, carriers, reviews] = await Promise.all([getAllShipments(), getAllCarriers(), getTrackingReviews()]);
  const automatic = new Set(carriers.filter((c) => c.api_provider === "ddu56").map((c) => c.id));
  const look = needsLook(shipments.map((s) => ({ ...s, automatic: !!s.carrier_id && automatic.has(s.carrier_id) })), new Date().getTime());
  const carrierById = new Map(carriers.map((c) => [c.id, c.name]));

  return (
    <AdminShell current="/admin/shipments" fullWidth>
      <PageHeader
        title="Order Tracking"
        subtitle={
          <>
            {shipments.length} shipment{shipments.length === 1 ? "" : "s"}. Customers track these directly
            on the site with just their tracking number —{" "}
            <Link href="/admin/carriers" className="underline">
              manage carriers here
            </Link>
            .
          </>
        }
        action={
          <LinkButton href="/admin/shipments/new">
            <Plus size={15} />
            New shipment
          </LinkButton>
        }
      />

      <TrackingReviewPanel reviews={reviews} />
      {look.length > 0 && (
        <Card className="mb-6">
          <h2 className="text-sm font-semibold text-gray-900">{look.length} shipment{look.length === 1 ? "" : "s"} to look at</h2>
          <p className="mt-1 text-sm text-gray-600">Ask the carrier about these before the customer asks you.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {look.map(({ shipment, reasons }) => (
              <li key={shipment.id} className="border-t border-gray-100 pt-2 text-sm text-gray-800">
                <Link href={`/admin/shipments/${shipment.id}`} className="font-semibold underline">{shipment.tracking_number}</Link>
                {shipment.customer_name && ` ${shipment.customer_name}`}
                <span className="block text-gray-600">{reasons.join(". ")}.</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ShipmentsViewSwitcher
        board={<ShipmentKanban shipments={shipments} />}
        list={<ShipmentsListView shipments={shipments} carrierById={carrierById} />}
      />
    </AdminShell>
  );
}
