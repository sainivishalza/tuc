"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { whatsappLink } from "@/lib/whatsapp";
import { trackCtaClick } from "@/lib/analytics";
import { SectionHeading } from "./Services";

/** Line drawings, one per chapter: navy lines, gold for the thing that moves. No pictures to download. */
const ART = [
  // message
  <g key="0"><path d="M40 50h150a14 14 0 0 1 14 14v56a14 14 0 0 1-14 14H96l-30 26v-26H40a14 14 0 0 1-14-14V64a14 14 0 0 1 14-14Z" /><path className="gold" d="M56 80h96M56 102h64" /></g>,
  // source and compare
  <g key="1"><rect x="34" y="46" width="70" height="100" rx="8" /><rect x="120" y="46" width="70" height="100" rx="8" /><path d="M48 70h42M48 88h42M134 70h42M134 88h42" /><path className="gold" d="m134 120 12 12 24-26" /></g>,
  // sample and deposit
  <g key="2"><path d="m110 40 64 30v70l-64 32-64-32V70Z" /><path d="m46 70 64 32 64-32M110 102v70" /><path className="gold" d="m78 55 64 31v24" /></g>,
  // factory and quality check
  <g key="3"><path d="M30 160V84l46 28V84l46 28V54h30v106ZM20 160h170" /><path className="gold" d="M52 136h18M96 136h18" /><circle className="gold" cx="170" cy="62" r="26" /><path className="gold" d="m158 62 9 9 16-17" /></g>,
  // shipping
  <g key="4"><path d="M24 132h172l-24 34H52ZM60 132V96h90v36M90 96V70h34v26" /><path d="M20 182q17-10 34 0t34 0 34 0 34 0 34 0" /><path className="gold dash" d="M30 62C70 20 150 20 190 56" /><path className="gold" d="m178 42 16 16-22 4" /></g>,
  // customs
  <g key="5"><path d="M36 164V66M36 66h148v98M26 164h168" /><path className="gold" d="M36 96h112" /><circle className="gold" cx="160" cy="96" r="6" /><rect x="72" y="116" width="66" height="48" rx="6" /><path className="gold" d="m90 140 11 11 20-22" /></g>,
  // delivered
  <g key="6"><path d="m40 92 70-52 70 52v76H40Z" /><path d="M92 168v-44h36v44" /><circle className="gold" cx="166" cy="56" r="28" /><path className="gold" d="m152 56 10 10 19-20" /></g>,
];

function Art({ index, className = "" }: { index: number; className?: string }) {
  return (
    <svg viewBox="0 0 220 200" aria-hidden className={`process-art ${className}`}>
      {ART[index]}
    </svg>
  );
}

