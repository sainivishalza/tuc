import "server-only";
import { getPublishedCaseStudies } from "@/lib/actions/caseStudies";
import { getPublicProducts } from "@/lib/actions/supplierProducts";

/** Case Studies and Products stay out of the menus and search engines until they have something to show. */
export async function emptySections(locale: string): Promise<{ caseStudies: boolean; products: boolean }> {
  const [studies, products] = await Promise.all([
    getPublishedCaseStudies(locale).catch(() => []),
    getPublicProducts().catch(() => []),
  ]);
  return { caseStudies: !studies.length, products: !products.length };
}
