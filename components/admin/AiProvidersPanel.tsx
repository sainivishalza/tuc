"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAiProvider, saveAiProvider, testAiProvider, type AiProviderView } from "@/lib/actions/aiProviders";
import { AI_PRESETS } from "@/lib/ai/presets";
import { Badge, Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

const blank = { id: undefined as string | undefined, name: "", base_url: "", model: "", api_key: "", is_active: true, chat_only: false, can_see: false, sort: 0 };

export default function AiProvidersPanel({ providers }: { providers: AiProviderView[] }) {
  const router = useRouter();
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const preset = AI_PRESETS.find((p) => form.base_url && new URL(p.baseUrl.replace("{ACCOUNT_ID}", "x")).host === form.base_url.split("/")[2]);
  const run = (work: () => Promise<{ ok: boolean; text: string }>) =>
    startTransition(async () => {
      try {
        setMessage(await work());
      } catch (err) {
        setMessage({ ok: false, text: err instanceof Error ? err.message : "Something went wrong." });
      }
      router.refresh();
    });
  const field = (key: "name" | "base_url" | "model" | "api_key", label: string, type = "text", list?: string) => (
    <div>
      <label className={labelClass} htmlFor={`ai-${key}`}>{label}</label>
      <input id={`ai-${key}`} type={type} list={list} autoComplete="off" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} />
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {message && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.text}</p>
      )}
      <Card className="overflow-x-auto">
        {providers.length === 0 ? (
          <EmptyState>No AI service yet. Add one below, starting with a free one.</EmptyState>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-gray-500">
              <tr><th className="py-2 pr-3">Service and model</th><th className="pr-3">Key</th><th className="pr-3">Status</th><th /></tr>
            </thead>
            <tbody>
              {providers.map((p) => (
                <tr key={p.id} className="border-t border-gray-100 align-top">
                  <td className="py-3 pr-3"><span className="font-semibold">{p.name}</span><br /><span className="text-xs text-gray-500">{p.model}</span></td>
                  <td className="pr-3 py-3 text-xs">{p.key_preview ?? "Add your key"}</td>
                  <td className="pr-3 py-3">
                    <Badge tone="neutral">{p.is_active ? (p.chat_only ? "Chat only" : "In use") : "Off"}</Badge>
                    {p.last_error && <p className="mt-1 text-xs text-red-700">{p.last_error}</p>}
                    {p.paused_until && new Date(p.paused_until) > new Date() && <p suppressHydrationWarning className="mt-1 text-xs text-amber-700">Resting until {new Date(p.paused_until).toLocaleString()}</p>}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <Button size="sm" variant="secondary" disabled={isPending || !p.key_preview} onClick={() => run(async () => { const r = await testAiProvider(p.id); return { ok: r.ok, text: r.message }; })}>Test</Button>{" "}
                    <Button size="sm" variant="secondary" disabled={isPending} onClick={() => setForm({ ...blank, id: p.id, name: p.name, base_url: p.base_url, model: p.model, is_active: p.is_active, chat_only: p.chat_only, can_see: p.can_see, sort: p.sort })}>Edit</Button>{" "}
                    <Button size="sm" variant="secondary" disabled={isPending} onClick={() => { if (confirm(`Delete ${p.name} (${p.model})?`)) run(async () => { await deleteAiProvider(p.id); return { ok: true, text: "Deleted." }; }); }}>Delete</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Card className="flex max-w-2xl flex-col gap-4">
        <h3 className="font-admin-display text-sm font-semibold text-gray-900">{form.id ? "Edit service" : "Add a service"}</h3>
        <div>
          <label className={labelClass} htmlFor="ai-preset">Company</label>
          <select id="ai-preset" className={inputClass} value={preset?.key ?? ""} onChange={(e) => { const next = AI_PRESETS.find((p) => p.key === e.target.value); if (next) setForm({ ...form, name: next.name, base_url: next.baseUrl, model: next.models[0] ?? "" }); }}>
            <option value="">Other (type it yourself)</option>
            {AI_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
          </select>
          {preset && <p className="mt-1 text-xs text-gray-500">{preset.note} Key: {preset.keys}</p>}
        </div>
        {field("name", "Name")}
        {field("base_url", "Address (base URL)")}
        {field("model", "Model", "text", "ai-models")}
        <datalist id="ai-models">{preset?.models.map((m) => <option key={m} value={m} />)}</datalist>
        {field("api_key", form.id ? "API key (leave empty to keep the saved one)" : "API key", "password")}
        <div>
          <label className={labelClass} htmlFor="ai-sort">Order (1 is tried first)</label>
          <input id="ai-sort" type="number" value={form.sort} onChange={(e) => setForm({ ...form, sort: Number(e.target.value) })} className={inputClass} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> In use</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.chat_only} onChange={(e) => setForm({ ...form, chat_only: e.target.checked })} /> Keep for the chat box</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.can_see} onChange={(e) => setForm({ ...form, can_see: e.target.checked })} /> This model can see pictures (for photo search and photo descriptions)</label>
        <div className="flex gap-2">
          <Button size="sm" disabled={isPending} onClick={() => run(async () => { const r = await saveAiProvider(form); if (r.error) return { ok: false, text: r.error }; setForm(blank); return { ok: true, text: "Saved." }; })}>{isPending ? "Working…" : "Save"}</Button>
          {form.id && <Button size="sm" variant="secondary" onClick={() => setForm(blank)}>Cancel</Button>}
        </div>
      </Card>
    </div>
  );
}
