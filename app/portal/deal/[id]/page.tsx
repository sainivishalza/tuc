import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortalEmail } from "@/lib/portalAuth";
import { getPortalQuoteRequests } from "@/lib/actions/portal";
import { getRoom } from "@/lib/actions/dealRoom";
import { getInspections } from "@/lib/actions/inspections";
import InspectionReport from "@/components/InspectionReport";
import PrintButton from "@/components/PrintButton";
import DealRoom from "@/components/DealRoom";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function PortalDealPage({ params }: { params: Promise<{ id: string }> }) {
  const email = await requirePortalEmail();
  const { id } = await params;
  const quote = (await getPortalQuoteRequests(email)).find((q) => q.id === id);
  const room = quote ? await getRoom(id) : null;
  if (!quote || !room) notFound();
  const inspections = await getInspections(id);
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-12 sm:px-6">
      <Link href="/portal" className="text-sm font-medium text-muted hover:text-foreground">← Your portal</Link>
      <h1 className="font-display mb-6 mt-3 text-2xl font-semibold">{quote.product || "Your request"}</h1>
      <DealRoom quoteId={id} side="client" messages={room.messages} />
      {inspections.length > 0 && (
        <section className="mt-8 flex flex-col gap-4">
          <div className="flex items-center justify-between"><h2 className="font-display text-xl font-semibold">Inspection reports</h2><PrintButton label="Save as PDF" /></div>
          {inspections.map((r) => <InspectionReport key={r.id} report={r} />)}
        </section>
      )}
    </main>
  );
}
