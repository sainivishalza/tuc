"use client";

import { datesOutOfOrder } from "@/lib/journey";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createShipment,
  updateShipment,
  uploadPackingList,
  removePackingList,
  uploadProofOfDelivery,
  removeProofOfDelivery,
  addShipmentEvent,
  addShipmentEventsBulk,
  deleteShipmentEvent,
  type BulkShipmentEventInput,
} from "@/lib/actions/shipments";
import { refreshShipmentFromApi } from "@/lib/actions/dhlSync";
import { parseTrackingUpdates } from "@/lib/trackingTextParser";
import type { Shipment, ShipmentStatus, Carrier, ShipmentEvent } from "@/lib/supabase/types";
import type { ShipmentCustomer } from "@/lib/actions/shipments";
import { Button, Card, inputClass, labelClass, fileInputClass } from "@/components/admin/ui";

const STATUS_OPTIONS: { value: ShipmentStatus; label: string }[] = [
  { value: "not_found", label: "Not found (no tracking data yet)" },
  { value: "not_shipped", label: "Order placed (not yet in production)" },
  { value: "in_production", label: "In production" },
  { value: "quality_check", label: "Quality check" },
  { value: "ready_to_ship", label: "Ready to ship" },
  { value: "in_transit", label: "In transit" },
  { value: "arrived", label: "Arrived (at destination port/country)" },
  { value: "customs_clearance", label: "Customs clearance" },
  { value: "customs_inspection", label: "Customs inspection" },
  { value: "delayed", label: "Delayed" },
  { value: "delivered", label: "Delivered" },
  { value: "exception", label: "Possible exception" },
];

type MilestoneKey =
  | "milestone_deposit_paid_at"
  | "milestone_sample_approved_at"
  | "milestone_production_started_at"
  | "milestone_qc_passed_at"
  | "milestone_ready_to_ship_at"
  | "milestone_received_at"
  | "milestone_shipped_at"
  | "milestone_departed_at"
  | "milestone_arrived_at"
  | "milestone_out_for_delivery_at"
  | "milestone_delivered_at";

const PRODUCTION_MILESTONES: { key: MilestoneKey; label: string }[] = [
  { key: "milestone_deposit_paid_at", label: "Deposit paid" },
  { key: "milestone_sample_approved_at", label: "Sample approved" },
  { key: "milestone_production_started_at", label: "Production started" },
  { key: "milestone_qc_passed_at", label: "QC passed" },
  { key: "milestone_ready_to_ship_at", label: "Ready to ship" },
];

const MILESTONES: { key: MilestoneKey; label: string }[] = [
  { key: "milestone_received_at", label: "Received (in storage)" },
  { key: "milestone_shipped_at", label: "Shipped (out of storage)" },
  { key: "milestone_departed_at", label: "Departed (place of dispatch)" },
  { key: "milestone_arrived_at", label: "Arrived (destination country)" },
  { key: "milestone_out_for_delivery_at", label: "Out for delivery" },
  { key: "milestone_delivered_at", label: "Delivered (signed)" },
];

