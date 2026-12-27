import RootShell from "@/components/RootShell";
import { locales } from "@/lib/i18n";
import ChatBox from "@/components/ChatBox";

export { rootMetadata as metadata, rootViewport as viewport } from "@/components/RootShell";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <RootShell lang={(locales as readonly string[]).includes(locale) ? locale : "en"}>
      {/* Marks the public marketing site specifically — scopes the global
          amber focus-visible ring (see globals.css) away from /admin and
          /portal, which keep their own separate focus-ring conventions. */}
      <div className="site-shell">
        {children}
        <ChatBox />
      </div>
    </RootShell>
  );
}
