import { requireStaffPage } from "@/lib/staff";
import { getDealExtras, getDeals } from "@/lib/actions/deals";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import ForecastCard from "@/components/admin/ForecastCard";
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
      <PageHeader title="Deals board" subtitle="Quote requests by stage, the most ready buyers first. Open a card to reply." />
      {viewer.role === "owner" && <ForecastCard deals={deals.map((d) => ({ status: d.status, quoted_value: d.quoted_value, expected_close: d.expected_close, lost_reason: d.lost_reason, answer: extras[d.id]?.answer }))} />}
      <DealsBoard deals={deals} owner={viewer.role === "owner"} extras={extras} />
    </>
  );

  return viewer.role === "owner" ? (
    <AdminShell current="/admin/deals" fullWidth>{content}</AdminShell>
  ) : (
    <StaffShell current="/admin/deals" name={viewer.name}>{content}</StaffShell>
  );
}
