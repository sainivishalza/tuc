import { locales } from "@/lib/i18n";

/** The only first words a page address can start with. The test beside this file compares the list with the app folder. */
export const TOP_FOLDERS: readonly string[] = [...locales, "admin", "alerts", "catalog-google.xml", "catalog-meta.csv", "portal", "products.xml", "llms.txt", "quote", "review", "supplier-portal", "unsubscribe", "icon"];

/** "/xyz" would otherwise be read as a language. */
export function isUnknownAddress(pathname: string): boolean {
  const first = pathname.split("/")[1];
  return Boolean(first) && !TOP_FOLDERS.includes(first);
}