/** One photo per chapter, in public/story (sources in CREDITS.md). Replace a file to change its picture. */
function Photo({ index, className }: { index: number; className: string }) {
  const name = `/story/step-${index + 1}`;
  return (
    <picture>
      <source media="(max-width: 639px)" srcSet={`${name}-small.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; no image service needed */}
      <img src={`${name}.webp`} alt="" width={1600} height={1000} loading="lazy" decoding="async" className={`object-cover ${className}`} />
    </picture>
  );
}

export default function ProcessStory({ dict }: { dict: Dictionary }) {
  const t = dict.tracking;
  const s = dict.howItWorks.steps;
  const j = dict.journey;
  const chapters: { title: string; desc: string; stages: string[] }[] = [
    { ...s[0], stages: [] },
    { ...s[1], stages: [] },
    { ...s[2], stages: [t.production.depositPaid, t.production.sampleApproved] },
    { title: j.productionTitle, desc: j.productionDesc, stages: [t.production.productionStarted, t.production.qcPassed, t.production.readyToShip] },
    { ...s[3], stages: [t.milestones.received, t.milestones.shipped, t.milestones.departed, t.milestones.arrived] },
    { title: j.customsTitle, desc: j.customsDesc, stages: [t.status.customs_clearance] },
    { ...s[4], stages: [t.milestones.outForDelivery, t.milestones.delivered] },
  ];
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  const strip = useRef<HTMLOListElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    // The photos move with the finger: each one slides up through the last, its soft top edge melting the two together.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const draw = () => {
      frame = 0;
      const list = strip.current;
      const first = items.current[0];
      if (!list || !first) return;
      const box = list.getBoundingClientRect();
      if (box.bottom < -200 || box.top > window.innerHeight + 200) return;
      const at = Math.max(0, -box.top / first.offsetHeight);
      layers.current.forEach((layer, i) => {
        if (!layer) return;
        const raw = i === 0 ? 1 : Math.min(1, Math.max(0, at - (i - 1)));
        const t = still.matches ? Math.round(raw) : raw;
        const leaving = still.matches ? 0 : Math.min(1, Math.max(0, at - i));
        layer.style.visibility = t > 0 && leaving < 1 ? "visible" : "hidden";
        layer.style.transform = `translate3d(0, ${(1 - t) * 100 - leaving * 12}%, 0)`;
        layer.style.opacity = String(Math.min(1, t * 1.6));
      });
    };
    const queue = () => {
      frame ||= requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    // The chapter crossing the middle of the screen is the one being read.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    items.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <section id="how-it-works" className="relative px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <SectionHeading badge={dict.howItWorks.badge} title={dict.howItWorks.title} subtitle={dict.howItWorks.subtitle} />

      </div>

      {/* The stage fills the screen and stays put; the chapters scroll over it and each one wipes in its own photo. */}
      <div className="story-stage relative -mx-4 mt-12 sm:-mx-6">
        <div aria-hidden className="sticky top-0 h-[100svh] overflow-hidden bg-brand-navy">
          {chapters.map((c, i) => (
            <div key={c.title} ref={(el) => { layers.current[i] = el; }} className={i === 0 ? "story-layer" : "story-layer story-melt"} style={i === 0 ? undefined : { visibility: "hidden" }}>
              <Photo index={i} className={`story-photo h-full w-full ${i === active ? "live" : ""}`} />
            </div>
          ))}
          <span className="story-shade" />
          <span dir="ltr" className="font-display pointer-events-none absolute end-5 top-28 text-7xl font-bold text-white/25 sm:end-12 sm:text-[10rem] sm:leading-none">
            {String(active + 1).padStart(2, "0")}
          </span>
          <div className="absolute end-3 top-1/2 flex -translate-y-1/2 flex-col gap-2 sm:end-8">
            {chapters.map((c, i) => <span key={c.title} className={`w-1.5 rounded-full transition-all duration-500 motion-reduce:transition-none ${i === active ? "h-8 bg-accent" : "h-1.5 bg-white/50"}`} />)}
          </div>
        </div>

        <ol ref={strip} className="relative -mt-[100svh]">
          {chapters.map((c, i) => (
            <li key={c.title} data-index={i} ref={(el) => { items.current[i] = el; }} className="flex min-h-[100svh] items-end px-4 pb-24 sm:items-center sm:px-6 sm:pb-0">
              <div className="mx-auto w-full max-w-6xl">
                <button
                  type="button"
                  aria-current={active === i ? "step" : undefined}
                  onClick={() => items.current[i]?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
                  className={`story-card w-full max-w-md rounded-3xl p-6 text-start text-white sm:p-8 ${active === i ? "on" : ""}`}
                >
                  <Art index={i} className={`mb-3 h-16 w-16 rounded-full border border-white/30 bg-white/10 p-3 ${active === i ? "draw" : ""}`} />
                  <span className="eyebrow text-sm text-accent" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display mt-1 block text-2xl font-bold sm:text-3xl">{c.title}</span>
                  <span className="mt-2 block text-base leading-relaxed text-white/80">{c.desc}</span>
                  {c.stages.length > 0 && (
                    <span className="mt-4 flex flex-wrap gap-2">
                      {c.stages.map((name) => <span key={name} className="rounded-full border border-white/30 px-3 py-1 text-xs font-medium">{name}</span>)}
                    </span>
                  )}
                </button>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mx-auto max-w-6xl">
        <div className="mt-12 text-center">
          <a href={whatsappLink(dict.contact.whatsappMessage)} target="_blank" rel="noopener noreferrer" onClick={() => trackCtaClick("Process Story", window.location.pathname)} className="btn-primary inline-flex">
            <MessageCircle size={16} />
            {j.cta}
          </a>
        </div>
      </div>
    </section>
  );
}
