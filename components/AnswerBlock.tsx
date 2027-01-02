import { jsonLdHtml } from "@/lib/jsonLd";
import { answerSchema, type Answer } from "@/lib/answerBlocks";

/**
 * Questions people type into Google, each answered in the first two sentences under its own heading, rendered on the
 * server so search and AI engines read it. The FAQ markup repeats exactly this text.
 */
export default function AnswerBlock({ items, title }: { items: Answer[]; title: string }) {
  const schema = answerSchema(items);
  if (!schema) return null;
  return (
    <section className="px-4 pb-12 sm:px-6" data-answer-block aria-label={title}>
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-accent-ink">{title}</p>
        <div className={`mt-4 grid gap-4 ${items.length > 1 ? "sm:grid-cols-2" : ""}`}>
          {items.map((a) => (
            <article key={a.question} className="glass-strong rounded-2xl border-t-4 border-accent p-6 transition-shadow duration-300 hover:shadow-lg" data-answer>
              <h2 className="font-display text-lg font-semibold leading-snug">{a.question}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">{a.answer}</p>
            </article>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(schema) }} />
    </section>
  );
}
