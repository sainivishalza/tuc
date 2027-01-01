const DAY = 86_400_000;

/** True when the text was changed more than a day after it was first published. */
export function wasUpdated(published: string | null, updated: string | null): boolean {
  if (!published || !updated) return false;
  return Date.parse(updated) - Date.parse(published) > DAY;
}

export const day = (value: string): string => value.slice(0, 10);
