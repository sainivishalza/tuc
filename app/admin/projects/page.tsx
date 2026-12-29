import { requireAdminPage } from "@/lib/adminAuth";
import AdminShell from "@/components/admin/AdminShell";
import { getProjects } from "@/lib/actions/work";
import ProjectsPanel from "@/components/admin/ProjectsPanel";
import { PageHeader, EmptyState } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function ProjectsPage() {
  await requireAdminPage();
  const { projects, problem } = await getProjects();

  return (
    <AdminShell current="/admin/projects">
      <PageHeader title="Projects" subtitle="What you are working towards, step by step." />
      {problem ? <EmptyState>{problem}</EmptyState> : <ProjectsPanel projects={projects} />}
    </AdminShell>
  );
}
