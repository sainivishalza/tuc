"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { findCompanies, saveSearchKey, type Found } from "@/lib/actions/finder";
import NeedsSummary from "@/components/admin/NeedsSummary";
import InquiryBox from "@/components/admin/InquiryBox";
import { addEmailProspect } from "@/lib/actions/emailCampaigns";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function FinderPanel({ hasKey }: { hasKey: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState("supplier");
  const [what, setWhat] = useState("");
  const [where, setWhere] = useState("");
  const [key, setKey] = useState("");
  const [results, setResults] = useState<Found[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const query = [what, kind === "supplier" ? "manufacturer supplier" : "importer distributor", where].filter(Boolean).join(" ");
  const run = (work: () => Promise<void>) =>
    startTransition(async () => {
      try {
        setMessage(null);
        await work();
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Something went wrong.");
      }
    });

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex max-w-2xl flex-col gap-3">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await findCompanies(query); setResults(r.error ? null : r.results); setMessage(r.error ?? null); }); }}>
          <div>
            <label className={labelClass} htmlFor="find-kind">Looking for</label>
            <select id="find-kind" className={inputClass} value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="supplier">Suppliers</option>
              <option value="client">Possible clients</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="find-what">Product</label>
            <input id="find-what" required value={what} onChange={(e) => setWhat(e.target.value)} placeholder="LED desk lamps" className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="find-where">Country or city</label>
            <input id="find-where" value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Shenzhen" className={inputClass} />
          </div>
          <div><Button size="sm" type="submit" disabled={isPending || !hasKey}>{isPending ? "Searching…" : "Search"}</Button></div>
        </form>
        <details open={!hasKey}>
          <summary className="cursor-pointer text-xs font-semibold text-gray-600">{hasKey ? "Change the search key" : "Add your Serper search key first"}</summary>
          <div className="mt-2 flex gap-2">
            <input type="password" autoComplete="off" aria-label="Serper key" value={key} onChange={(e) => setKey(e.target.value)} className={inputClass} />
            <Button size="sm" type="button" variant="secondary" disabled={isPending} onClick={() => run(async () => { const r = await saveSearchKey(key); setMessage(r.error ?? "Key saved."); if (!r.error) { setKey(""); router.refresh(); } })}>Save</Button>
          </div>
        </details>
        {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
      </Card>

      {results && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-gray-500">Check each company before writing to it. Adding puts it in Email, Prospects. An email goes only when you press Send: one per address, 10 a day.</p>
          {results.length === 0 && <Card className="p-4 text-sm text-gray-600">No company sites found. Try other words.</Card>}
          {results.map((r) => (
            <Card key={r.domain} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">{r.name}</p>
                <p className="break-all text-xs text-gray-500">
                  <a href={r.page ?? `https://${r.domain}`} target="_blank" rel="noopener noreferrer" className="underline">{r.domain}</a>
                  {" · "}{r.email ?? "No email found"}
                </p>
              </div>
              <Button size="sm" variant="secondary" disabled={isPending || !r.email || r.already} onClick={() => run(async () => { await addEmailProspect(r.email!, r.name, `${kind}: ${query} (${r.domain})`); setResults((all) => all!.map((x) => (x.domain === r.domain ? { ...x, already: true } : x))); })}>
                {r.already ? "In the list" : "Add to prospects"}
              </Button>
              <NeedsSummary domain={r.domain} />
              {r.email && <InquiryBox kind={kind === "client" ? "client" : "supplier"} company={r.name} email={r.email} product={what} />}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
