import { requireStaffPage } from "@/lib/staff";
import { getQuestions } from "@/lib/actions/productQuestions";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import QuestionsPanel from "@/components/admin/QuestionsPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function QuestionsPage() {
  const viewer = await requireStaffPage();
  const body = (
    <>
      <PageHeader title="Product questions" subtitle="Nothing is shown on the site until you publish it." />
      <QuestionsPanel questions={await getQuestions()} />
    </>
  );
  return viewer.role === "owner" ? <AdminShell current="/admin/questions">{body}</AdminShell> : <StaffShell current="/admin/questions" name={viewer.name}>{body}</StaffShell>;
}
