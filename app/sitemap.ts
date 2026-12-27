import { withLanguages } from "@/lib/seo";
import type { MetadataRoute } from "next";
import { locales } from "@/lib/i18n";
import { getAllPublishedSlugs } from "@/lib/actions/blogPosts";
import { getAllPublishedCategorySlugs } from "@/lib/actions/categoryPages";
import { getAllPublishedCaseStudySlugs } from "@/lib/actions/caseStudies";
import { getAllPublishedRouteSlugs } from "@/lib/actions/shippingRoutes";
import { getAllApprovedSupplierIds } from "@/lib/actions/suppliers";
import { getAllActiveProductIds } from "@/lib/actions/supplierProducts";

const BASE_URL = "https://theuniquechoice.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Sourcing Requests gets its board page listed, but not individual
  // requests — those are customer-submitted and ephemeral (often closed
  // within days), unlike products/suppliers, which are evergreen listings
  // worth indexing individually.
  const staticPaths = ["", "/about", "/contact", "/blog", "/sourcing", "/glossary", "/case-studies", "/security", "/privacy", "/terms", "/bulk-quote", "/hs-code", "/scam-alerts", "/guide", "/shipping", "/suppliers", "/suppliers/register", "/products", "/sourcing-requests/new", "/sourcing-requests"];
  const publishedSlugs = await getAllPublishedSlugs();
  const publishedCategorySlugs = await getAllPublishedCategorySlugs();
  const publishedCaseStudySlugs = await getAllPublishedCaseStudySlugs();
  const publishedRouteSlugs = await getAllPublishedRouteSlugs();
  const approvedSupplierIds = await getAllApprovedSupplierIds();
  const activeProductIds = await getAllActiveProductIds();

  const staticEntries = locales.flatMap((locale) =>
    staticPaths.map((path) => ({
      url: `${BASE_URL}/${locale}${path}`,
    }))
  );

  const blogEntries = publishedSlugs.map(({ locale, slug }) => ({
    url: `${BASE_URL}/${locale}/blog/${slug}`,
  }));

  const categoryEntries = publishedCategorySlugs.map(({ locale, slug }) => ({
    url: `${BASE_URL}/${locale}/sourcing/${slug}`,
  }));

  const caseStudyEntries = publishedCaseStudySlugs.map(({ locale, slug }) => ({
    url: `${BASE_URL}/${locale}/case-studies/${slug}`,
  }));

  const routeEntries = publishedRouteSlugs.map(({ locale, slug }) => ({
    url: `${BASE_URL}/${locale}/shipping/${slug}`,
  }));

  // Suppliers/products aren't per-locale rows (unlike blog posts etc.), so
  // each id gets one entry per site locale, same way /suppliers itself
  // does as a static path above.
  const supplierEntries = locales.flatMap((locale) =>
    approvedSupplierIds.map((id) => ({
      url: `${BASE_URL}/${locale}/suppliers/${id}`,
    }))
  );

  const productEntries = locales.flatMap((locale) =>
    activeProductIds.map((id) => ({
      url: `${BASE_URL}/${locale}/products/${id}`,
    }))
  );

  return withLanguages([
    ...staticEntries,
    ...blogEntries,
    ...categoryEntries,
    ...caseStudyEntries,
    ...routeEntries,
    ...supplierEntries,
    ...productEntries,
  ]);
}
