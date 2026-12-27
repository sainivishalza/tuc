import RootShell from "@/components/RootShell";

export { rootMetadata as metadata, rootViewport as viewport } from "@/components/RootShell";

// Built per visit, so the one-time script code from proxy.ts is on every script.
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RootShell lang="en">{children}</RootShell>;
}
