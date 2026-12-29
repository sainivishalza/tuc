import Link from "next/link";
import { requireAdminPage } from "@/lib/adminAuth";
import { getCalendar } from "@/lib/actions/work";
import { monthGrid, shiftMonth } from "@/lib/teamWork";
import AdminShell from "@/components/admin/AdminShell";
import { PageHeader, Card, LinkButton } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireAdminPage();
  const asked = (await searchParams).month ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : new Date().toISOString().slice(0, 7);
  const entries = await getCalendar(month);
  const name = new Date(`${month}-01T00:00:00Z`).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <AdminShell current="/admin/calendar">
      <PageHeader title="Content calendar" subtitle="Posts, emails and milestones by day. Times are UTC." />
      <div className="flex items-center gap-3">
        <LinkButton href={`/admin/calendar?month=${shiftMonth(month, -1)}`} variant="secondary" size="sm">Earlier</LinkButton>
        <h2 className="font-admin-display text-base font-semibold text-gray-900">{name}</h2>
        <LinkButton href={`/admin/calendar?month=${shiftMonth(month, 1)}`} variant="secondary" size="sm">Later</LinkButton>
        <Link href="/admin/posts" className="text-sm underline">Plan a post</Link>
      </div>
      <Card className="p-2">
        <div className="hidden grid-cols-7 text-center text-xs font-semibold text-gray-500 md:grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-1 gap-1 md:grid-cols-7">
          {monthGrid(month).flat().map((day, i) => {
            const own = entries.filter((e) => e.day === day);
            return (
              <div key={day || `pad${i}`} className={`min-w-0 rounded-lg border border-gray-100 p-2 md:min-h-24 ${!day || !own.length ? "hidden md:block" : ""}`}>
                {day && <p className="text-xs font-semibold text-gray-500"><span className="md:hidden">{day}</span><span className="hidden md:inline">{Number(day.slice(8))}</span></p>}
                {own.map((e, n) => <p key={n} className="mt-1 break-words rounded bg-accent/10 px-1.5 py-1 text-xs text-gray-800" title={e.kind}><span className="sr-only">{e.kind}: </span>{e.text}</p>)}
              </div>
            );
          })}
          {entries.length === 0 && <p className="p-3 text-sm text-gray-600 md:hidden">Nothing planned this month.</p>}
        </div>
      </Card>
    </AdminShell>
  );
}
