import type { Dictionary } from "@/lib/i18n";
import { DETAIL_LABELS, filledDetails, type SourcingDetails } from "@/lib/sourcingDetails.shared";

/** Only filled fields are shown; with none filled there is no block at all. */
export default function PageFacts({ dict, details }: { dict: Dictionary; details: SourcingDetails | null }) {
  const fields = filledDetails(details);
  if (!fields.length) return null;
  return (
    <section className="px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-display text-xl font-semibold sm:text-2xl">{dict.seo.detailsTitle}</h2>
        <dl className="glass-strong mt-4 flex flex-col gap-4 rounded-2xl p-5">
          {fields.map((f) => (
            <div key={f}>
              <dt className="font-display text-sm font-semibold">{dict.seo[DETAIL_LABELS[f]]}</dt>
              <dd className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted">{details![f]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
