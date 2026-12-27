import { requireStaffPage } from "@/lib/staff";
import { getTaskPage } from "@/lib/actions/tasks";
import AdminShell from "@/components/admin/AdminShell";
import StaffShell from "@/components/admin/StaffShell";
import CallsPanel from "@/components/admin/CallsPanel";
import { getCalls } from "@/lib/actions/calls";
import TasksPanel from "@/components/admin/TasksPanel";
import { PageHeader } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function TasksPage() {
  const viewer = await requireStaffPage();
  const owner = viewer.role === "owner";
  const content = (
    <>
      <PageHeader title="Tasks" subtitle="Who to contact today, and what each person has to do." />
      <CallsPanel calls={await getCalls()} />
      <TasksPanel {...await getTaskPage()} owner={owner} today={new Date().toISOString().slice(0, 10)} />
    </>
  );
  return owner ? <AdminShell current="/admin/tasks">{content}</AdminShell> : <StaffShell current="/admin/tasks" name={viewer.name}>{content}</StaffShell>;
}
