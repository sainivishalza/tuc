"use client";

import { useState, useTransition } from "react";
import { askQuestion, type PublicQuestion } from "@/lib/actions/productQuestions";
import type { Dictionary } from "@/lib/i18n";

const field = "w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none";

export default function ProductQuestions({ productId, questions, t }: { productId: string; questions: PublicQuestion[]; t: Dictionary["extra"] }) {
  const [state, setState] = useState<"" | "sent" | "failed">("");
  const [isPending, startTransition] = useTransition();
  return (
    <section className="no-print mt-10">
      <h2 className="font-display text-xl font-semibold">{t.qaTitle}</h2>
      {questions.length > 0 && (
        <dl className="mt-4 flex flex-col gap-5">
          {questions.map((q) => (
            <div key={q.id} className="border-t border-border pt-4">
              <dt className="text-sm font-semibold" dir="auto">{q.question} <span className="font-normal text-muted">({q.name})</span></dt>
              <dd className="mt-1.5 whitespace-pre-wrap text-sm text-muted" dir="auto">{q.answer}</dd>
            </div>
          ))}
        </dl>
      )}
      {state === "sent" ? <p role="status" className="mt-4 text-sm">{t.qaSent}</p> : (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold underline">{t.qaCta}</summary>
          <form method="post"
            className="mt-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const get = (key: string) => String(data.get(key) ?? "");
              startTransition(async () => setState((await askQuestion(productId, { name: get("name"), email: get("email"), question: get("question") })).ok ? "sent" : "failed"));
            }}
          >
            <div className="sm:col-span-2"><label htmlFor="qa-text" className="mb-1 block text-sm font-medium">{t.qaQuestion}</label><textarea id="qa-text" name="question" required minLength={5} maxLength={600} rows={3} className={field} /></div>
            <div><label htmlFor="qa-name" className="mb-1 block text-sm font-medium">{t.qaName}</label><input id="qa-name" name="name" required maxLength={60} autoComplete="given-name" className={field} /></div>
            <div><label htmlFor="qa-email" className="mb-1 block text-sm font-medium">{t.qaEmail}</label><input id="qa-email" name="email" type="email" autoComplete="email" className={field} /></div>
            <div className="sm:col-span-2"><button type="submit" disabled={isPending} className="btn-primary px-5 py-2.5 text-sm">{t.qaSend}</button><p className="mt-2 text-xs text-muted">{t.qaNote}</p>{state === "failed" && <p role="alert" className="mt-2 text-xs text-red-600">{t.failed}</p>}</div>
          </form>
        </details>
      )}
    </section>
  );
}
