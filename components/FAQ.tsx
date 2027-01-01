import { Plus } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { SectionHeading } from "./Services";

/** Native disclosure: every answer is in the server's HTML, closed ones are only hidden, and no script is needed. */
export default function FAQ({ dict }: { dict: Dictionary }) {
  return (
    <section id="faq" className="below-fold relative px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <SectionHeading badge={dict.faq.badge} title={dict.faq.title} />

        <div className="mt-10 flex flex-col gap-3">
          {dict.faq.items.map((item, i) => (
            <details key={item.q} open={i === 0} className="glass-strong group overflow-hidden rounded-2xl open:ring-1 open:ring-accent/20">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-start group-open:bg-accent/[0.03] [&::-webkit-details-marker]:hidden">
                <span className="font-display text-base font-medium sm:text-lg">{item.q}</span>
                <Plus size={18} aria-hidden className="shrink-0 text-accent transition-transform group-open:rotate-45" />
              </summary>
              <p className="px-5 pb-4 text-sm leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
