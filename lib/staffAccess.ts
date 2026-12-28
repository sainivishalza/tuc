/** What a staff sign-in may open. Everything else is the owner's: actions call requireAdminAction, which refuses staff. */
export const STAFF_PAGES = ["/admin/deals", "/admin/inbox", "/admin/tasks", "/admin/questions", "/admin/post-approvals"];

export function staffMayOpen(pathname: string): boolean {
  return STAFF_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}
