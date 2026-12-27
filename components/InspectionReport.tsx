import Image from "next/image";
import { RESULT_LABELS, type Inspection } from "@/lib/crm/inspections";

const TONE = { pending: "bg-gray-100 text-gray-700", passed: "bg-emerald-100 text-emerald-800", failed: "bg-red-100 text-red-800" };

export default function InspectionReport({ report }: { report: Inspection }) {
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 text-gray-900">
      <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold">Inspection on {new Date(report.inspected_on).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}<span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[report.result]}`}>{RESULT_LABELS[report.result]}</span></h3>
      <p className="mt-1 text-sm text-gray-500">{[report.inspector && `By ${report.inspector}`, report.place].filter(Boolean).join(" · ")}</p>
      {report.summary && <p className="mt-3 whitespace-pre-wrap text-sm">{report.summary}</p>}
      {report.points.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          {report.points.map((p, i) => <li key={i}><span className={p.ok ? "font-semibold text-emerald-700" : "font-semibold text-red-700"}>{p.ok ? "OK" : "Problem"}</span> {p.label}{p.note ? `: ${p.note}` : ""}</li>)}
        </ul>
      )}
      {report.photos.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {report.photos.map((_, n) => <a key={n} href={`/api/inspection-photo/${report.id}/${n}`} target="_blank" rel="noopener noreferrer"><Image unoptimized src={`/api/inspection-photo/${report.id}/${n}`} alt={`Inspection photo ${n + 1}`} width={400} height={300} className="h-32 w-full rounded-lg object-cover" /></a>)}
        </div>
      )}
    </article>
  );
}
