import { countWords } from "@/lib/teamWork";
import Link from "next/link";
import { requireAdminPage } from "@/lib/adminAuth";
import { getTeamDay } from "@/lib/actions/team";
import AdminShell from "@/components/admin/AdminShell";
import EscalateButton from "@/components/admin/EscalateButton";
import { PageHeader, Card, Badge } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function TeamPage() {
  await requireAdminPage();
  const { plan, roles, waiting, posts } = await getTeamDay();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <AdminShell current="/admin/team">
      <PageHeader title="Your AI team" subtitle="What is waiting for you today. Nothing is sent or posted until you approve it." />
      <section aria-label="Plan for today" className="mb-6">
        <h2 className="mb-2 font-admin-display text-base font-semibold text-gray-900">Plan for today</h2>
        <Card className="p-4">
          {plan.length === 0 && <p className="text-sm text-gray-600">Nothing is waiting.</p>}
          <ol className="flex flex-col gap-1.5">
            {plan.map((step, i) => (
              <li key={step.text}>
                <Link href={step.href} className="text-sm text-gray-800 underline-offset-2 hover:underline">{i + 1}. {step.text} ({step.count})</Link>
              </li>
            ))}
          </ol>
        </Card>
      </section>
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
                    <Badge tone={job.count ? "warning" : "neutral"}>{job.count ?? "?"}</Badge> {countWords(job.count, job.text)}
                  </Link>
                </li>
              ))}
            </ul>
            {role.note && <p className="text-xs text-gray-500">{role.note}</p>}
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <section aria-label="Customers waiting" className="flex flex-col gap-2">
          <h2 className="font-admin-display text-base font-semibold text-gray-900">Echo: customers waiting</h2>
          {waiting.length === 0 && <Card className="p-4 text-sm text-gray-600">Nobody is waiting.</Card>}
          {waiting.map((w) => (
            <Card key={w.key} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <p className="min-w-0 break-all text-sm text-gray-800">{w.who} · {w.hours} h {w.escalate && <Badge tone="danger">Over a day</Badge>}</p>
              {w.escalate && (w.asked ? <span className="text-xs text-gray-600">On your task list.</span> : <EscalateButton title={`Answer ${w.who}`} person={w.key} note={`Waiting ${w.hours} hours.`} today={today} />)}
            </Card>
          ))}
        </section>

        <section aria-label="Posts in the next 7 days" className="flex flex-col gap-2">
          <h2 className="font-admin-display text-base font-semibold text-gray-900">Nova: next 7 days</h2>
          {posts.length === 0 && <Card className="p-4 text-sm text-gray-600">No posts planned.</Card>}
          {posts.map((p) => (
            <Card key={p.id} className="p-4">
              <p className="text-xs text-gray-500">{p.when.slice(0, 16).replace("T", " ")} UTC <Badge tone={p.approved ? "success" : "warning"}>{p.approved ? "Approved" : "Draft"}</Badge></p>
              <p className="mt-1 break-words text-sm text-gray-800">{p.text}</p>
            </Card>
          ))}
        </section>

        <section aria-label="Brand files" className="flex flex-col gap-2">
          <h2 className="font-admin-display text-base font-semibold text-gray-900">Pixel: brand files</h2>
          <Card className="flex flex-col gap-2 p-4 text-sm text-gray-800">
            <a href="/branding/logo-full.png" download className="underline">Full logo (PNG)</a>
            <a href="/branding/logo-icon.png" download className="underline">Logo icon (PNG)</a>
            <Link href="/admin/theme" className="underline">Site colours</Link>
            <Link href="/admin/posts" className="underline">Post layouts and pictures</Link>
          </Card>
        </section>
      </div>
    </AdminShell>
  );
}
