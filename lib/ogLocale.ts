import type { Locale } from "@/lib/i18n";

/** The language a page's share picture is drawn in. The picture library cannot shape Arabic script
 * (it stops with "lookupType: 5 - substFormat: 3 is not yet supported"), so the Arabic pages share the English picture. */
export const ogLocale = (locale: Locale): Locale => (locale === "ar" ? "en" : locale);
