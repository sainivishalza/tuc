import RootShell, { rootMetadata } from "@/components/RootShell";

export { rootViewport as viewport } from "@/components/RootShell";
export const metadata = { ...rootMetadata, robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RootShell lang="en">{children}</RootShell>;
}
