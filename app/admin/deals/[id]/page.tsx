import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/staff";
import { getDeals } from "@/lib/actions/deals";
import { getOfferPage } from "@/lib/actions/offers";
import { getSamples } from "@/lib/actions/samples";
import { getRoom } from "@/lib/actions/dealRoom";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import DealDateForm from "@/components/admin/DealDateForm";
import DealRoom from "@/components/DealRoom";
import InspectionsPanel from "@/components/admin/InspectionsPanel";
import { getInspections } from "@/lib/actions/inspections";
import OffersPanel from "@/components/admin/OffersPanel";
import SamplesPanel from "@/components/admin/SamplesPanel";
import { BackLink, PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

/** Staff see the conversation. Costs, margins and samples are the owner's. */
export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireStaffPage();
  const { id } = await params;
  const room = await getRoom(id);
  if (viewer.role !== "owner") {
    const deal = (await getDeals()).find((d) => d.id === id);
    if (!deal) notFound();
    return (
      <StaffShell current="/admin/deals" name={viewer.name}>
        <PageHeader title={deal.name} subtitle={[deal.product, deal.quantity].filter(Boolean).join(" · ")} />
        <DealRoom quoteId={id} side="team" messages={room?.messages ?? []} />
      </StaffShell>
    );
  }
  const [{ quote, offers }, samples, inspections] = await Promise.all([getOfferPage(id), getSamples(id), getInspections(id)]);
  if (!quote) notFound();

  return (
    <AdminShell current="/admin/deals">
      <BackLink href="/admin/deals">Deals</BackLink>
      <PageHeader title={`Deal: ${quote.name}`} subtitle={[quote.product, quote.quantity].filter(Boolean).join(" · ")} action={<DealDateForm id={quote.id} date={quote.expected_close} />} />
      <DealRoom quoteId={quote.id} side="team" messages={room?.messages ?? []} />
      <OffersPanel quoteId={quote.id} offers={offers} quotedValue={quote.quoted_value} />
      <SamplesPanel quoteId={quote.id} samples={samples} />
      <InspectionsPanel quoteId={quote.id} inspections={inspections} />
    </AdminShell>
  );
}
