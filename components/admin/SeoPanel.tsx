"use client";

import { useState, useTransition } from "react";
import { checkSearchConsole, saveGscClient, saveSearchSettings, saveSourcingDetails, type Saved } from "@/lib/actions/seo";
import { setFlag } from "@/lib/actions/flags";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";
import { DETAIL_FIELDS, type SourcingDetails } from "@/lib/sourcingDetails.shared";
import { locales } from "@/lib/i18n";
import type { GscPage } from "@/lib/gsc";

const heading = "font-admin-display text-sm font-semibold text-gray-900";
const LABELS: Record<(typeof DETAIL_FIELDS)[number], string> = { moq: "MOQ range", lead_time: "Lead time", price_range: "Price range", included: "What is included", not_included: "What is not included", suits: "Who it suits", not_suits: "Who it does not suit" };

function useSave() {
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();
  const run = (action: () => Promise<Saved | { error?: string }>) =>
    start(async () => {
      const result = await action();
      setMessage("message" in result ? result.message : (result.error ?? "Done."));
    });
  return { message, busy, run };
}

function SearchSettings({ initial }: { initial: Parameters<typeof saveSearchSettings>[0] }) {
  const [values, setValues] = useState(initial);
  const { message, busy, run } = useSave();
  const field = (key: keyof typeof values, label: string, hint: string) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} placeholder={hint} className={inputClass} />
    </label>
  );
  return (
    <Card className="flex max-w-2xl flex-col gap-3">
      <h2 className={heading}>Bing and company profiles</h2>
      {field("bing_verification", "Bing verification code", "the content= value of msvalidate.01")}
      {field("linkedin_url", "LinkedIn page", "https://…")}
      {field("youtube_url", "YouTube channel", "https://…")}
      {field("google_business_url", "Google Business Profile", "https://…")}
      <div><Button size="sm" disabled={busy} onClick={() => run(() => saveSearchSettings(values))}>Save</Button></div>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
    </Card>
  );
}

function PageFactsForm({ pages, rows }: { pages: { slug: string; name: string }[]; rows: SourcingDetails[] }) {
  const empty = (slug: string, locale: string) => rows.find((r) => r.slug === slug && r.locale === locale) ?? ({ slug, locale, video_url: "", ...Object.fromEntries(DETAIL_FIELDS.map((f) => [f, ""])) } as Omit<SourcingDetails, "updated_at">);
  const [values, setValues] = useState(() => empty(pages[0]?.slug ?? "", "en"));
  const { message, busy, run } = useSave();
  return (
    <Card className="flex max-w-2xl flex-col gap-3">
      <h2 className={heading}>Facts on a sourcing page</h2>
      <p className="text-xs text-gray-500">Only what you fill in is shown. Leave a field empty if you are not sure of it.</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={labelClass}>Page</span>
          <select value={values.slug} onChange={(e) => setValues(empty(e.target.value, values.locale))} className={inputClass}>{pages.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select>
        </label>
        <label className="block"><span className={labelClass}>Language</span>
          <select value={values.locale} onChange={(e) => setValues(empty(values.slug, e.target.value))} className={inputClass}>{locales.map((l) => <option key={l} value={l}>{l}</option>)}</select>
        </label>
      </div>
      {DETAIL_FIELDS.map((f) => (
        <label key={f} className="block"><span className={labelClass}>{LABELS[f]}</span>
          <textarea rows={2} value={values[f]} onChange={(e) => setValues({ ...values, [f]: e.target.value })} className={inputClass} />
        </label>
      ))}
      <label className="block"><span className={labelClass}>YouTube video (optional)</span>
        <input value={values.video_url} onChange={(e) => setValues({ ...values, video_url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" className={inputClass} />
      </label>
      <div><Button size="sm" disabled={busy || !values.slug} onClick={() => run(() => saveSourcingDetails(values))}>Save page facts</Button></div>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
    </Card>
  );
}

function SearchConsole({ gsc }: { gsc: { on: boolean; clientId: string; hasSecret: boolean; connected: boolean; report: GscPage[] | null; checkedAt: string | null } }) {
  const [clientId, setClientId] = useState(gsc.clientId);
  const [secret, setSecret] = useState("");
  const { message, busy, run } = useSave();
  return (
    <Card className="flex max-w-2xl flex-col gap-3">
      <h2 className={heading}>Google Search Console: {gsc.on ? (gsc.connected ? "on and connected" : "on, not connected") : "off"}</h2>
      <p className="text-xs text-gray-500">Once a week, lists pages that people see in Google but rarely open, with the searches. Read only. Nothing is asked of Google while it is off.</p>
      <div><Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => setFlag("searchConsole", !gsc.on))}>{gsc.on ? "Switch off" : "Switch on"}</Button></div>
      {gsc.on && (
        <>
          <p className="text-xs text-gray-500">In Google Cloud, make an OAuth client of type Web, add <code>https://theuniquechoice.com/api/admin/gsc/callback</code> as a redirect address, and paste its two values here.</p>
          <label className="block"><span className={labelClass}>Client ID</span><input value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputClass} /></label>
          <label className="block"><span className={labelClass}>Client secret{gsc.hasSecret ? " (saved, leave empty to keep)" : ""}</span><input type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} className={inputClass} /></label>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={() => run(() => saveGscClient(clientId, secret))}>Save</Button>
            {gsc.clientId && gsc.hasSecret && <Button size="sm" variant="secondary" onClick={() => window.location.assign("/api/admin/gsc/connect")}>{gsc.connected ? "Connect again" : "Connect Google"}</Button>}
            {gsc.connected && <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(checkSearchConsole)}>Check now</Button>}
          </div>
        </>
      )}
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      {gsc.report && (
        <ul className="flex flex-col gap-2 text-xs">
          {gsc.report.length === 0 && <li className="text-gray-500">No page stands out.</li>}
          {gsc.report.map((p) => (
            <li key={p.page} className="border-b border-gray-100 pb-2 last:border-0">
              <p className="break-all font-semibold text-gray-900">{p.page}</p>
              <p className="text-gray-600">{p.impressions} seen, {p.clicks} opened, place {p.position}</p>
              <p className="text-gray-500">{p.queries.join(" · ")}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function SeoPanel(props: { settings: Parameters<typeof saveSearchSettings>[0]; pages: { slug: string; name: string }[]; rows: SourcingDetails[]; gsc: Parameters<typeof SearchConsole>[0]["gsc"] }) {
  return (
    <div className="flex flex-col gap-4">
      <SearchSettings initial={props.settings} />
      <PageFactsForm pages={props.pages} rows={props.rows} />
      <SearchConsole gsc={props.gsc} />
    </div>
  );
}
