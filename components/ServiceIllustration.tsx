import type { LucideIcon } from "lucide-react";

/**
 * A flat, bordered icon tile — no gloss or gradient fill. The glossy 3D
 * tile this replaced read as a SaaS-app device; a thin-bordered square
 * with a plain line icon reads closer to an exhibit marker in a printed
 * report, matching the editorial/corporate direction. One solid-navy,
 * white-icon treatment everywhere it's used — services, why-us, stats,
 * trust badges — instead of alternating with an outline/gold variant.
 */
export default function ServiceIllustration({
  icon: Icon,
  size = 64,
}: {
  icon: LucideIcon;
  size?: number;
}) {
  const iconSize = Math.round(size * 0.42);

  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full border border-brand-navy/25 bg-brand-navy text-white"
      style={{ height: size, width: size }}
    >
      <Icon size={iconSize} strokeWidth={1.6} />
    </div>
  );
}
