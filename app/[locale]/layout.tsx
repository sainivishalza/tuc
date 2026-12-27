import { notFound } from "next/navigation";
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
  // Any one-word address lands here; without this it showed the home page with a 200.
  if (!(locales as readonly string[]).includes(locale)) notFound();
  return (
    <RootShell lang={locale}>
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
