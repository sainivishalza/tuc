"use client";

import { useEffect, useRef, useState } from "react";
import { Users, Globe, Package } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";

/**
 * Distinguishes "already visible when the page loaded" from "scrolled
 * into view later". IntersectionObserver's first callback always fires
 * with the current state, so the very first call tells us which case
 * this is — the two need different treatment for Speed Index: content
 * visible at load animating for a full 2s directly counts against it
 * (Lighthouse measures visual progress in the initial viewport), while
 * a later scroll-triggered reveal doesn't affect that metric at all.
 */
function useInView(ref: React.RefObject<Element | null>) {
  const [isInView, setIsInView] = useState(false);
  const [visibleOnMount, setVisibleOnMount] = useState<boolean | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let first = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (first) {
          first = false;
          setVisibleOnMount(entry.isIntersecting);
        }
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "-50px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return { isInView, visibleOnMount };
}

// Exported so Hero's own stat panel can reuse the same count-up rather
// than sitting as the one static, un-animated set of numbers on the
// page while a less prominent mid-page stats block already animates.
export function AnimatedNumber({
  target,
  suffix = "",
  className = "kpi-value text-foreground",
}: {
  target: number;
  suffix?: string;
  className?: string;
}) {
  const [count, setCount] = useState(target);
  const ref = useRef<HTMLSpanElement>(null);
  const { isInView, visibleOnMount } = useInView(ref);

  useEffect(() => {
    // Already on screen at load: skip the effect entirely and render
    // the final value directly below, instead of ticking up for 2s in
    // front of the page-speed test.
    if (visibleOnMount !== false) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!isInView) {
      // Below the fold: start from zero, out of sight, ready to count.
      const reset = requestAnimationFrame(() => setCount(0));
      return () => cancelAnimationFrame(reset);
    }

    // requestAnimationFrame rather than a fixed setInterval(16ms): rAF
    // ties updates to the browser's actual paint cycle, so a slow
    // device naturally renders fewer, larger steps instead of piling
    // up ~125 individual React re-renders regardless of how much time
    // each one actually takes.
    const duration = 2000;
    const start = performance.now();
    let rafId: number;

    function tick(now: number) {
      const progress = Math.min((now - start) / duration, 1);
      setCount(Math.floor(progress * target));
      if (progress < 1) rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [isInView, visibleOnMount, target]);


  return (
    <span ref={ref} className={className}>
      <span dir="ltr">{count.toLocaleString("en-US")}{suffix}</span>
    </span>
  );
}

// Flat solid-navy icon tiles, matching ServiceIllustration's one
// treatment — no gradient fill, and no alternating variant, so every
// icon tile on the page (services, why-us, stats, trust badges) reads
// as the same system.
const statMeta = [
  { icon: Users, value: 500, suffix: "+", label: 0 },
  { icon: Globe, value: 15, suffix: "+", label: 1 },
  { icon: Package, value: 2000, suffix: "+", label: 3 },
];

export default function AnimatedStats({ dict }: { dict: Dictionary }) {
  const stats = statMeta.map((meta) => ({
    ...meta,
    label: dict.stats.items[meta.label].label,
  }));

  return (
    <section className="grid-texture relative px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="glass-strong rounded-3xl p-8 sm:p-12">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="flex flex-col items-center text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-brand-navy/25 bg-brand-navy text-white">
                    <Icon size={26} strokeWidth={1.6} />
                  </div>
                  <AnimatedNumber target={stat.value} suffix={stat.suffix} />
                  <p className="mt-2 text-sm text-muted">{stat.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
