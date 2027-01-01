import { getPublishedRoutes } from "@/lib/actions/shippingRoutes";
import { getSiteTheme } from "@/lib/actions/theme";
import type { OrgExtras } from "@/lib/organizationSchema";

export async function orgExtras(): Promise<OrgExtras> {
  const [routes, theme] = await Promise.all([getPublishedRoutes("en"), getSiteTheme()]);
  return {
    logo: theme.logo_url,
    sameAs: [theme.linkedin_url, theme.youtube_url, theme.google_business_url].filter((url): url is string => Boolean(url)),
    areaServed: [...new Set(routes.map((r) => r.destination_name))],
  };
}
