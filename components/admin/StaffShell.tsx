import Link from "next/link";
import { logout } from "@/app/admin/logout/actions";

/** The plain frame a staff member sees: only the pages they may open. */
export default function StaffShell({ current, name, children }: { current: string; name: string; children: React.ReactNode }) {
  const link = (href: string, label: string) => (
    <Link href={href} className={`flex min-h-11 items-center rounded-xl px-3.5 ${current === href ? "bg-accent text-brand-navy" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>{label}</Link>
  );
  return (
    <div className="admin-shell min-h-screen">
      <nav className="flex flex-wrap items-center gap-2 bg-brand-950 px-4 py-3 text-sm font-semibold">
        {link("/admin/deals", "Deals")}
        {link("/admin/inbox", "Inbox")}
        {link("/admin/tasks", "Tasks")}
        {link("/admin/questions", "Questions")}
        {link("/admin/post-approvals", "Post approvals")}
        <span className="ml-auto text-sm font-normal text-white/70">{name}</span>
        <form action={logout}><button type="submit" className="min-h-11 rounded-xl px-3 text-white/80 hover:bg-white/10">Sign out</button></form>
      </nav>
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">{children}</main>
    </div>
  );
}
