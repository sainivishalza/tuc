import Link from "next/link";
import { requireAdminPage } from "@/lib/adminAuth";
import { getTeamDay } from "@/lib/actions/team";
import AdminShell from "@/components/admin/AdminShell";
import { PageHeader, Card, Badge } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function TeamPage() {
  await requireAdminPage();
  const roles = await getTeamDay();

  return (
    <AdminShell current="/admin/team">
      <PageHeader title="Your AI team" subtitle="What is waiting for you today. Nothing is sent or posted until you approve it." />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {roles.map((role) => (
          <Card key={role.name} className="flex flex-col gap-2 p-4">
            <div>
              <p className="font-admin-display text-base font-semibold text-gray-900">{role.name}</p>
              <p className="text-xs text-gray-500">{role.does}</p>
            </div>
            <ul className="flex flex-col gap-1.5">
              {role.jobs.map((job) => (
                <li key={job.text}>
                  <Link href={job.href} className="flex items-center gap-2 text-sm text-gray-800 underline-offset-2 hover:underline">
                    <Badge tone={job.count ? "warning" : "neutral"}>{job.count ?? "?"}</Badge> {job.text}
                  </Link>
                </li>
              ))}
            </ul>
            {role.note && <p className="text-xs text-gray-500">{role.note}</p>}
          </Card>
        ))}
      </div>
    </AdminShell>
  );
}
