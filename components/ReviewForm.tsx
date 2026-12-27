"use client";

import { useState, useTransition } from "react";
import { submitReview } from "@/lib/actions/clientLinks";

export default function ReviewForm({ token }: { token: string }) {
  const [rating, setRating] = useState("5");
  const [quote, setQuote] = useState("");
  const [company, setCompany] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const input = "w-full rounded-xl border border-border bg-surface p-3 text-sm";

  if (result?.ok) return <p role="status" className="mt-6 text-sm font-semibold">{result.message}</p>;
  return (
    <form method="post" className="mt-6 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); startTransition(async () => setResult(await submitReview(token, { quote, company, rating: Number(rating) }))); }}>
      <label htmlFor="review-rating" className="text-sm font-semibold">Rating</label>
      <select id="review-rating" value={rating} onChange={(e) => setRating(e.target.value)} className={input}>
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} out of 5</option>)}
      </select>
      <label htmlFor="review-text" className="text-sm font-semibold">Your review</label>
      <textarea id="review-text" required rows={4} maxLength={600} value={quote} onChange={(e) => setQuote(e.target.value)} className={input} />
      <label htmlFor="review-company" className="text-sm font-semibold">Company (optional)</label>
      <input id="review-company" value={company} onChange={(e) => setCompany(e.target.value)} className={input} />
      <div><button type="submit" disabled={isPending} className="btn-primary">Send review</button></div>
      {result && <p role="status" className="text-sm">{result.message}</p>}
    </form>
  );
}
