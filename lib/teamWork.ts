/** The sums behind the funnel, weekly report, calendar, support status, launch drafts and ad leads. No database here. */

export interface Deal {
  status: string;
  created_at: string;
  quoted_value?: number | null;
}

export function funnel(deals: Deal[]) {
  const is = (s: string) => deals.filter((d) => d.status === s).length;
  const won = is("closed");
  const lost = is("lost");
  const contacted = is("contacted") + won + lost;
  return {
    enquiries: deals.length,
    contacted,
    won,
    lost,
    conversion: deals.length ? Math.round((won / deals.length) * 1000) / 10 : 0,
    revenue: deals.filter((d) => d.status === "closed").reduce((sum, d) => sum + Number(d.quoted_value ?? 0), 0),
  };
}

/** How many dates fall in the last seven days, and in the seven before those. */
export function weekOnWeek(dates: string[], now: number): { now: number; before: number } {
  const age = dates.map((d) => (now - Date.parse(d)) / 86_400_000);
  return { now: age.filter((a) => a >= 0 && a < 7).length, before: age.filter((a) => a >= 7 && a < 14).length };
}

/** The weeks of a month, Monday first. Empty strings pad the first and last week. */
export function monthGrid(month: string): string[][] {
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array<string>(lead).fill(""), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push("");
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export const TICKET_STATUSES = ["open", "waiting", "closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** A customer who writes again after you closed or parked the talk opens it again. */
export function ticketStatus(saved: { status: TicketStatus; updated_at: string } | undefined, lastIn: string | undefined): TicketStatus {
  if (!saved) return "open";
  return lastIn && Date.parse(lastIn) > Date.parse(saved.updated_at) ? "open" : saved.status;
}

export const LAUNCH_SECTIONS = [
  ["plan", "Project plan (Atlas)"],
  ["research", "Market research (Scout)"],
  ["prospects", "Who to approach (Hunter)"],
  ["campaign", "Campaign copy (Nova)"],
  ["prototype", "Product and test checklist (Forge)"],
  ["brand", "Brand assets brief (Pixel)"],
  ["budget", "Budget summary (Ledger)"],
  ["faq", "Support FAQ (Echo)"],
] as const;

export function launchMessages(brief: string) {
  return [
    {
      role: "system" as const,
      content: `You draft a product launch package for the owner of a China to India sourcing business to review. Reply with one JSON object only, with these keys, each a plain text string of at most 120 words: ${LAUNCH_SECTIONS.map(([k]) => k).join(", ")}. Never invent company names, people, prices, sales figures or test results: write what must be found out instead. Nothing will be sent without the owner's approval.`,
    },
    { role: "user" as const, content: brief.slice(0, 1500) },
  ];
}

/** The sections the AI actually gave, or null when the answer cannot be read. */
export function parseLaunch(text: string): Record<string, string> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    const out = Object.fromEntries(LAUNCH_SECTIONS.flatMap(([k]) => (typeof data[k] === "string" && data[k] ? [[k, (data[k] as string).slice(0, 4000)]] : [])));
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- Meta decides the shape; every field is checked */
/** The ids of new lead ad forms in a Meta webhook call. */
export function leadIds(payload: any): { leadgen_id: string; form_id: string }[] {
  if (payload?.object !== "page") return [];
  const out: { leadgen_id: string; form_id: string }[] = [];
  for (const entry of payload.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const id = String(change?.value?.leadgen_id ?? "");
      if (change?.field === "leadgen" && /^\d{5,30}$/.test(id)) out.push({ leadgen_id: id, form_id: String(change.value.form_id ?? "").slice(0, 40) });
    }
  }
  return out.slice(0, 20);
}

export function readLeadFields(data: any): { name: string; email: string; phone: string; answers: Record<string, string> } {
  const answers: Record<string, string> = {};
  for (const field of data?.field_data ?? []) {
    if (typeof field?.name === "string") answers[field.name.slice(0, 80)] = String(field.values?.[0] ?? "").slice(0, 500);
  }
  return {
    name: answers.full_name || [answers.first_name, answers.last_name].filter(Boolean).join(" "),
    email: answers.email ?? "",
    phone: answers.phone_number ?? "",
    answers,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** "2026-12-29" as "29 Dec 2026". Anything else is returned as it came. */
export function niceDay(iso: string): string {
  const day = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(day.getTime()) ? iso : day.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "2026-12" as "December 2026". */
export function niceMonth(month: string): string {
  const day = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(day.getTime()) ? month : day.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

const ONE: Record<string, string> = { tasks: "task", companies: "company", buyers: "buyer", drafts: "draft", requests: "request", posts: "post", comments: "comment", videos: "video", errors: "error", entries: "entry", conversations: "conversation" };

/** "open tasks" reads "open task" when there is exactly one. */
export function countWords(count: number | null, words: string): string {
  return count === 1 ? words.replace(/\b(tasks|companies|buyers|drafts|requests|posts|comments|videos|errors|entries|conversations)\b/, (w) => ONE[w]) : words;
}

const INDIA = "Asia/Kolkata";

/** The date in India, as 2026-12-29. */
export function indiaDay(iso: string | number): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: INDIA });
}

export function indiaTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { timeZone: INDIA, hour: "2-digit", minute: "2-digit" });
}
