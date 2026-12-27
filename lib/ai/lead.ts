export interface ChatLead {
  session: string;
  name: string;
  email: string;
  whatsapp: string;
}

export const validEmail = (value: string) => value.length <= 200 && /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:.]{2,}$/.test(value);

export function readLead(input: unknown): ChatLead | null {
  const data = (input ?? {}) as Record<string, unknown>;
  const text = (key: string, max: number) => (typeof data[key] === "string" ? (data[key] as string).trim().slice(0, max) : "");
  const lead = { session: text("session", 64), name: text("name", 100), email: text("email", 200).toLowerCase(), whatsapp: text("whatsapp", 40) };
  return lead.name && validEmail(lead.email) && /^[\w-]{8,64}$/.test(lead.session) ? lead : null;
}

/** Only what the visitor wrote; the AI's answers are not the customer's words. */
export function leadMessage(lines: { role: string; body: string }[]): string {
  const asked = lines.filter((l) => l.role === "user").map((l) => l.body.trim()).filter(Boolean);
  return `From the website chat.\n${asked.length ? asked.join("\n") : "Asked for a person to contact them."}`.slice(0, 3000);
}
