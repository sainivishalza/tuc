import RootShell from "@/components/RootShell";
import NotFoundText from "@/components/NotFoundText";

export default function GlobalNotFound() {
  return (
    <RootShell lang="en">
      <NotFoundText />
    </RootShell>
  );
}

export { rootMetadata as metadata, rootViewport as viewport } from "@/components/RootShell";
