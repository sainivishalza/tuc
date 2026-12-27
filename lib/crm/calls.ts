import { validEmail } from "@/lib/ai/lead";

export interface CallRequest {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  wanted_at: string;
  timezone: string;
  status: "new" | "agreed" | "done" | "declined";
}

export type CallInput = Record<"name" | "email" | "phone" | "topic" | "wantedAt" | "timezone", string>;

export function readCall(input: Partial<Record<keyof CallInput, unknown>>, now: number): Omit<CallRequest, "id" | "status"> | null {
  const text = (key: keyof CallInput, max: number) => (typeof input[key] === "string" ? (input[key] as string).trim().slice(0, max) : "");
  const at = new Date(text("wantedAt", 40)).getTime();
  const email = text("email", 200).toLowerCase();
  if (!text("name", 100) || !validEmail(email) || !(at > now + 3_600_000 && at < now + 60 * 86_400_000)) return null;
  let timezone = text("timezone", 60);
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone || "UTC" });
  } catch {
    timezone = "UTC";
  }
  return { name: text("name", 100), email, phone: text("phone", 40), topic: text("topic", 500), wanted_at: new Date(at).toISOString(), timezone: timezone || "UTC" };
}
