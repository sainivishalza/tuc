import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/adminAuth";
import { getOfferPage } from "@/lib/actions/offers";
import AdminShell from "@/components/admin/AdminShell";
import OffersPanel from "@/components/admin/OffersPanel";
import SamplesPanel from "@/components/admin/SamplesPanel";
import { getSamples } from "@/lib/actions/samples";
import { BackLink, PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

/** Owner only: costs and margins are not for staff. */
export default async function DealPricesPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const [{ quote, offers }, samples] = await Promise.all([getOfferPage(id), getSamples(id)]);
  if (!quote) notFound();

  return (
    <AdminShell current="/admin/deals">
      <BackLink href="/admin/deals">Deals</BackLink>
      <PageHeader title={`Deal: ${quote.name}`} subtitle={[quote.product, quote.quantity].filter(Boolean).join(" · ")} />
      <OffersPanel quoteId={quote.id} offers={offers} quotedValue={quote.quoted_value} />
      <SamplesPanel quoteId={quote.id} samples={samples} />
    </AdminShell>
  );
}
