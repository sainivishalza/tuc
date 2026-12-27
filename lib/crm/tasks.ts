/** Sorting the team's work. Pure, so it can be tested. */
export interface Task {
  id: string;
  title: string;
  assignee: string;
  due_on: string | null;
  person: string;
  link: string;
  note: string;
  source: string;
  status: "open" | "done";
  created_at: string;
}

export type Due = "late" | "today" | "later" | "none";

export function dueState(dueOn: string | null, today: string): Due {
  if (!dueOn) return "none";
  return dueOn < today ? "late" : dueOn === today ? "today" : "later";
}

/** Late work first, then today's, then the rest by date, and work without a date last. */
export function sortTasks<T extends Pick<Task, "due_on" | "created_at">>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") || a.created_at.localeCompare(b.created_at));
}

export interface ContactRow {
  id: string;
  name: string;
  email: string;
  status: string;
  created_at: string;
  followup_sent_at: string | null;
  quoted_value: number | null;
}

const DAY = 86_400_000;

/** Who to write to today and why. New requests nobody answered, then open deals gone quiet for a week. */
export function contactToday<T extends ContactRow>(deals: T[], lastContact: Record<string, string>, now: number): { deal: T; reason: string; days: number }[] {
  return deals
    .flatMap((deal) => {
      const last = lastContact[deal.email.toLowerCase()];
      const days = Math.floor((now - new Date(last && last > deal.created_at ? last : deal.created_at).getTime()) / DAY);
      if (deal.status === "new" && !(last && last > deal.created_at)) return [{ deal, days, reason: "Not answered yet" }];
      if ((deal.status === "contacted" || deal.status === "new") && days >= 7) return [{ deal, days, reason: deal.quoted_value ? "Has a quote, gone quiet" : "Gone quiet" }];
      return [];
    })
    .sort((a, b) => Number(b.deal.quoted_value ?? 0) - Number(a.deal.quoted_value ?? 0) || b.days - a.days);
}

/** "{name}" in a saved reply becomes the customer's first name. */
export function fillTemplate(body: string, name: string): string {
  return body.replace(/\{name\}/gi, name.trim().split(/\s+/)[0] || "there");
}
