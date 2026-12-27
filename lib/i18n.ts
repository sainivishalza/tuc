export const locales = ["en", "zh", "ru", "hi", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const localeNames: Record<Locale, string> = {
  en: "English",
  zh: "中文",
  ru: "Русский",
  hi: "हिन्दी",
  ar: "العربية",
};

export const textDirection = (locale: string): "ltr" | "rtl" => (locale === "ar" ? "rtl" : "ltr");

const dictionaries = {
  en: () => import("./dictionaries/en.json").then((m) => m.default),
  zh: () => import("./dictionaries/zh.json").then((m) => m.default),
  ru: () => import("./dictionaries/ru.json").then((m) => m.default),
  hi: () => import("./dictionaries/hi.json").then((m) => m.default),
  ar: () => import("./dictionaries/ar.json").then((m) => m.default),
};

export async function getDictionary(locale: Locale) {
  const loader = dictionaries[locale] ?? dictionaries[defaultLocale];
  return loader();
}

export type Dictionary = Awaited<ReturnType<typeof getDictionary>>;
