import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/adminAuth";
import { getShipmentById, getShipmentEvents, getShipmentCustomers } from "@/lib/actions/shipments";
import { getAllCarriers } from "@/lib/actions/carriers";
import PaymentStatus from "@/components/admin/PaymentStatus";
import { getPaymentStatus } from "@/lib/actions/work";
import ShipmentForm from "@/components/admin/ShipmentForm";
import AdminShell from "@/components/admin/AdminShell";
import { BackLink, PageHeader, Card } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function EditShipmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const [shipment, carriers, customers] = await Promise.all([
    getShipmentById(id),
    getAllCarriers(),
    getShipmentCustomers(),
  ]);

  if (!shipment) notFound();

  const events = await getShipmentEvents(id);
  const payment = await getPaymentStatus(id);

  return (
    <AdminShell current="/admin/shipments">
      <BackLink href="/admin/shipments">Shipment Tracking</BackLink>
      <PageHeader title="Edit shipment" />

      {payment && <PaymentStatus shipmentId={shipment.id} status={payment} />}

      <Card className="max-w-2xl">
        <ShipmentForm
          shipmentId={shipment.id}
          initial={shipment}
          carriers={carriers}
          customers={customers}
          initialEvents={events}
        />
      </Card>
    </AdminShell>
  );
}
