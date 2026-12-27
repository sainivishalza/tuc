import Link from "next/link";
import { logout } from "@/app/admin/logout/actions";

/** The plain frame a staff member sees: only the pages they may open. */
export default function StaffShell({ current, name, children }: { current: string; name: string; children: React.ReactNode }) {
  const link = (href: string, label: string) => (
    <Link href={href} className={`rounded-lg px-3 py-2 ${current === href ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"}`}>{label}</Link>
  );
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-white px-4 py-3 text-sm font-semibold">
        {link("/admin/deals", "Deals")}
        {link("/admin/inbox", "Inbox")}
        {link("/admin/tasks", "Tasks")}
        {link("/admin/questions", "Questions")}
        <span className="ml-auto text-xs font-normal text-gray-500">{name}</span>
        <form action={logout}><button type="submit" className="rounded-lg px-3 py-2 text-gray-500 hover:bg-gray-100">Sign out</button></form>
      </nav>
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">{children}</main>
    </div>
  );
}
