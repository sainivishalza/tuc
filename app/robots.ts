import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    // Everyone, AI search crawlers included, may read the public pages.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/portal", "/supplier-portal", "/api/", "/quote/", "/review/"] },
    sitemap: "https://theuniquechoice.com/sitemap.xml",
  };
}
