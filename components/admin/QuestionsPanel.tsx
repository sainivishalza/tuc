"use client";

import { useState } from "react";
import Link from "next/link";
import { answerQuestion, type AdminQuestion } from "@/lib/actions/productQuestions";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

function Question({ q }: { q: AdminQuestion }) {
  const [question, setQuestion] = useState(q.question);
  const [answer, setAnswer] = useState(q.answer);
  const [emailIt, setEmailIt] = useState(false);
  const { message, isPending, run } = useRun();
  const save = (status: "published" | "refused") => {
    if (emailIt && status === "published" && !confirm(`Email this answer to ${q.email}?`)) return;
    run(async () => (await answerQuestion(q.id, { question, answer, status, emailIt })).message);
  };
  return (
    <Card className="flex flex-col gap-3">
      <p className="text-sm text-gray-600"><Badge tone={q.status === "published" ? "success" : q.status === "new" ? "warning" : "neutral"}>{q.status === "new" ? "Waiting" : q.status === "published" ? "On the site" : "Refused"}</Badge> {q.name}{q.email ? ` (${q.email})` : ""}, <Link href={`/en/products/${q.product_id}`} className="underline">{q.product || "product"}</Link></p>
      <div><label className={labelClass} htmlFor={`q-${q.id}`}>Question, as shown on the site</label><textarea id={`q-${q.id}`} rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} className={inputClass} /></div>
      <div><label className={labelClass} htmlFor={`a-${q.id}`}>Answer</label><textarea id={`a-${q.id}`} rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} className={inputClass} /></div>
      {q.email && <label className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={emailIt} onChange={(e) => setEmailIt(e.target.checked)} className="h-4 w-4 accent-accent" />Also email the answer to {q.email}</label>}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={isPending || !answer.trim()} onClick={() => save("published")}>Publish</Button>
        <Button size="sm" variant="secondary" disabled={isPending} onClick={() => save("refused")}>{q.status === "published" ? "Take off the site" : "Refuse"}</Button>
        {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      </div>
    </Card>
  );
}

export default function QuestionsPanel({ questions }: { questions: AdminQuestion[] }) {
  if (!questions.length) return <EmptyState>No questions yet. Visitors can ask on every product page.</EmptyState>;
  const order = { new: 0, published: 1, refused: 2 };
  return <div className="flex max-w-3xl flex-col gap-3">{[...questions].sort((a, b) => order[a.status] - order[b.status]).map((q) => <Question key={q.id} q={q} />)}</div>;
}
