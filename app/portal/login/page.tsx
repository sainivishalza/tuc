import PortalLoginForm from "@/components/portal/PortalLoginForm";
import { inboxSettings } from "@/lib/inbox/store";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function PortalLoginPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const [{ google }, settings] = await Promise.all([searchParams, inboxSettings()]);
  return <PortalLoginForm google={!!settings.google_client_id && !!settings.google_client_secret} googleFailed={google === "failed"} />;
}
