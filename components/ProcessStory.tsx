"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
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
function Photo({ index }: { index: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; no image service needed
    <img src={`/story/step-${index + 1}.webp`} alt="" width={840} height={630} loading="lazy" decoding="async" className="story-photo" />
  );
}

/** Where the gold thread passes each chapter: beside its photo, which changes sides row by row. */
const bend = (i: number) => (i % 2 ? 27 : 73);
const THREAD = `M50 0 ${Array.from({ length: 7 }, (_, i) => {
  const from = i ? bend(i - 1) : 50;
  const y = i * 100 + 50;
  return `C ${from} ${y - (i ? 50 : 25)}, ${bend(i)} ${y - (i ? 50 : 25)}, ${bend(i)} ${y}`;
}).join(" ")} C ${bend(6)} 680, 50 680, 50 700`;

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
  const [done, setDone] = useState(false);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const finale = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scrolling tells the story: each chapter rises into place and the gold thread is drawn down to where you are.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const draw = () => {
      frame = 0;
      const box = list.current?.getBoundingClientRect();
      if (!box || box.bottom < -300 || box.top > window.innerHeight + 300) return;
      const view = window.innerHeight;
      items.current.forEach((li) => {
        if (!li) return;
        const rise = still.matches ? 1 : Math.min(1, Math.max(0, (view - li.getBoundingClientRect().top) / (view * 0.5)));
        li.style.setProperty("--rise", String(rise));
      });
      const reach = still.matches ? 1 : Math.min(1, Math.max(0, (view * 0.6 - box.top) / box.height));
      if (thread.current) thread.current.style.clipPath = `inset(0 0 ${(1 - reach) * 100}% 0)`;
      const line = path.current;
      if (line && drop.current) {
        // The thread only ever runs downwards, so halving the length finds the point at this height.
        let low = 0;
        let high = line.getTotalLength();
        for (let k = 0; k < 18; k++) {
          const mid = (low + high) / 2;
          if (line.getPointAtLength(mid).y < reach * 700) low = mid;
          else high = mid;
        }
        const at = line.getPointAtLength(low);
        drop.current.style.insetInlineStart = `${at.x}%`;
        drop.current.style.top = `${at.y / 7}%`;
        drop.current.style.opacity = reach > 0 && reach < 1 ? "1" : "0";
      }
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
    const end = new IntersectionObserver(([e]) => e.isIntersecting && setDone(true), { threshold: 0.4 });
    if (finale.current) end.observe(finale.current);
    return () => {
      observer.disconnect();
      end.disconnect();
    };
  }, []);

  const badges = [t.production.sampleApproved, t.production.qcPassed, t.milestones.shipped, t.status.customs_clearance, t.milestones.delivered];

  return (
    <section id="how-it-works" className="relative px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <SectionHeading badge={dict.howItWorks.badge} title={dict.howItWorks.title} subtitle={dict.howItWorks.subtitle} />

      </div>

      {/* A night-blue stage: photos melt into it, one side then the other, joined by one gold thread. */}
      <div className="story-stage relative -mx-4 mt-12 text-white sm:-mx-6">
        <div aria-hidden className="pointer-events-none sticky top-1/2 z-20 h-0">
          <div className="absolute start-2 flex -translate-y-1/2 flex-col items-center gap-2 sm:start-6">
            {chapters.map((c, i) => <span key={c.title} className={`w-1.5 rounded-full transition-all duration-500 motion-reduce:transition-none ${i === active ? "h-8 bg-accent shadow-[0_0_12px_var(--accent)]" : "h-1.5 bg-white/40"}`} />)}
          </div>
        </div>

        <div ref={list} className="relative mx-auto max-w-6xl px-6 py-8 sm:px-14">
          <div aria-hidden className="pointer-events-none absolute inset-x-6 inset-y-8 max-md:start-auto max-md:end-1 max-md:w-4 sm:inset-x-14">
            <div ref={thread} className="absolute inset-0">
              <svg viewBox="0 0 100 700" preserveAspectRatio="none" className="story-thread h-full w-full rtl:-scale-x-100">
                <path ref={path} d={THREAD} />
              </svg>
            </div>
            <span ref={drop} className="story-drop opacity-0" />
          </div>

          <ol className="relative">
            {chapters.map((c, i) => (
              <li key={c.title} data-index={i} ref={(el) => { items.current[i] = el; }} aria-current={active === i ? "step" : undefined} className="story-row grid items-center gap-2 py-6 md:min-h-[24rem] md:grid-cols-2 md:gap-12 md:py-0">
                <div aria-hidden className={`story-frame ${i % 2 ? "" : "md:order-2"}`}>
                  <Photo index={i} />
                </div>
                <div className={`story-words ${i % 2 ? "md:ps-6" : "md:pe-6"}`}>
                  <div className="flex items-center gap-4">
                    <span dir="ltr" className="story-number font-display">{String(i + 1).padStart(2, "0")}</span>
                    <Art index={i} className={`icon-orb h-14 w-14 shrink-0 p-3 ${active === i ? "draw" : ""}`} />
                  </div>
                  <h3 className="font-display mt-3 text-2xl font-bold sm:text-4xl">{c.title}</h3>
                  <p className="mt-3 max-w-md text-base leading-relaxed text-white/80">{c.desc}</p>
                  {c.stages.length > 0 && (
                    <p className="mt-4 flex flex-wrap gap-2">
                      {c.stages.map((name) => <span key={name} className="story-chip">{name}</span>)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div ref={finale} className={`story-finale px-6 pb-16 pt-4 text-center ${done ? "on" : ""}`}>
          <p className="flex flex-wrap justify-center gap-3">
            {badges.map((name, i) => (
              <span key={name} className="story-badge" style={{ "--tilt": `${[-7, 5, -4, 6, -3][i]}deg`, "--wait": `${i * 0.18}s` } as CSSProperties}>✓ {name}</span>
            ))}
          </p>
          <a href={whatsappLink(dict.contact.whatsappMessage)} target="_blank" rel="noopener noreferrer" onClick={() => trackCtaClick("Process Story", window.location.pathname)} className="btn-primary story-cta mt-10 inline-flex max-w-full whitespace-normal!">
            <MessageCircle size={16} />
            {j.cta}
          </a>
        </div>
      </div>
    </section>
  );
}
