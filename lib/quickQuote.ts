import { validEmail } from "@/lib/ai/lead";

/** One "email or WhatsApp" box: an address, or a number of at least seven digits. */
export function splitContact(value: string): { email: string; whatsapp: string } | null {
  const text = value.trim();
  if (text.includes("@")) return validEmail(text.toLowerCase()) ? { email: text.toLowerCase(), whatsapp: "" } : null;
  return /^\+?[\d\s().-]+$/.test(text) && text.replace(/\D/g, "").length >= 7 ? { email: "", whatsapp: text } : null;
}
