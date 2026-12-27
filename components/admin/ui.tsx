import Link from "next/link";
import { Download } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Shared visual primitives for the admin panel. Every admin page used to
 * hand-roll its own "rounded-2xl border border-gray-200 bg-white p-4"
 * cards, badges, and buttons — this is that vocabulary factored out once,
 * so the whole panel reads as one designed surface instead of 18 pages
 * that each approximated the same look slightly differently.
 */

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-900"
    >
      ← {children}
    </Link>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-admin-display text-2xl font-bold text-gray-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-gray-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  // A padding given by the caller replaces the usual one; two at once would leave the winner to chance.
  const padding = /(^|\s)p-\d/.test(className) ? "" : "p-5";
  return (
    <div className={`rounded-2xl border border-gray-200/80 bg-white shadow-sm shadow-gray-900/5 ${padding} ${className}`}>
      {children}
    </div>
  );
}

export function EmptyState({
  children,
  icon: Icon,
  action,
}: {
  children: ReactNode;
  icon?: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">
      {Icon && (
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-400">
          <Icon size={20} strokeWidth={1.6} />
        </span>
      )}
      <div>{children}</div>
      {action}
    </div>
  );
}

const BADGE_TONES = {
  neutral: "bg-gray-50 text-gray-700 ring-gray-200",
  success: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  danger: "bg-red-50 text-red-800 ring-red-200",
  info: "bg-blue-50 text-blue-800 ring-blue-200",
  purple: "bg-purple-50 text-purple-800 ring-purple-200",
  indigo: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  teal: "bg-teal-50 text-teal-800 ring-teal-200",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full gap-1 px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/* Primary is amber (--accent) — the same action color the public site
   reserves for CTAs — rather than a navy fill, so "primary action" reads
   identically in both places. "danger" (the destructive variant, kept
   under its original key so the ~10 existing call sites don't need
   touching) now reads as clearly destructive at rest instead of only on
   hover. */
const BUTTON_VARIANTS = {
  primary: "bg-accent text-brand-navy hover:bg-accent-dark shadow-sm shadow-accent/20",
  secondary: "border border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50",
  danger: "border border-red-200 bg-white text-red-600 hover:border-red-300 hover:bg-red-50",
  ghost: "text-gray-500 hover:bg-gray-100 hover:text-gray-900",
} as const;

type ButtonVariant = keyof typeof BUTTON_VARIANTS;

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_SIZES = {
  sm: "min-h-9 px-3.5 py-1.5 text-[13px]",
  md: "min-h-11 px-5 py-2",
  icon: "h-10 w-10",
} as const;

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: keyof typeof BUTTON_SIZES;
}) {
  return (
    <button
      className={`${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}

/** A relative stamp ("Updated 2h ago") answers "did I already touch
 * this?" at a glance — faster to scan down a list than doing the math
 * on an absolute date/time yourself. Falls back to a plain date once
 * it's old enough that "ago" stops being useful. */
export function formatLastUpdated(iso: string): string {
  const then = new Date(iso).getTime();
  if (isNaN(then)) return "";
  const diffMs = Date.now() - then;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Updated ${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Updated ${days}d ago`;
  return `Updated ${new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}

/** "Received Sep 7 · 45d ago" — the admin's own stated goal was knowing
 * "how many days before we shipped" at a glance without opening the
 * shipment, so this leads with the day count rather than hour-level
 * precision (which doesn't matter for something that happened weeks ago). */
export function formatReceivedDate(iso: string): string {
  const then = new Date(iso);
  const thenMs = then.getTime();
  if (isNaN(thenMs)) return "";
  const days = Math.floor((Date.now() - thenMs) / 86400000);
  const dateLabel = then.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const agoLabel = days <= 0 ? "today" : days === 1 ? "1d ago" : `${days}d ago`;
  return `Received ${dateLabel} · ${agoLabel}`;
}

/** A plain `<a>`, not `next/link`'s Link — this points at a Route Handler
 * (app/api/admin/export/.../route.ts) that answers with
 * Content-Disposition: attachment, which is what makes the browser save
 * the response instead of trying to render it. No onClick/blob/fetch
 * dance needed; the browser's own download handling does all of it. */
export function ExportCsvLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      className={`${BUTTON_BASE} ${BUTTON_SIZES.md} ${BUTTON_VARIANTS.secondary}`}
    >
      <Download size={15} />
      Export CSV
    </a>
  );
}

/** Same plain-`<a>`-to-a-Route-Handler shape as ExportCsvLink, generalized
 * with its own label — for any other admin download (PDFs, etc.). */
export function DownloadLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className={`${BUTTON_BASE} ${BUTTON_SIZES.md} ${BUTTON_VARIANTS.secondary}`}
    >
      <Download size={15} />
      {label}
    </a>
  );
}

export const inputClass =
  "w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

export const labelClass = "mb-1.5 block text-xs font-semibold text-gray-700";

export const fileInputClass =
  "block w-full cursor-pointer text-sm text-gray-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-900 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-brand-800";

/** A single pulsing placeholder block — the primitive every skeleton
 * below is built from. Plain CSS animation, no client JS needed. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-gray-200 ${className}`} />;
}

/** Placeholder for a data table while its rows are loading — mirrors a
 * real table's shape (header + N rows of cells) so the layout doesn't
 * jump once real data arrives. */
export function TableSkeleton({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex gap-4 border-b border-gray-100 bg-gray-50 px-5 py-3">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} className="h-3 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 border-b border-gray-100 px-5 py-4 last:border-b-0">
          {Array.from({ length: columns }).map((_, c) => (
            <Skeleton key={c} className={`h-3.5 flex-1 ${c === 0 ? "max-w-[140px]" : ""}`} />
          ))}
        </div>
      ))}
    </Card>
  );
}

/** Placeholder for a row of KPI cards on the dashboard. */
export function KpiCardSkeleton() {
  return (
    <Card className="flex items-center gap-4">
      <Skeleton className="h-14 w-14 shrink-0 rounded-full!" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-7 w-14" />
      </div>
    </Card>
  );
}

const ICON_TINTS = {
  blue: "bg-blue-50 text-blue-700",
  amber: "bg-accent/15 text-brand-navy",
  purple: "bg-purple-50 text-purple-700",
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
  gray: "bg-gray-100 text-gray-600",
} as const;

export type IconTint = keyof typeof ICON_TINTS;

/** An icon in a soft coloured circle. */
export function RoundIcon({
  icon: Icon,
  tint = "gray",
  size = "md",
}: {
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  tint?: IconTint;
  size?: "md" | "lg";
}) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full ${size === "lg" ? "h-14 w-14" : "h-9 w-9"} ${ICON_TINTS[tint]}`}>
      <Icon size={size === "lg" ? 23 : 16} strokeWidth={1.8} />
    </span>
  );
}

/** One figure on the dashboard: a wide card with a round icon, opening the list behind the number. */
export function KpiCard({
  label,
  value,
  icon,
  tint,
  href,
  context,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  tint: IconTint;
  /** The list behind the number, where there is one. */
  href?: string;
  context?: string;
}) {
  const box = "flex items-center gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm shadow-gray-900/5";
  const content = (
    <>
      <RoundIcon icon={icon} tint={tint} size="lg" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-600">{label}</span>
        <span className="block text-3xl font-semibold leading-tight tabular-nums text-gray-900">{value}</span>
        {context && <span className="block text-xs text-gray-500">{context}</span>}
      </span>
    </>
  );
  return href ? <Link href={href} className={`${box} transition hover:border-gray-300 hover:shadow-md`}>{content}</Link> : <div className={box}>{content}</div>;
}
