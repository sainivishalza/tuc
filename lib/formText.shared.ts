/** Each row: English, Chinese, Russian, Hindi, Arabic. */
type Row = [string, string, string, string, string];
const COLUMN: Record<string, number> = { zh: 1, ru: 2, hi: 3, ar: 4 };

export function picker(rows: Row[]) {
  const byEnglish = new Map(rows.map((row) => [row[0], row]));
  return (locale: string) => (english: string) => byEnglish.get(english)?.[COLUMN[locale] ?? 0] ?? english;
}
