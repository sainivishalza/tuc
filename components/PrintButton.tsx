"use client";

/** The browser's own print window saves a PDF, in any language. */
export default function PrintButton({ label }: { label: string }) {
  return <button type="button" onClick={() => window.print()} className="no-print text-sm font-semibold underline">{label}</button>;
}
