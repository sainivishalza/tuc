import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Anyone on the internet can call a server action, so each one must check who is asking or be listed here on purpose. */
const GUARD = /(require(Admin|Staff|Owner|Portal|Supplier|Client)\w*|getViewer|roomUser|openClientLink|ownSupplierId|resolveOwnSupplier|getPortal\w*|getSupplierEmail\w*|getSupplierSession\w*|withinTrackingLimit|documentLink|slowDown|takeAttempt|isAdminAuthenticated|verify\w*Token)\(/;

const PUBLIC = new Set([
  // Signing out only clears the caller's own cookie.
  "logout",
  // Published content and public directory reads.
  "getPublishedPosts", "getPublishedPost", "getAllPublishedSlugs", "getPublishedCaseStudies", "getPublishedCaseStudy", "getAllPublishedCaseStudySlugs",
  "getPublishedCategories", "getPublishedCategory", "getAllPublishedCategorySlugs", "getPublishedGlossaryTerms", "getPublishedRoutes", "getPublishedRoute",
  "getAllPublishedRouteSlugs", "getApprovedTestimonials", "getSiteTheme", "getAllCategories", "getPublicSourcingRequests", "getPublicSourcingRequestById",
  "getCompletedDealCount", "getSupplierPassport", "getAllActiveProductIds", "getPublicProducts", "getPublicProductById", "getProductsBySupplier",
  "getApprovedReviewsForSupplier", "getSupplierCategoryIds", "getApprovedSuppliers", "getAllApprovedSupplierIds", "getApprovedSupplierById", "getProductQuestions",
  // Calls a guarded function first.
  "getTrackingAlertCount",
]);

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !e.name.includes(".test.") ? [join(dir, e.name)] : []));
}

describe("who may call what", () => {
  it("every server action checks the caller, or is public on purpose", () => {
    const open: string[] = [];
    let seen = 0;
    for (const file of [...files("lib"), ...files("app"), ...files("components")]) {
      const source = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
      if (!/^\s*(\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*["']use server["']/.test(source)) continue;
      for (const part of source.split(/(?=^export (?:default )?async function )/m).slice(1)) {
        seen++;
        const name = part.match(/async function (\w+)/)![1];
        if (!PUBLIC.has(name) && !GUARD.test(part.split("\n}\n")[0])) open.push(`${file}: ${name}`);
      }
    }
    expect(seen).toBeGreaterThan(100);
    expect(open).toEqual([]);
  });

  it("every admin download and admin address checks the caller", () => {
    const routes = files(join("app", "api", "admin")).filter((f) => f.endsWith("route.ts"));
    expect(routes.length).toBeGreaterThan(3);
    expect(routes.filter((f) => !/(require(Admin|Staff|Owner)\w*|isAdmin\w*|getViewer)\(/.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