const stepName = (key: string) => key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`);

function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocal(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatEventAt(iso: string): string {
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

export default function ShipmentForm({
  shipmentId,
  initial,
  carriers,
  customers,
  initialEvents,
}: {
  shipmentId?: string;
  initial?: Shipment;
  carriers: Carrier[];
  customers?: ShipmentCustomer[];
  initialEvents?: ShipmentEvent[];
}) {
  const router = useRouter();
  const [trackingNumber, setTrackingNumber] = useState(initial?.tracking_number ?? "");
  const [carrierId, setCarrierId] = useState(initial?.carrier_id ?? "");
  const [customerName, setCustomerName] = useState(initial?.customer_name ?? "");
  const [customerReference, setCustomerReference] = useState(initial?.customer_reference ?? "");
  const [customerEmail, setCustomerEmail] = useState(initial?.customer_email ?? "");
  const [carrierReferenceNo, setCarrierReferenceNo] = useState(initial?.carrier_reference_no ?? "");
  const [recipientPostalCode, setRecipientPostalCode] = useState(initial?.recipient_postal_code ?? "");
  const [destinationCountry, setDestinationCountry] = useState(initial?.destination_country ?? "");
  const [totalPieces, setTotalPieces] = useState(initial?.total_pieces?.toString() ?? "");
  const [currentLocation, setCurrentLocation] = useState(initial?.current_location ?? "");
  const [status, setStatus] = useState<ShipmentStatus>(initial?.status ?? "in_transit");
  const [statusNote, setStatusNote] = useState(initial?.status_note ?? "");
  const [milestones, setMilestones] = useState<Record<MilestoneKey, string>>({
    milestone_deposit_paid_at: toDatetimeLocal(initial?.milestone_deposit_paid_at),
    milestone_sample_approved_at: toDatetimeLocal(initial?.milestone_sample_approved_at),
    milestone_production_started_at: toDatetimeLocal(initial?.milestone_production_started_at),
    milestone_qc_passed_at: toDatetimeLocal(initial?.milestone_qc_passed_at),
    milestone_ready_to_ship_at: toDatetimeLocal(initial?.milestone_ready_to_ship_at),
    milestone_received_at: toDatetimeLocal(initial?.milestone_received_at),
    milestone_shipped_at: toDatetimeLocal(initial?.milestone_shipped_at),
    milestone_departed_at: toDatetimeLocal(initial?.milestone_departed_at),
    milestone_arrived_at: toDatetimeLocal(initial?.milestone_arrived_at),
    milestone_out_for_delivery_at: toDatetimeLocal(initial?.milestone_out_for_delivery_at),
    milestone_delivered_at: toDatetimeLocal(initial?.milestone_delivered_at),
  });
  const [visible, setVisible] = useState(initial?.visible ?? true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [hasExcel, setHasExcel] = useState(!!initial?.packing_list_excel_path);
  const [hasPdf, setHasPdf] = useState(!!initial?.packing_list_pdf_path);
  const [packingFile, setPackingFile] = useState<File | null>(null);
  const [uploadingPackingList, setUploadingPackingList] = useState(false);
  const [packingListError, setPackingListError] = useState("");

  const [hasPod, setHasPod] = useState(!!initial?.pod_file_path);
  const [podFile, setPodFile] = useState<File | null>(null);
  const [uploadingPod, setUploadingPod] = useState(false);
  const [podError, setPodError] = useState("");

  const [events, setEvents] = useState<ShipmentEvent[]>(initialEvents ?? []);
  const [newEventAt, setNewEventAt] = useState("");
  const [newEventDesc, setNewEventDesc] = useState("");
  const [addingEvent, setAddingEvent] = useState(false);
  const [eventError, setEventError] = useState("");

  const [pasteText, setPasteText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState("");
  const parsedUpdates = pasteText.trim() ? parseTrackingUpdates(pasteText) : [];

  const lastApiSyncAt = initial?.last_api_sync_at ?? null;
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");

  const selectedCarrier = carriers.find((c) => c.id === carrierId);
  const isApiLinked = !!selectedCarrier?.api_provider;
  const source = selectedCarrier?.api_provider === "ddu56" ? "DDU56" : "DHL";

  async function handleRefreshFromApi() {
    if (!shipmentId) return;
    setSyncing(true);
    setSyncMessage("");
    try {
      const result = await refreshShipmentFromApi(shipmentId);
      if (result.ok) {
        // A sync can touch status, location, milestones, and events all at
        // once — reload rather than patching each field individually so
        // every part of the form reflects what's now in the database.
        window.location.reload();
        return;
      }
      setSyncMessage(result.message);
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : `Failed to sync from ${source}.`);
    } finally {
      setSyncing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const input = {
        tracking_number: trackingNumber,
        carrier_id: carrierId || null,
        customer_name: customerName || null,
        customer_reference: customerReference || null,
        customer_email: customerEmail || null,
        carrier_reference_no: carrierReferenceNo || null,
        recipient_postal_code: recipientPostalCode || null,
        destination_country: destinationCountry || null,
        total_pieces: totalPieces ? Number(totalPieces) : null,
        current_location: currentLocation || null,
        status,
        status_note: statusNote || null,
        milestone_deposit_paid_at: fromDatetimeLocal(milestones.milestone_deposit_paid_at),
        milestone_sample_approved_at: fromDatetimeLocal(milestones.milestone_sample_approved_at),
        milestone_production_started_at: fromDatetimeLocal(milestones.milestone_production_started_at),
        milestone_qc_passed_at: fromDatetimeLocal(milestones.milestone_qc_passed_at),
        milestone_ready_to_ship_at: fromDatetimeLocal(milestones.milestone_ready_to_ship_at),
        milestone_received_at: fromDatetimeLocal(milestones.milestone_received_at),
        milestone_shipped_at: fromDatetimeLocal(milestones.milestone_shipped_at),
        milestone_departed_at: fromDatetimeLocal(milestones.milestone_departed_at),
        milestone_arrived_at: fromDatetimeLocal(milestones.milestone_arrived_at),
        milestone_out_for_delivery_at: fromDatetimeLocal(milestones.milestone_out_for_delivery_at),
        milestone_delivered_at: fromDatetimeLocal(milestones.milestone_delivered_at),
        visible,
      };

      const wasCreate = !shipmentId;
      let id = shipmentId;
      if (id) {
        await updateShipment(id, input);
      } else {
        id = await createShipment(input);
      }

      if (packingFile && id) {
        setUploadingPackingList(true);
        setPackingListError("");
        try {
          await uploadPackingList(id, packingFile);
        } catch (err) {
          setPackingListError(
            err instanceof Error ? err.message : "Packing list upload failed."
          );
          setUploadingPackingList(false);
          setSubmitting(false);
          return;
        }
        setUploadingPackingList(false);
      }

      if (podFile && id) {
        setUploadingPod(true);
        setPodError("");
        try {
          await uploadProofOfDelivery(id, podFile);
        } catch (err) {
          setPodError(err instanceof Error ? err.message : "Proof of delivery upload failed.");
          setUploadingPod(false);
          setSubmitting(false);
          return;
        }
        setUploadingPod(false);
      }

      if (wasCreate && id) {
        router.push(`/admin/shipments/${id}`);
      } else {
        router.push("/admin/shipments");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSubmitting(false);
    }
  }

  async function handleRemovePackingList() {
    if (!shipmentId) return;
    setPackingListError("");
    try {
      await removePackingList(shipmentId);
      setHasExcel(false);
      setHasPdf(false);
    } catch (err) {
      setPackingListError(err instanceof Error ? err.message : "Failed to remove packing list.");
    }
  }

  async function handleRemoveProofOfDelivery() {
    if (!shipmentId) return;
    setPodError("");
    try {
      await removeProofOfDelivery(shipmentId);
      setHasPod(false);
    } catch (err) {
      setPodError(err instanceof Error ? err.message : "Failed to remove proof of delivery.");
    }
  }

  async function handleAddEvent() {
    if (!shipmentId) return;
    setEventError("");
    const iso = fromDatetimeLocal(newEventAt);
    if (!iso) {
      setEventError("Date/time is required.");
      return;
    }
    if (!newEventDesc.trim()) {
      setEventError("Description is required.");
      return;
    }
    setAddingEvent(true);
    try {
      await addShipmentEvent(shipmentId, iso, newEventDesc);
      setEvents((prev) =>
        [
          { id: crypto.randomUUID(), shipment_id: shipmentId, event_at: iso, description: newEventDesc.trim(), created_at: new Date().toISOString() },
          ...prev,
        ].sort((a, b) => (a.event_at < b.event_at ? 1 : -1))
      );
      setNewEventAt("");
      setNewEventDesc("");
      router.refresh();
    } catch (err) {
      setEventError(err instanceof Error ? err.message : "Failed to add update.");
    } finally {
      setAddingEvent(false);
    }
  }

  async function handleImportPasted() {
    if (!shipmentId || parsedUpdates.length === 0) return;
    setImporting(true);
    setEventError("");
    setImportResult("");
    try {
      const payload: BulkShipmentEventInput[] = [];
      for (const u of parsedUpdates) {
        const iso = fromDatetimeLocal(u.localDateTime);
        if (iso) payload.push({ event_at: iso, description: u.description });
      }
      if (payload.length === 0) throw new Error("Couldn't read any valid dates from that text.");
      const result = await addShipmentEventsBulk(shipmentId, payload);
      setImportResult(
        result.added === 0
          ? "Nothing new to import — every line already matches an existing update."
          : `Imported ${result.added} new update${result.added === 1 ? "" : "s"}${
              result.skippedExisting ? ` (${result.skippedExisting} already on file, skipped).` : "."
            }`
      );
      if (result.insertedEvents.length > 0) {
        setEvents((prev) =>
          [...result.insertedEvents, ...prev].sort((a, b) => (a.event_at < b.event_at ? 1 : -1))
        );
      }
      setPasteText("");
      router.refresh();
    } catch (err) {
      setEventError(err instanceof Error ? err.message : "Failed to import updates.");
    } finally {
      setImporting(false);
    }
  }

  function handleFillCustomer(e: React.ChangeEvent<HTMLSelectElement>) {
    const key = e.target.value;
    const match = customers?.find((c) => (c.email || c.name) === key);
    if (match) {
      setCustomerName(match.name);
      setCustomerReference(match.reference ?? "");
      setCustomerEmail(match.email ?? "");
    }
    // Resets back to the placeholder — this picks a starting point for the
    // fields below, it isn't a persistent selection, so there's nothing to
    // keep "selected" once it's done its job. The fields themselves stay
    // ordinary editable inputs afterward, for when a customer's details
    // have since changed.
    e.target.value = "";
  }

  async function handleDeleteEvent(eventId: string) {
    setEventError("");
    try {
      await deleteShipmentEvent(eventId);
      setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      router.refresh();
    } catch (err) {
      setEventError(err instanceof Error ? err.message : "Failed to remove update.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Tracking number *</label>
          <input
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            placeholder="FZBZA0822039"
            required
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-gray-400">
            This is the number your customer uses to track — give it to them as soon as they
            place the order, so they can follow production too, not just shipping.
          </p>
        </div>
        <div>
          <label className={labelClass}>Carrier</label>
          <select value={carrierId} onChange={(e) => setCarrierId(e.target.value)} className={inputClass}>
            <option value="">— None —</option>
            {carriers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {isApiLinked && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-900">Live tracking via {source}</p>
              <p className="mt-0.5 text-[11px] text-emerald-800">
                {lastApiSyncAt
                  ? `Last synced ${formatEventAt(lastApiSyncAt)}. Status, location, milestones, and updates below are pulled from ${source} automatically.`
                  : `Not synced yet. Save the shipment first, then refresh to pull live status from ${source}.`}
              </p>
            </div>
            {shipmentId && (
              <button
                type="button"
                onClick={handleRefreshFromApi}
                disabled={syncing}
                className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {syncing ? "Syncing..." : `Refresh from ${source}`}
              </button>
            )}
          </div>
          {syncMessage && <p className="mt-2 text-xs text-emerald-900">{syncMessage}</p>}
        </div>
      )}

      <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
        The fields below are for you only — they never appear on the public tracking page,
        so you can tell whose parcel this is (and match it against the carrier&apos;s own
        system) without customers seeing each other&apos;s details.
      </div>

      {customers && customers.length > 0 && (
        <div>
          <label className={labelClass}>Fill from an existing customer</label>
          <select defaultValue="" onChange={handleFillCustomer} className={inputClass}>
            <option value="">— Pick a returning customer to fill in their details —</option>
            {customers.map((c) => (
              <option key={c.email || c.name} value={c.email || c.name}>
                {c.name}
                {c.email ? ` — ${c.email}` : ""}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-gray-400">
            Fills in the fields below from their last order — still editable afterward if any
            of their details have changed.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Customer name (private)</label>
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Thabo M."
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Your reference (private)</label>
          <input
            value={customerReference}
            onChange={(e) => setCustomerReference(e.target.value)}
            placeholder="e.g. order email, WhatsApp note"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Customer email (private)</label>
          <input
            type="email"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="e.g. customer@example.com"
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-gray-400">
            If set, the customer gets an email whenever the status changes or you add an update.
          </p>
        </div>
        <div>
          <label className={labelClass}>Carrier reference / waybill no. (private)</label>
          <input
            value={carrierReferenceNo}
            onChange={(e) => setCarrierReferenceNo(e.target.value)}
            placeholder="e.g. the carrier's own reference number"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Recipient postal code (private)</label>
          <input
            value={recipientPostalCode}
            onChange={(e) => setRecipientPostalCode(e.target.value)}
            placeholder="e.g. 2000"
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelClass}>Destination country</label>
          <input
            value={destinationCountry}
            onChange={(e) => setDestinationCountry(e.target.value)}
            placeholder="South Africa"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Total pieces</label>
          <input
            type="number"
            min="0"
            value={totalPieces}
            onChange={(e) => setTotalPieces(e.target.value)}
            placeholder="34"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Current location</label>
          <input
            value={currentLocation}
            onChange={(e) => setCurrentLocation(e.target.value)}
            placeholder="Nansha"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Status *</label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
          className={`max-w-xs ${inputClass}`}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className={labelClass}>Status note (optional)</label>
        <input
          value={statusNote}
          onChange={(e) => setStatusNote(e.target.value)}
          placeholder="e.g. Held for customs inspection, no issue reported yet — expect 2-3 extra days"
          className={inputClass}
        />
        <p className="mt-1 text-[11px] text-gray-400">
          Shown next to the status badge everywhere it appears, including the public tracking page —
          most useful on &ldquo;Delayed&rdquo; or &ldquo;Possible exception&rdquo;, where the badge alone
          doesn&apos;t say what&apos;s actually going on.
        </p>
      </div>

      <Card>
        <label className={labelClass}>
          Production progress (shown to the customer before it ships)
        </label>
        <p className="mb-3 text-[11px] text-gray-400">
          Give the customer this tracking number as soon as they place the order — filling in
          these steps as production happens lets them follow along from deposit to delivery with
          one code, without waiting for a shipment to exist yet.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTION_MILESTONES.map((m) => (
            <div key={m.key}>
              <label className="mb-1 block text-[11px] font-medium text-gray-600">{m.label}</label>
              <input
                type="datetime-local"
                value={milestones[m.key]}
                onChange={(e) =>
                  setMilestones((prev) => ({ ...prev, [m.key]: e.target.value }))
                }
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <label className={labelClass}>
          Milestone tracker (shown to the customer as a progress bar)
        </label>
        <p className="mb-3 text-[11px] text-gray-400">
          Leave a step blank if it hasn&apos;t happened yet. Filling one in marks that step complete
          on the public tracking page.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MILESTONES.map((m) => (
            <div key={m.key}>
              <label className="mb-1 block text-[11px] font-medium text-gray-600">{m.label}</label>
              <input
                type="datetime-local"
                value={milestones[m.key]}
                onChange={(e) =>
                  setMilestones((prev) => ({ ...prev, [m.key]: e.target.value }))
                }
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </Card>

      {datesOutOfOrder(milestones).length > 0 && (
        <p role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Please check the dates:{" "}
          {datesOutOfOrder(milestones)
            .map((w) => `${stepName(w.key)} is earlier than ${stepName(w.after)}`)
            .join("; ")}
          . You can still save.
        </p>
      )}

      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={visible}
          onChange={(e) => setVisible(e.target.checked)}
          className="h-4 w-4 rounded border-gray-300 text-brand-900 focus:ring-accent"
        />
        Visible on the public tracking page
      </label>

      <Card>
        <label className={labelClass}>
          Packing list (Excel — a matching PDF is generated automatically)
        </label>
        {(hasExcel || hasPdf) && !packingFile && (
          <div className="mb-3 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <span>A packing list is already uploaded (Excel + PDF available to the customer).</span>
            {shipmentId && (
              <button
                type="button"
                onClick={handleRemovePackingList}
                className="font-semibold text-emerald-900 underline"
              >
                Remove
              </button>
            )}
          </div>
        )}
        <input
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          onChange={(e) => setPackingFile(e.target.files?.[0] ?? null)}
          className={fileInputClass}
        />
        <p className="mt-1 text-[11px] text-gray-400">
          Upload the packing list as Excel (.xlsx). The customer will be able to download it as
          Excel or as an auto-generated PDF, whichever they prefer.
        </p>
        {uploadingPackingList && <p className="mt-2 text-xs text-gray-500">Uploading and converting…</p>}
        {packingListError && <p className="mt-2 text-xs text-red-500">{packingListError}</p>}
      </Card>

      <Card>
        <label className={labelClass}>Proof of delivery (photo or scanned signed receipt)</label>
        {hasPod && !podFile && (
          <div className="mb-3 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <span>A proof of delivery is uploaded and available to the customer.</span>
            {shipmentId && (
              <button
                type="button"
                onClick={handleRemoveProofOfDelivery}
                className="font-semibold text-emerald-900 underline"
              >
                Remove
              </button>
            )}
          </div>
        )}
        <input
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => setPodFile(e.target.files?.[0] ?? null)}
          className={fileInputClass}
        />
        <p className="mt-1 text-[11px] text-gray-400">
          Upload once the parcel is signed for — a photo of the signed waybill or delivery note
          works well. The customer will be able to view or download it from the tracking page.
        </p>
        {uploadingPod && <p className="mt-2 text-xs text-gray-500">Uploading…</p>}
        {podError && <p className="mt-2 text-xs text-red-500">{podError}</p>}
      </Card>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <Button type="submit" disabled={submitting} className="mt-2 w-fit">
        {submitting ? "Saving..." : shipmentId ? "Save changes" : "Create shipment"}
      </Button>

      {shipmentId && (
        <Card className="mt-2">
          <label className={labelClass}>
            Updates (shown to the customer as a timeline, most recent first)
          </label>
          <p className="mb-3 text-[11px] text-gray-400">
            Type each update in one language only — whatever language the customer selected the
            site in isn&apos;t translated for you, so keep it in plain English (or the language
            your customers actually read) rather than mixing languages in one line.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="sm:w-56">
              <label className="mb-1 block text-[11px] font-medium text-gray-600">Date/time</label>
              <input
                type="datetime-local"
                value={newEventAt}
                onChange={(e) => setNewEventAt(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-medium text-gray-600">Description</label>
              <input
                value={newEventDesc}
                onChange={(e) => setNewEventDesc(e.target.value)}
                placeholder="e.g. Customs clearance complete, released for delivery"
                className={inputClass}
              />
            </div>
            <Button type="button" onClick={handleAddEvent} disabled={addingEvent}>
              {addingEvent ? "Adding..." : "Add"}
            </Button>
          </div>

          <div className="mt-4 rounded-xl border border-gray-200 p-3">
            <label className="mb-1 block text-[11px] font-medium text-gray-600">
              Or paste a carrier&apos;s whole tracking history at once
            </label>
            <p className="mb-2 text-[11px] text-gray-400">
              Copy the list of dated updates straight off the carrier&apos;s own tracking page (e.g.
              &ldquo;2026-10-30 09:43 [South Africa] In customs clearance&rdquo;) and paste the whole
              block below — every dated line becomes its own update, in one go. Re-pasting later is
              safe: lines already on file are skipped automatically.
            </p>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={6}
              placeholder={"2026-10-30 09:43:01 [South Africa] In customs clearance (Clearing customs)\n2026-10-29 20:25:25 [South Africa] Actual Time of Arrival (Arrived at port)\n..."}
              className={`resize-none font-mono text-xs ${inputClass}`}
            />
            <div className="mt-2 flex items-center gap-3">
              <Button type="button" variant="secondary" size="sm" onClick={handleImportPasted} disabled={importing || parsedUpdates.length === 0}>
                {importing ? "Importing..." : `Import ${parsedUpdates.length || ""} update${parsedUpdates.length === 1 ? "" : "s"}`}
              </Button>
              {pasteText.trim() && parsedUpdates.length === 0 && (
                <p className="text-xs text-amber-600">Couldn&apos;t find any dated lines in that text.</p>
              )}
            </div>
            {importResult && <p className="mt-2 text-xs text-emerald-600">{importResult}</p>}
          </div>

          {eventError && <p className="mt-2 text-xs text-red-500">{eventError}</p>}

          {events.length > 0 ? (
            <ul className="mt-4 flex flex-col gap-2">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-sm"
                >
                  <div>
                    <p className="text-[11px] font-medium text-gray-500">{formatEventAt(ev.event_at)}</p>
                    <p className="text-gray-800">{ev.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev.id)}
                    className="shrink-0 text-xs font-semibold text-red-500 hover:text-red-700"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-gray-400">No updates yet.</p>
          )}
        </Card>
      )}
    </form>
  );
}
