import { requireStaffPage } from "@/lib/staff";
import { getDealExtras, getDeals } from "@/lib/actions/deals";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import DealsBoard from "@/components/admin/DealsBoard";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function DealsPage() {
  const viewer = await requireStaffPage();
  const [deals, extras] = await Promise.all([getDeals(), getDealExtras()]);
  const content = (
    <>
      <PageHeader title="Deals" subtitle="Quote requests by stage, the most ready buyers first. Open a card to reply." />
      <DealsBoard deals={deals} owner={viewer.role === "owner"} extras={extras} />
    </>
  );

  return viewer.role === "owner" ? (
    <AdminShell current="/admin/deals" fullWidth>{content}</AdminShell>
  ) : (
    <StaffShell current="/admin/deals" name={viewer.name}>{content}</StaffShell>
  );
}
