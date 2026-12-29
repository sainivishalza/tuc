"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Package, MapPin, Truck, Clock, FileSpreadsheet, FileText, Check, Radio, CalendarClock, Link2, Share2, MessageCircle } from "lucide-react";
import {
  trackShipments,
  getPackingListUrl,
  getProofOfDeliveryUrl,
  type TrackedShipmentResult,
} from "@/lib/actions/shipments";
import type { Dictionary } from "@/lib/i18n";
import type { PublicShipment, ShipmentEvent } from "@/lib/supabase/types";
import { STATUS_COLORS } from "@/lib/shipmentStatus";
import { expectedArrival } from "@/lib/shipmentWatch";
import { journey, PRODUCTION_STAGES, type Stage, type StageKey } from "@/lib/journey";
import { whatsappLink } from "@/lib/whatsapp";

function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type DownloadState = { trackingNumber: string; kind: "excel" | "pdf" | "pod" } | null;

export default function TrackingLookup({ dict }: { dict: Dictionary }) {
  const searchParams = useSearchParams();
  // Lazy initializer, not an effect + setState — lets an email/WhatsApp
  // notification link (?number=...) pre-fill the box instead of dropping
  // the customer on an empty search.
  const [value, setValue] = useState(() => searchParams.get("number") ?? "");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<TrackedShipmentResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [tab, setTab] = useState(0);
  const [downloading, setDownloading] = useState<DownloadState>(null);
  const [email, setEmail] = useState("");
  const [asking, setAsking] = useState<{ trackingNumber: string; kind: "excel" | "pdf" | "pod"; refused: boolean } | null>(null);

  const runSearch = useCallback(async (input: string) => {
    if (!input.trim()) return;
    setLoading(true);
    setSearched(true);
    const tracked = await trackShipments(input);
    setResults(tracked);
    setTab(0);
    setLoading(false);
  }, []);

  useEffect(() => {
    const number = searchParams.get("number");
    // Deliberate fetch-on-mount-from-URL, not a case the "don't setState in
    // an effect" rule is meant to catch — there's no React state this can
    // be derived from during render; it depends on the URL at mount time.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (number) runSearch(number);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runSearch(value);
  }

  async function handleDownload(trackingNumber: string, kind: "excel" | "pdf" | "pod") {
    setDownloading({ trackingNumber, kind });
    try {
      const { url, problem } =
        kind === "pod"
          ? await getProofOfDeliveryUrl(trackingNumber, email)
          : await getPackingListUrl(trackingNumber, kind, email);
      if (problem === "email" || problem === "refused") setAsking({ trackingNumber, kind, refused: problem === "refused" });
      if (!url) return;
      setAsking(null);

      // Fetch and save via a same-origin blob URL rather than
      // navigating to the signed URL directly — a cross-origin link's
      // `download` attribute is ignored by browsers, so a direct
      // navigation opens the file (or blanks the page) instead of
      // downloading it and saving it under a sensible filename.
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download =
        kind === "excel"
          ? "packing-list.xlsx"
          : kind === "pdf"
            ? "packing-list.pdf"
            : `proof-of-delivery.${blob.type.split("/")[1] || "pdf"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div>
      <form method="post" onSubmit={handleSubmit} className="mx-auto flex max-w-xl flex-col gap-3 sm:flex-row sm:items-start">
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label={dict.tracking.inputPlaceholder}
          placeholder={dict.tracking.inputPlaceholder}
          required
          rows={1}
          className="glass-strong flex-1 resize-none rounded-2xl px-5 py-3.5 text-sm outline-none focus:ring-2 focus:ring-accent/40 sm:rounded-full"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full sm:w-auto"
        >
          <Search size={16} />
          {dict.tracking.button}
        </button>
      </form>
      <p className="mx-auto mt-2 max-w-xl text-center text-xs text-muted sm:text-start">
        {dict.tracking.multiHint}
      </p>

      {searched && !loading && results.length === 0 && (
        <div className="glass-strong mx-auto mt-8 max-w-xl rounded-2xl p-6 text-center text-sm text-muted">
          {dict.tracking.notFound}
        </div>
      )}

      {asking && (
        <form method="post" onSubmit={(e) => { e.preventDefault(); handleDownload(asking.trackingNumber, asking.kind); }} className="glass-strong mx-auto mt-8 flex max-w-xl flex-col gap-3 rounded-2xl p-6">
          <label htmlFor="document-email" className="text-sm font-medium">{dict.tracking.documentEmail} <span className="text-muted">({asking.trackingNumber})</span></label>
          <input id="document-email" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-border bg-surface px-4 py-3 text-base text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent" />
          {asking.refused && <p role="alert" className="text-sm text-[var(--color-error)]">{dict.tracking.documentRefused}</p>}
          <button type="submit" disabled={downloading !== null} className="btn-primary w-fit">{dict.tracking.documentButton}</button>
        </form>
      )}

      <div className="mx-auto mt-8 flex max-w-xl flex-col gap-6">
        {results.length > 1 && (
          <div role="group" aria-label={dict.journey.tabs} className="flex gap-2 overflow-x-auto p-1">
            {results.map((r, i) => (
              <button key={r.trackingNumber} type="button" aria-current={i === tab ? "true" : undefined} onClick={() => setTab(i)} className={`min-h-11 shrink-0 rounded-full border px-4 text-xs font-semibold ${i === tab ? "border-accent bg-accent/10" : "border-border"}`}>
                <span dir="ltr">{r.trackingNumber}</span>
              </button>
            ))}
          </div>
        )}
        {results.slice(tab, tab + 1).map((r) =>
          r.shipment ? (
            <ShipmentResultCard
              key={r.trackingNumber}
              dict={dict}
              shipment={r.shipment}
              events={r.events}
              downloading={downloading?.trackingNumber === r.trackingNumber ? downloading.kind : null}
              onDownload={(kind) => handleDownload(r.trackingNumber, kind)}
            />
          ) : (
            <div key={r.trackingNumber} className="glass-strong rounded-2xl p-6 text-center">
              <p className="font-display text-sm font-semibold">{r.trackingNumber}</p>
              <p className="mt-2 text-sm text-muted">{dict.tracking.notFound}</p>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function ShipmentResultCard({
  dict,
  shipment,
  events,
  downloading,
  onDownload,
}: {
  dict: Dictionary;
  shipment: PublicShipment;
  events: ShipmentEvent[];
  downloading: "excel" | "pdf" | "pod" | null;
  onDownload: (kind: "excel" | "pdf" | "pod") => void;
}) {
  const trip = journey(shipment as unknown as Parameters<typeof journey>[0]);
  const expected = expectedArrival(shipment.status, events);
  // A date that has passed tells the customer nothing; the admin page lists such shipments.
  const arrival = expected && expected >= new Date().toISOString().slice(0, 10) ? expected : null;
  return (
    <div className="glass-strong rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-display text-lg font-semibold">{shipment.tracking_number}</p>
          {shipment.carrier_api_provider && (
            <span className="flex items-center gap-1 rounded-full bg-yellow-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-yellow-800">
              <Radio size={10} />
              {dict.tracking.liveTracking}
            </span>
          )}
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATUS_COLORS[shipment.status]}`}>
          {dict.tracking.status[shipment.status]}
        </span>
      </div>
      {shipment.status_note && <p className="mt-2 text-sm text-muted">{shipment.status_note}</p>}

      {trip.started && (
        <>
          <p className="mt-4 text-sm font-semibold">{dict.journey.percent.replace("{n}", String(trip.percent))}</p>
          <div role="progressbar" aria-label={dict.journey.title} aria-valuenow={trip.percent} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-2 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-accent transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${trip.percent}%` }} />
          </div>
          <RouteStrip from={dict.journey.origin} to={shipment.destination_country} stages={trip.stages} />
        </>
      )}
      <Actions dict={dict} number={shipment.tracking_number} />

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {shipment.destination_country && (
          <Detail icon={<MapPin size={15} />} label={dict.tracking.destinationLabel} value={shipment.destination_country} />
        )}
        {shipment.current_location && (
          <Detail icon={<Truck size={15} />} label={dict.tracking.locationLabel} value={shipment.current_location} />
        )}
        {arrival && (
          <Detail icon={<CalendarClock size={15} />} label={dict.tracking.arrivalLabel} value={new Date(`${arrival}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })} />
        )}
        {shipment.total_pieces != null && (
          <Detail icon={<Package size={15} />} label={dict.tracking.piecesLabel} value={String(shipment.total_pieces)} />
        )}
        {shipment.carrier_name && (
          <Detail icon={<Truck size={15} />} label={dict.tracking.carrierLabel} value={shipment.carrier_name} />
        )}
      </div>

      <Timeline dict={dict} stages={trip.stages} />

      <div className="mt-6 border-t border-border pt-5">
        <p className="font-display text-sm font-semibold">{dict.tracking.updatesTitle}</p>
        {events.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-3">
            {events.map((ev) => (
              <li key={ev.id} className="flex gap-3">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    <Clock size={12} />
                    {formatEventDate(ev.event_at)}
                  </p>
                  <p className="mt-0.5 text-sm">{ev.description}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-muted">{dict.tracking.noUpdates}</p>
        )}
        {shipment.carrier_api_provider && shipment.last_api_sync_at && shipment.status !== "delivered" && (
          <p className="mt-3 text-xs text-muted">{dict.tracking.lastChecked}: {formatEventDate(shipment.last_api_sync_at)}</p>
        )}
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <p className="font-display text-sm font-semibold">{dict.tracking.packingListTitle}</p>
        {shipment.has_excel || shipment.has_pdf ? (
          <>
            <p className="mt-1 text-xs text-muted">{dict.tracking.packingListSubtitle}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              {shipment.has_excel && (
                <button
                  onClick={() => onDownload("excel")}
                  disabled={downloading === "excel"}
                  className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold transition hover:border-accent hover:text-accent disabled:opacity-60"
                >
                  <FileSpreadsheet size={14} />
                  {dict.tracking.downloadExcel}
                </button>
              )}
              {shipment.has_pdf && (
                <button
                  onClick={() => onDownload("pdf")}
                  disabled={downloading === "pdf"}
                  className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold transition hover:border-accent hover:text-accent disabled:opacity-60"
                >
                  <FileText size={14} />
                  {dict.tracking.downloadPdf}
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="mt-1 text-xs text-muted">{dict.tracking.noPackingList}</p>
        )}
      </div>

      {shipment.has_pod && (
        <div className="mt-6 border-t border-border pt-5">
          <p className="font-display text-sm font-semibold">{dict.tracking.podTitle}</p>
          <div className="mt-3">
            <button
              onClick={() => onDownload("pod")}
              disabled={downloading === "pod"}
              className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold transition hover:border-accent hover:text-accent disabled:opacity-60"
            >
              <FileText size={14} />
              {dict.tracking.downloadPod}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-accent">{icon}</span>
      <div>
        <p className="text-xs text-muted">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

/** China to the destination. The marker follows the shipping steps only: nothing has moved while it is being made. */
function RouteStrip({ from, to, stages }: { from: string; to: string | null; stages: Stage[] }) {
  if (!to) return null;
  const moving = stages.slice(PRODUCTION_STAGES.length);
  const at = (moving.filter((x) => x.done || x.current).length / moving.length) * 100;
  return (
    <div className="mt-4" aria-hidden>
      <div className="relative mx-2 h-6">
        <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-border" />
        <span className="absolute start-0 top-1/2 h-0.5 bg-accent" style={{ width: `${at}%` }} />
        <span className="absolute start-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-brand-navy" />
        <span className="absolute end-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-brand-navy bg-surface" />
        <span className="absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-4 border-surface bg-accent shadow" style={{ insetInlineStart: `calc(${at}% - 0.625rem)` }} />
      </div>
      <div className="flex justify-between gap-4 text-xs font-medium text-muted">
        <span>{from}</span>
        <span className="text-end">{to}</span>
      </div>
    </div>
  );
}

function Actions({ dict, number }: { dict: Dictionary; number: string }) {
  const [copied, setCopied] = useState(false);
  const link = () => `${window.location.origin}${window.location.pathname}?number=${encodeURIComponent(number)}`;
  const style = "flex min-h-11 items-center gap-1.5 rounded-full border border-border px-4 text-xs font-semibold transition hover:border-accent hover:text-accent";
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" className={style} onClick={() => navigator.clipboard.writeText(link()).then(() => setCopied(true), () => setCopied(false))}>
        <Link2 size={14} />
        <span role="status">{copied ? dict.journey.copied : dict.journey.copy}</span>
      </button>
      <button type="button" className={style} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(link())}`, "_blank", "noopener")}>
        <Share2 size={14} />
        {dict.journey.share}
      </button>
      <a className={style} target="_blank" rel="noopener noreferrer" href={whatsappLink(dict.journey.helpMessage.replace("{number}", number))}>
        <MessageCircle size={14} />
        {dict.journey.help}
      </a>
    </div>
  );
}

function Timeline({ dict, stages }: { dict: Dictionary; stages: Stage[] }) {
  if (!stages.some((x) => x.done || x.current)) return null;
  const label = (key: StageKey): string =>
    key === "customs"
      ? dict.tracking.status.customs_clearance
      : ({ ...dict.tracking.production, ...dict.tracking.milestones } as Record<string, string>)[key];
  return (
    <div className="mt-6 border-t border-border pt-5">
      <p className="font-display text-sm font-semibold">{dict.journey.title}</p>
      <ol className="mt-4">
        {stages.map((x, i) => (
          <li key={x.key} aria-current={x.current ? "step" : undefined} className="relative flex gap-3 pb-4 last:pb-0">
            {i < stages.length - 1 && <span aria-hidden className={`absolute start-3.5 top-7 h-full w-0.5 -translate-x-1/2 rtl:translate-x-1/2 ${x.done && !x.current ? "bg-accent" : "bg-border"}`} />}
            <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${x.done ? "brand-gradient text-white" : "border border-border bg-surface"} ${x.current ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}>
              {x.done ? <Check size={14} /> : <span className={`h-2 w-2 rounded-full ${x.current ? "bg-accent" : "bg-border"}`} />}
            </span>
            <span className="pt-1">
              <span className={`block text-sm ${x.current ? "font-bold" : x.done ? "font-medium" : "text-muted"}`}>{label(x.key)}</span>
              {x.date && <span className="block text-xs text-muted">{formatEventDate(x.date)}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
