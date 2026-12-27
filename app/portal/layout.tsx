import RootShell from "@/components/RootShell";

export { rootMetadata as metadata, rootViewport as viewport } from "@/components/RootShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RootShell lang="en">{children}</RootShell>;
}
