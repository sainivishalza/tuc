import { requireAdminPage } from "@/lib/adminAuth";
import AdminShell from "@/components/admin/AdminShell";
import SeoPanel from "@/components/admin/SeoPanel";
import { PageHeader } from "@/components/admin/ui";
import { getAllSourcingDetails } from "@/lib/actions/seo";
import { getAllCategoryPages } from "@/lib/actions/categoryPages";
import { getSiteTheme } from "@/lib/actions/theme";
import { gscSettings } from "@/lib/gscStore";
import { flagOn } from "@/lib/flagStore";
import { retailPagesList } from "@/lib/retailPages";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function SeoAdminPage() {
  await requireAdminPage();
  const [theme, categories, rows, gsc, on] = await Promise.all([getSiteTheme(), getAllCategoryPages(), getAllSourcingDetails(), gscSettings(), flagOn("searchConsole")]);
  const pages = new Map([...retailPagesList(), ...categories].map((p) => [p.slug, p.name]));

  return (
    <AdminShell current="/admin/seo">
      <PageHeader title="Search and SEO" subtitle="Bing code, company profiles, page facts and Search Console." />
      <SeoPanel
        settings={{ bing_verification: theme.bing_verification ?? "", linkedin_url: theme.linkedin_url ?? "", youtube_url: theme.youtube_url ?? "", google_business_url: theme.google_business_url ?? "" }}
        pages={[...pages].map(([slug, name]) => ({ slug, name }))}
        rows={rows}
        gsc={{ on, clientId: gsc.clientId, hasSecret: Boolean(gsc.clientSecret), connected: Boolean(gsc.refreshToken), report: gsc.report, checkedAt: gsc.checkedAt }}
      />
    </AdminShell>
  );
}
