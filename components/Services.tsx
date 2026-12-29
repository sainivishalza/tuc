import {
  Factory,
  Truck,
  Package,
  ClipboardCheck,
  ShieldCheck,
  Lock,
  SearchCheck,
  MessageSquareText,
  Handshake,
  PackageCheck,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import Reveal from "./Reveal";
import TiltCard from "./TiltCard";
import ServiceIllustration from "./ServiceIllustration";

const icons = [
  Factory,
  Truck,
  Package,
  ClipboardCheck,
  ShieldCheck,
  Lock,
  SearchCheck,
  MessageSquareText,
  Handshake,
  PackageCheck,
];

export default function Services({ dict }: { dict: Dictionary }) {
  return (
    <section id="services" className="relative px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          badge={dict.services.badge}
          title={dict.services.title}
          subtitle={dict.services.subtitle}
        />

        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {dict.services.items.map((item, i) => {
            const Icon = icons[i % icons.length];
            return (
              <Reveal
                key={item.title}
                delay={(i % 5) * 0.08}
              >
                <TiltCard className="glass-strong card group flex h-full items-start gap-4 sm:flex-col sm:items-stretch sm:gap-5">
                  <div className="flex shrink-0 items-start justify-between">
                    <ServiceIllustration icon={Icon} />
                    <span className="section-number hidden text-2xl sm:inline">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.desc}</p>
                  </div>
                </TiltCard>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function SectionHeading({
  badge,
  title,
  subtitle,
}: {
  badge: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <span className="eyebrow accent-text mx-auto inline-block text-sm sm:text-base">{badge}</span>
      <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
        {title}
      </h2>
      <div className="mx-auto mt-4 h-px w-14 bg-accent" />
      {subtitle && <p className="mt-5 text-sm text-muted sm:text-base">{subtitle}</p>}
    </Reveal>
  );
}
