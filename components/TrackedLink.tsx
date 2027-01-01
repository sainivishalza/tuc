"use client";

import { usePathname } from "next/navigation";
import { trackCtaClick } from "@/lib/analytics";

/** An outside link whose press is counted. Only this needs the browser; the block around it stays on the server. */
export default function TrackedLink({ cta, href, className, children }: { cta: string; href: string; className: string; children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => trackCtaClick(cta, pathname)} className={className}>
      {children}
    </a>
  );
}
