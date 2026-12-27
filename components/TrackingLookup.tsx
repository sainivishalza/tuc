"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Package, MapPin, Truck, Clock, FileSpreadsheet, FileText, Check, Radio, CalendarClock } from "lucide-react";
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

type ProductionMilestoneField =
  | "milestone_deposit_paid_at"
  | "milestone_sample_approved_at"
  | "milestone_production_started_at"
  | "milestone_qc_passed_at"
  | "milestone_ready_to_ship_at";

type ShippingMilestoneField =
  | "milestone_received_at"
  | "milestone_shipped_at"
  | "milestone_departed_at"
  | "milestone_arrived_at"
  | "milestone_out_for_delivery_at"
  | "milestone_delivered_at";

type MilestoneField = ProductionMilestoneField | ShippingMilestoneField;

function productionSteps(dict: Dictionary): { field: ProductionMilestoneField; label: string }[] {
  return [
    { field: "milestone_deposit_paid_at", label: dict.tracking.production.depositPaid },
    { field: "milestone_sample_approved_at", label: dict.tracking.production.sampleApproved },
    { field: "milestone_production_started_at", label: dict.tracking.production.productionStarted },
    { field: "milestone_qc_passed_at", label: dict.tracking.production.qcPassed },
    { field: "milestone_ready_to_ship_at", label: dict.tracking.production.readyToShip },
  ];
}

function shippingSteps(dict: Dictionary): { field: ShippingMilestoneField; label: string }[] {
  return [
    { field: "milestone_received_at", label: dict.tracking.milestones.received },
    { field: "milestone_shipped_at", label: dict.tracking.milestones.shipped },
    { field: "milestone_departed_at", label: dict.tracking.milestones.departed },
    { field: "milestone_arrived_at", label: dict.tracking.milestones.arrived },
    { field: "milestone_out_for_delivery_at", label: dict.tracking.milestones.outForDelivery },
    { field: "milestone_delivered_at", label: dict.tracking.milestones.delivered },
  ];
}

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
  const [downloading, setDownloading] = useState<DownloadState>(null);
  const [email, setEmail] = useState("");
  const [asking, setAsking] = useState<{ trackingNumber: string; kind: "excel" | "pdf" | "pod"; refused: boolean } | null>(null);

  const runSearch = useCallback(async (input: string) => {
    if (!input.trim()) return;
    setLoading(true);
    setSearched(true);
    const tracked = await trackShipments(input);
    setResults(tracked);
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
        {results.map((r) =>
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

      {hasAnyMilestone(shipment, productionSteps(dict)) && (
        <div className="mt-6 border-t border-border pt-5">
          <p className="font-display text-sm font-semibold">{dict.tracking.production.title}</p>
          <MilestoneTracker steps={productionSteps(dict)} shipment={shipment} />
        </div>
      )}

      {hasAnyMilestone(shipment, shippingSteps(dict)) && (
        <div className="mt-6 border-t border-border pt-5">
          <p className="font-display text-sm font-semibold">{dict.tracking.milestones.title}</p>
          <MilestoneTracker steps={shippingSteps(dict)} shipment={shipment} />
        </div>
      )}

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

function hasAnyMilestone(shipment: PublicShipment, steps: { field: MilestoneField }[]): boolean {
  return steps.some((s) => shipment[s.field] != null);
}

function MilestoneTracker({
  steps,
  shipment,
}: {
  steps: { field: MilestoneField; label: string }[];
  shipment: PublicShipment;
}) {
  const dates = steps.map((s) => shipment[s.field]);
  let lastDoneIndex = -1;
  dates.forEach((d, i) => {
    if (d) lastDoneIndex = i;
  });

  return (
    <div className="mt-4 flex items-start justify-between gap-1 overflow-x-auto pb-1">
      {steps.map((step, i) => {
        const date = dates[i];
        const done = i <= lastDoneIndex;
        const isCurrent = i === lastDoneIndex;
        return (
          <div key={step.field} className="flex flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span
                className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : done ? "bg-accent" : "bg-border"}`}
              />
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${
                  done ? "brand-gradient" : "bg-border text-muted"
                } ${isCurrent ? "ring-2 ring-accent/40 ring-offset-2 ring-offset-surface" : ""}`}
              >
                {done ? <Check size={14} /> : <span className="h-1.5 w-1.5 rounded-full bg-muted" />}
              </span>
              <span
                className={`h-0.5 flex-1 ${i === steps.length - 1 ? "opacity-0" : done && i < lastDoneIndex ? "bg-accent" : "bg-border"}`}
              />
            </div>
            <p className={`mt-2 max-w-[80px] text-[11px] font-medium ${done ? "text-foreground" : "text-muted"}`}>
              {step.label}
            </p>
            {date && <p className="mt-0.5 text-[10px] text-muted">{formatEventDate(date)}</p>}
          </div>
        );
      })}
    </div>
  );
}
