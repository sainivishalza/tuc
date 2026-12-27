/** Product texts in the reader's language. A translation counts only while the original it was made from is unchanged. */
import type { SupplierProduct } from "@/lib/supabase/types";

export interface Translations {
  /** The original the translations belong to. */
  source?: { title: string; description: string };
  texts?: Record<string, { title: string; description: string }>;
}

type Texts = Pick<SupplierProduct, "title" | "description" | "translations">;

export function translationFor(product: Texts, locale: string): { title: string; description: string } | null {
  const { source, texts } = product.translations ?? {};
  if (!source || source.title !== product.title || source.description !== (product.description ?? "")) return null;
  const text = texts?.[locale];
  return text?.title ? text : null;
}

export function inLanguage<T extends Texts>(product: T, locale: string): T {
  const text = translationFor(product, locale);
  return text ? { ...product, title: text.title, description: text.description || product.description } : product;
}

export const altFor = (product: Pick<SupplierProduct, "title" | "image_alts">, url: string): string => product.image_alts?.[url] || product.title;

/** The first {...} or [...] in an AI answer, or null. */
export function readJson(text: string): unknown {
  const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}
