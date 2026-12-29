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

const FOCUS: [number, number][] = [[55, 55], [50, 48], [46, 55], [72, 40], [52, 50], [50, 62], [50, 45]];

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
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const ring = useRef<HTMLSpanElement>(null);
  const trail = useRef<HTMLSpanElement>(null);
  const total = chapters.length;

  useEffect(() => {
    // Scrolling drives the film: styles are written straight to the layers, React only hears when the chapter changes.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const draw = () => {
      frame = 0;
      const box = track.current;
      const view = stage.current;
      if (!box || !view) return;
      const rect = box.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > window.innerHeight + 200) return;
      const at = Math.min(1, Math.max(0, -rect.top / (rect.height - view.offsetHeight))) * (total - 1);
      const { offsetWidth: w, offsetHeight: h } = view;
      // How far scene i has opened: each one holds still for a while, then bursts into the next.
      const opened = (i: number) => {
        if (i <= 0) return 1;
        if (i >= total) return 0;
        const t = Math.min(1, Math.max(0, (at - (i - 1) - 0.2) / 0.6));
        return still.matches ? Math.round(t) : t * t * (3 - 2 * t);
      };
      let burst = 0;
      let centre = FOCUS[0];
      layers.current.forEach((layer, i) => {
        if (!layer) return;
        const inside = opened(i);
        const leaving = opened(i + 1);
        const from = FOCUS[Math.max(0, i - 1)];
        layer.style.visibility = inside > 0 && leaving < 1 ? "visible" : "hidden";
        layer.style.clipPath = inside >= 1 ? "none" : `circle(${inside * Math.hypot(w, h)}px at ${from[0]}% ${from[1]}%)`;
        const image = layer.querySelector("img");
        if (image) {
          image.style.transformOrigin = `${FOCUS[i][0]}% ${FOCUS[i][1]}%`;
          image.style.transform = still.matches ? "none" : `scale(${(1.5 - 0.45 * inside) * (1 + 1.6 * leaving)})`;
          image.style.filter = still.matches ? "none" : `blur(${leaving * 8}px)`;
        }
        if (inside > 0 && inside < 1) {
          burst = inside;
          centre = from;
        }
      });
      if (ring.current) {
        const size = 2 * burst * Math.hypot(w, h);
        ring.current.style.width = ring.current.style.height = `${size}px`;
        ring.current.style.left = `${centre[0]}%`;
        ring.current.style.top = `${centre[1]}%`;
        ring.current.style.opacity = String(Math.sin(Math.PI * burst));
      }
      if (trail.current) trail.current.style.width = `${(at / (total - 1)) * 100}%`;
      setActive(Math.round(at));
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
  }, [total]);

  function jump(i: number) {
    const box = track.current;
    const view = stage.current;
    if (!box || !view) return;
    const top = box.getBoundingClientRect().top + window.scrollY + (i / (total - 1)) * (box.offsetHeight - view.offsetHeight);
    window.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  return (
    <section id="how-it-works" className="relative px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <SectionHeading badge={dict.howItWorks.badge} title={dict.howItWorks.title} subtitle={dict.howItWorks.subtitle} />

      </div>

      {/* One screen that stays put while the order's journey plays through it. */}
      <div ref={track} className="relative -mx-4 mt-12 sm:-mx-6" style={{ height: `${total * 90}svh` }}>
        <div ref={stage} className="sticky top-0 h-[100svh] overflow-hidden bg-brand-navy text-white">
          <div aria-hidden>
            {chapters.map((c, i) => (
              <div key={c.title} ref={(el) => { layers.current[i] = el; }} className="absolute inset-0" style={i === 0 ? undefined : { visibility: "hidden" }}>
                <Photo index={i} className="h-full w-full will-change-transform" />
              </div>
            ))}
            <span ref={ring} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-accent opacity-0 shadow-[0_0_60px_var(--accent)]" />
            <span className="story-shade" />
          </div>

          <ol className="absolute inset-0">
            {chapters.map((c, i) => (
              <li key={c.title} aria-current={active === i ? "step" : undefined} className={`story-text pointer-events-none absolute inset-x-0 bottom-28 px-5 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:px-6 ${active === i ? "on" : ""}`}>
                <div className="mx-auto w-full max-w-6xl">
                  <div className="max-w-md">
                    <Art index={i} className={`mb-3 h-14 w-16 ${active === i ? "draw" : ""}`} />
                    <p className="eyebrow text-sm text-accent" dir="ltr">{String(i + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</p>
                    <h3 className="font-display mt-1 text-3xl font-bold sm:text-5xl">{c.title}</h3>
                    <p className="mt-3 text-base leading-relaxed text-white/85 sm:text-lg">{c.desc}</p>
                    {c.stages.length > 0 && (
                      <p className="mt-4 flex flex-wrap gap-2">
                        {c.stages.map((name) => <span key={name} className="rounded-full border border-white/35 bg-black/20 px-3 py-1 text-xs font-medium">{name}</span>)}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {/* The route under the film: how far along the order is, and a way to jump. */}
          <div className="absolute inset-x-20 bottom-20 sm:inset-x-64 sm:bottom-9">
            <div className="relative flex h-6 items-center justify-between">
              <span aria-hidden className="absolute inset-x-0 top-1/2 h-0.5 bg-white/30" />
              <span ref={trail} aria-hidden className="absolute start-0 top-1/2 h-0.5 bg-accent" />
              {chapters.map((c, i) => (
                <button key={c.title} type="button" aria-label={c.title} onClick={() => jump(i)} className="relative grid h-6 w-6 place-items-center">
                  <span className={`rounded-full transition-all motion-reduce:transition-none ${i === active ? "h-4 w-4 bg-accent ring-4 ring-accent/30" : i < active ? "h-2.5 w-2.5 bg-accent" : "h-2.5 w-2.5 bg-white/60"}`} />
                </button>
              ))}
            </div>
          </div>
        </div>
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
