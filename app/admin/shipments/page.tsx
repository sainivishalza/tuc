import { Plus } from "lucide-react";
import { requireAdminPage } from "@/lib/adminAuth";
import { getAllShipments } from "@/lib/actions/shipments";
import { getAllCarriers } from "@/lib/actions/carriers";
import AdminShell from "@/components/admin/AdminShell";
import { Card, ExportCsvLink, PageHeader, LinkButton } from "@/components/admin/ui";
import TrackingReviewPanel from "@/components/admin/TrackingReviewPanel";
import { getTrackingReviews } from "@/lib/actions/trackingReviews";
import TrackingCheckPanel from "@/components/admin/TrackingCheckPanel";
import ReviewLinksPanel from "@/components/admin/ReviewLinksPanel";
import { getReviewLinks } from "@/lib/actions/shipmentReviews";
import { reviewLinksLine } from "@/lib/reviewLinks";
import ReviewRequestPanel from "@/components/admin/ReviewRequestPanel";
import { getTrackingChecks } from "@/lib/actions/trackingChecks";
import { checkWarning } from "@/lib/ddu56/check";
import { askForReview, needsLook } from "@/lib/shipmentWatch";
import ShipmentKanban from "@/components/admin/ShipmentKanban";
import ShipmentsListView from "@/components/admin/ShipmentsListView";
import ShipmentsViewSwitcher from "@/components/admin/ShipmentsViewSwitcher";
import Link from "next/link";
import { socialSettings } from "@/lib/socialStore";

const PHOTO_LINE = "If you can, reply with a photo of your order. With your permission, we may share it on our social media pages.";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function ShipmentsAdminPage() {
  await requireAdminPage();
  const [shipments, carriers, reviews, checks, social, reviewLinks] = await Promise.all([getAllShipments(), getAllCarriers(), getTrackingReviews(), getTrackingChecks(), socialSettings(), getReviewLinks()]);
  const now = new Date().getTime();
  const missing = new Set(checks.find((c) => c.kind !== "paste" && c.finished_at)?.missing);
  const look = needsLook(shipments.map((s) => ({ ...s, not_found: missing.has(s.tracking_number) })), now);
  const reviewRows = askForReview(shipments).map(({ id, tracking_number, customer_name, customer_email }) => ({ id, tracking_number, customer_name, customer_email }));
  const carrierById = new Map(carriers.map((c) => [c.id, c.name]));

  return (
    <AdminShell current="/admin/shipments" fullWidth>
      <PageHeader
        title="Order tracking"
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
          <div className="flex flex-wrap gap-2">
            <ExportCsvLink href="/api/admin/export/shipments" />
            <LinkButton href="/admin/shipments/new">
              <Plus size={15} />
              New shipment
            </LinkButton>
          </div>
        }
      />

      {carriers.some((c) => c.api_provider === "ddu56") && <TrackingCheckPanel checks={checks} warning={checkWarning(checks, now)} />}
      <TrackingReviewPanel reviews={reviews} />
      {look.length > 0 && (
        <Card>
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

      <ReviewRequestPanel rows={reviewRows} photoLine={[social.photo_request_on ? social.photo_request_text.trim() || PHOTO_LINE : "", reviewLinksLine(reviewLinks.google, reviewLinks.trustpilot)].filter(Boolean).join("\n\n")} />
      <ReviewLinksPanel initial={reviewLinks} />

      <ShipmentsViewSwitcher
        board={<ShipmentKanban shipments={shipments} />}
        list={<ShipmentsListView shipments={shipments} carrierById={carrierById} />}
      />
    </AdminShell>
  );
}
