import Link from "next/link";
import type { Locale } from "@/lib/i18n";

/** What shop owners ask first, each leading to the page that answers it. The answers are written in English only. */
export const BUYER_QUESTIONS: [question: string, path: string][] = [
  ["How much does a China sourcing agent cost?", "/blog/how-much-does-a-sourcing-agent-cost"],
  ["Is a sourcing agent better than Alibaba for a small shop?", "/blog/sourcing-agent-vs-alibaba-for-small-business"],
  ["Do I need a sourcing agent or a freight forwarder?", "/blog/sourcing-agent-vs-freight-forwarder"],
  ["How long does shipping take to my country?", "/shipping"],
  ["What does a pre-shipment inspection check?", "/blog/what-a-pre-shipment-inspection-actually-checks"],
  ["Which sourcing scams should I watch for?", "/blog/common-china-sourcing-scams-and-how-to-avoid-them"],
  ["How do I pay a factory safely?", "/blog/alibaba-trade-assurance-vs-escrow-vs-wire-transfer"],
  ["Can a shop order small quantities?", "/blog/understanding-moqs-and-how-to-negotiate"],
];

export default function BuyerQuestions({ locale }: { locale: Locale }) {
  if (locale !== "en") return null;
  return (
    <section className="px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-display text-xl font-semibold sm:text-2xl">Questions buyers ask</h2>
        <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
          {BUYER_QUESTIONS.map(([question, path]) => (
            <li key={path}>
              <Link href={`/${locale}${path}`} className="inline-flex min-h-11 items-center text-sm font-medium underline">{question}</Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
