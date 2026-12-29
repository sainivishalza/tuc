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
  // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; no image service needed
  return <img src={`/story/step-${index + 1}.webp`} alt="" width={900} height={640} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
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

        <div className="mt-12 lg:grid lg:grid-cols-2 lg:gap-14">
          <ol className="relative flex flex-col gap-6 ps-6 lg:gap-0">
            <span aria-hidden className="absolute bottom-0 start-1 top-0 w-0.5 rounded-full bg-border">
              <span className="block w-full rounded-full bg-accent transition-[height] duration-500 motion-reduce:transition-none" style={{ height: `${((active + 1) / chapters.length) * 100}%` }} />
            </span>
            {chapters.map((c, i) => (
              <li key={c.title} data-index={i} ref={(el) => { items.current[i] = el; }} className="flex lg:min-h-[46vh] lg:items-center">
                <button
                  type="button"
                  aria-current={active === i ? "step" : undefined}
                  onClick={() => items.current[i]?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
                  className={`glass-strong w-full rounded-2xl p-5 text-start transition duration-300 motion-reduce:transition-none ${active === i ? "ring-1 ring-accent/50 lg:shadow-lg" : "lg:opacity-60"}`}
                >
                  <span className="relative mb-4 block overflow-hidden rounded-xl lg:hidden">
                    <Photo index={i} className="aspect-[3/2] w-full" />
                    <span className="absolute bottom-2 end-2 rounded-xl bg-white/90 p-1.5 shadow">
                      <Art index={i} className={`h-11 w-12 ${active === i ? "draw" : ""}`} />
                    </span>
                  </span>
                  <span className="eyebrow accent-text text-xs" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display mt-1 block text-lg font-semibold">{c.title}</span>
                  <span className="mt-1.5 block text-sm leading-relaxed text-muted">{c.desc}</span>
                  {c.stages.length > 0 && (
                    <span className="mt-3 flex flex-wrap gap-2">
                      {c.stages.map((name) => <span key={name} className="rounded-full border border-border px-2.5 py-1 text-xs font-medium">{name}</span>)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>

          <div className="hidden lg:block">
            <div className="sticky top-28">
              <div className="relative h-[28rem] overflow-hidden rounded-3xl bg-brand-navy shadow-xl">
                {chapters.map((c, i) => (
                  <div key={c.title} className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${active === i ? "opacity-100" : "opacity-0"}`}>
                    <Photo index={i} className={`h-full w-full transition-transform duration-[6000ms] ease-out motion-reduce:transition-none ${active === i ? "scale-110" : "scale-100"}`} />
                    <span className="absolute bottom-4 end-4 rounded-2xl bg-white/90 p-3 shadow-lg">
                      <Art index={i} className={`h-20 w-[5.5rem] ${active === i ? "draw" : ""}`} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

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
