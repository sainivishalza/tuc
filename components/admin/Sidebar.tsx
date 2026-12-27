"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, LogOut, ChevronDown, ChevronsLeft, ChevronsRight, Menu, X } from "lucide-react";
import { menuGroups } from "@/lib/admin-features";
import { logout } from "@/app/admin/logout/actions";

const COLLAPSE_KEY = "tuc-admin-sidebar-collapsed";
const CLOSED_KEY = "tuc-admin-menu-closed";
const groups = menuGroups();

function savedClosed(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CLOSED_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.map(String) : [];
  } catch {
    return [];
  }
}

export default function Sidebar({ current, counts = [] }: { current: string; counts?: { href: string; count: number }[] }) {
  // Read the persisted preference after mount only — rendering collapsed
  // on the server (or on first paint) would flash from expanded to
  // collapsed for anyone who'd chosen collapsed, which is worse than a
  // one-frame default. Simpler to accept that one frame than to fight
  // hydration mismatches over a purely cosmetic preference.
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // Deliberate read-from-localStorage-on-mount, not a case the "don't
    // setState in an effect" rule is meant to catch — this can't be
    // derived during render since localStorage isn't available during
    // SSR; a lazy useState initializer would read it during hydration
    // instead and cause a mismatch against the server-rendered markup.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    setClosed(savedClosed());
    // The menu is longer than the screen: bring the page you are on into view.
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (nav && active) nav.scrollTop = active.offsetTop - nav.offsetTop - nav.clientHeight / 2;
  }, []);

  function toggleCollapsed() {
    setCollapsed((v) => {
      localStorage.setItem(COLLAPSE_KEY, v ? "0" : "1");
      return !v;
    });
  }

  function toggleGroup(title: string) {
    const next = closed.includes(title) ? closed.filter((t) => t !== title) : [...closed, title];
    localStorage.setItem(CLOSED_KEY, JSON.stringify(next));
    setClosed(next);
  }

  const countFor = (href: string) => counts.filter((c) => c.href === href).reduce((sum, c) => sum + c.count, 0);

  return (
    <>
      {/* Mobile top strip: logo + hamburger, sidebar itself becomes an
          overlay drawer below lg. */}
      <div className="flex items-center justify-between border-b border-gray-800 bg-brand-950 px-4 py-3 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2.5">
          <span className="gradient-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-admin-display text-[15px] font-semibold text-white">
            U
          </span>
          <span className="font-admin-display text-[15px] font-semibold text-white">The Unique Choice</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/5 hover:text-white"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <aside
        className={`shrink-0 bg-brand-950 transition-[width] duration-200 lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-gray-800 ${
          collapsed ? "lg:w-[76px]" : "lg:w-72"
        } ${mobileOpen ? "block" : "hidden"} lg:block`}
      >
        <div className="flex h-full flex-col px-3 py-5 lg:px-3.5 lg:py-6">
          <Link href="/admin" className={`hidden items-center gap-2.5 px-1 lg:flex ${collapsed ? "justify-center" : ""}`}>
            <span className="gradient-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-admin-display text-[15px] font-semibold text-white">
              U
            </span>
            {!collapsed && (
              <span className="font-admin-display text-[15px] font-semibold whitespace-nowrap text-white">
                The Unique Choice
                <span className="ml-1.5 text-xs font-medium text-white/60">Admin</span>
              </span>
            )}
          </Link>

          <nav ref={navRef} aria-label="Admin" className="admin-scroll -mr-2 mt-2 flex flex-1 flex-col gap-0.5 overflow-y-auto pr-2 lg:mt-6">
            <NavLink href="/admin" active={current === "/admin"} icon={LayoutDashboard} collapsed={collapsed} count={0}>Dashboard</NavLink>
            {groups.map((group) => {
              const shut = !collapsed && closed.includes(group.title) && !group.items.some((i) => i.href === current);
              const waiting = group.items.reduce((sum, i) => sum + countFor(i.href), 0);
              return (
                <div key={group.title} className="flex flex-col gap-0.5">
                  {collapsed ? (
                    <hr className="mx-2 my-2 border-white/10" />
                  ) : (
                    <button type="button" aria-expanded={!shut} onClick={() => toggleGroup(group.title)} className="mt-4 flex min-h-9 items-center justify-between rounded-lg px-3 text-[13px] font-semibold text-[color-mix(in_srgb,var(--accent)_70%,white)] transition hover:bg-white/5">
                      <span>{group.title}{shut && waiting > 0 ? ` (${waiting})` : ""}</span>
                      <ChevronDown size={15} className={`transition-transform ${shut ? "-rotate-90" : ""}`} />
                    </button>
                  )}
                  {!shut && group.items.map((item) => (
                    <NavLink key={item.href} href={item.href} active={current === item.href} icon={item.icon} collapsed={collapsed} count={countFor(item.href)}>{item.title}</NavLink>
                  ))}
                </div>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-1 border-t border-white/10 pt-4">
            <form action={logout}>
              <button
                type="submit"
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-white ${
                  collapsed ? "justify-center px-0" : ""
                }`}
              >
                <LogOut size={16} />
                {!collapsed && "Sign out"}
              </button>
            </form>
            <button
              type="button"
              onClick={toggleCollapsed}
              className={`hidden items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-white/70 transition hover:bg-white/5 hover:text-white lg:flex ${
                collapsed ? "justify-center px-0" : ""
              }`}
            >
              {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
              {!collapsed && "Collapse"}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function NavLink({
  href,
  active,
  icon: Icon,
  collapsed,
  count,
  children,
}: {
  href: string;
  active: boolean;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  collapsed: boolean;
  count: number;
  children: string;
}) {
  return (
    <Link
      href={href}
      title={collapsed ? children : undefined}
      aria-label={count ? `${children}, ${count} waiting` : collapsed ? children : undefined}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition lg:min-h-10 ${
        collapsed ? "justify-center px-0" : ""
      } ${active ? "bg-accent font-semibold text-brand-navy" : "text-white/80 hover:bg-white/5 hover:text-white"}`}
    >
      <Icon size={18} className="shrink-0" />
      {!collapsed && <span className="truncate">{children}</span>}
      {count > 0 && (
        <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${collapsed ? "absolute right-1 top-1" : "ml-auto"} ${active ? "bg-white text-brand-navy" : "bg-white/15 text-white"}`}>{count > 99 ? "99+" : count}</span>
      )}
    </Link>
  );
}
