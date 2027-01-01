/** Saved in English, shown to visitors in their language. */
export const HEARD_FROM = [
  ["Google", "google"],
  ["ChatGPT or other AI", "ai"],
  ["Instagram/Facebook", "social"],
  ["YouTube", "youtube"],
  ["Friend/customer", "friend"],
  ["Other", "other"],
] as const;

/** Only a listed answer is saved; anything else is left empty. */
export const heardFrom = (value: unknown): string | null => HEARD_FROM.find(([saved]) => saved === value)?.[0] ?? null;

/** For the insert: the column is named only when there is an answer. */
export const heardColumn = (value: unknown): { heard_from?: string } => {
  const saved = heardFrom(value);
  return saved ? { heard_from: saved } : {};
};
