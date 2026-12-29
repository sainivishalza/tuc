/** Sorting and adding up money entries. Pure, so it can be tested. Nothing here moves money. */
export type Kind = "income" | "expense";

export interface Entry {
  id: string;
  happened_on: string;
  kind: Kind;
  amount: number;
  currency: string;
  category: string;
  party: string;
  note: string;
}

export type NewEntry = Omit<Entry, "id">;

export const CATEGORIES = ["Sales", "Goods", "Shipping", "Customs and duty", "Marketing", "Software and hosting", "Salaries", "Travel", "Office", "Bank fees", "Other"] as const;

const WORDS: [string, RegExp][] = [
  ["Shipping", /freight|shipping|courier|dhl|fedex|ddu|cargo/i],
  ["Customs and duty", /customs|duty|clearance|\btax\b|\bvat\b|\bgst\b/i],
  ["Marketing", /\bads?\b|advert|marketing|facebook|instagram|google ads|campaign/i],
  ["Software and hosting", /hosting|hostinger|domain|software|subscription|supabase|resend/i],
  ["Salaries", /salary|salaries|wages|payroll/i],
  ["Travel", /flight|hotel|taxi|travel/i],
  ["Office", /rent|office|electric|internet|phone/i],
  ["Bank fees", /bank|transfer fee|charges/i],
  ["Goods", /supplier|factory|goods|sample|stock|purchase/i],
];

export function guessCategory(kind: Kind, party: string, note: string): string {
  if (kind === "income") return "Sales";
  const text = `${party} ${note}`;
  return WORDS.find(([, words]) => words.test(text))?.[0] ?? "Other";
}

/** Checks what was typed. Returns the clean entry, or what is wrong with it. */
export function readEntry(input: { happened_on: string; kind: string; amount: string | number; currency: string; category?: string; party?: string; note?: string }): { entry: NewEntry } | { error: string } {
  const day = String(input.happened_on).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) return { error: "Give the date as year-month-day." };
  const kind = String(input.kind).trim().toLowerCase();
  if (kind !== "income" && kind !== "expense") return { error: "Say income or expense." };
  const text = String(input.amount).trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(text) || Number(text) <= 0) return { error: "Give the amount as a number above zero, without commas." };
  const currency = String(input.currency).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Give the currency as three letters, such as USD." };
  const party = String(input.party ?? "").trim().slice(0, 120);
  const note = String(input.note ?? "").trim().slice(0, 500);
  const chosen = String(input.category ?? "").trim();
  const category = (CATEGORIES as readonly string[]).includes(chosen) ? chosen : guessCategory(kind, party, note);
  return { entry: { happened_on: day, kind, amount: Number(text), currency, category, party, note } };
}

/** Pasted lines: date, income or expense, amount, currency, who, note. */
export function readLines(text: string): { entries: NewEntry[]; errors: string[] } {
  const entries: NewEntry[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).slice(0, 500).forEach((line, i) => {
    if (!line.trim()) return;
    const [happened_on = "", kind = "", amount = "", currency = "", party = "", ...rest] = line.split(",").map((part) => part.trim());
    const read = readEntry({ happened_on, kind, amount, currency, party, note: rest.join(", ") });
    if ("error" in read) errors.push(`Line ${i + 1}: ${read.error}`);
    else entries.push(read.entry);
  });
  return { entries, errors };
}

export interface MonthTotal {
  month: string;
  currency: string;
  income: number;
  expense: number;
  left: number;
}

/** Totals per month and currency. Added in cents so that rounding cannot drift. Currencies are never mixed. */
export function monthTotals(entries: Entry[]): MonthTotal[] {
  const sums = new Map<string, { month: string; currency: string; income: number; expense: number }>();
  for (const e of entries) {
    const month = e.happened_on.slice(0, 7);
    const key = `${month} ${e.currency}`;
    const sum = sums.get(key) ?? { month, currency: e.currency, income: 0, expense: 0 };
    sum[e.kind] += Math.round(Number(e.amount) * 100);
    sums.set(key, sum);
  }
  return [...sums.values()]
    .map((s) => ({ month: s.month, currency: s.currency, income: s.income / 100, expense: s.expense / 100, left: (s.income - s.expense) / 100 }))
    .sort((a, b) => b.month.localeCompare(a.month) || a.currency.localeCompare(b.currency));
}

export interface Flag {
  id: string;
  reason: string;
}

/** Records worth a second look: entered twice, much bigger than usual, or not sorted. They are only pointed out. */
export function unusual(entries: Entry[]): Flag[] {
  const flags: Flag[] = [];
  const seen = new Set<string>();
  const groups = new Map<string, number[]>();
  for (const e of entries) {
    const group = `${e.kind} ${e.category} ${e.currency}`;
    groups.set(group, [...(groups.get(group) ?? []), Number(e.amount)]);
  }
  for (const e of entries) {
    const same = [e.happened_on, e.kind, Number(e.amount), e.currency, e.party.toLowerCase()].join("|");
    if (seen.has(same)) flags.push({ id: e.id, reason: "Looks entered twice: same day, amount and name." });
    seen.add(same);
    const amounts = [...(groups.get(`${e.kind} ${e.category} ${e.currency}`) ?? [])].sort((a, b) => a - b);
    if (amounts.length >= 4 && Number(e.amount) > 3 * amounts[Math.floor(amounts.length / 2)]) flags.push({ id: e.id, reason: `More than three times the usual ${e.category} amount.` });
    if (e.kind === "expense" && e.category === "Other") flags.push({ id: e.id, reason: "No category yet." });
  }
  return flags;
}
