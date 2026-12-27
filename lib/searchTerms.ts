/** A search worth keeping, or null. Anything that looks like an email or a phone number is not kept. */
export function cleanTerm(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const term = raw.toLowerCase().replace(/\s+/g, " ").trim();
  if (term.length < 3 || term.length > 60 || term.includes("@") || /\d[\d\s().+-]{6,}/.test(term)) return null;
  return term;
}
