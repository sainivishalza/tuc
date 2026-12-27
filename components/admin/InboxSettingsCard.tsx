"use client";

import { useState, type ReactNode } from "react";
import { postToFacebookPage, saveInboxSettings, type InboxSettingsView } from "@/lib/actions/inbox";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, inputClass, labelClass } from "@/components/admin/ui";

function Section({ title, on, children }: { title: string; on: boolean; children: ReactNode }) {
  return (
    <details className="border-t border-gray-200 py-1">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-gray-900">{title}<Badge tone={on ? "success" : "neutral"}>{on ? "Connected" : "Not connected"}</Badge></summary>
      <div className="flex flex-col gap-4 pb-4 pt-2">{children}</div>
    </details>
  );
}

export default function InboxSettingsCard({ settings, onClose }: { settings: InboxSettingsView; onClose: () => void }) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [post, setPost] = useState("");
  const { message, isPending, run } = useRun();
  const { saved } = settings;
  const field = (key: string, label: string, secret: boolean, current: string | boolean = "") => (
    <div>
      <label className={labelClass} htmlFor={`inbox-${key}`}>{label}</label>
      {/* new-password: the browser must not fill in the admin's own sign-in here. */}
      <input id={`inbox-${key}`} type={secret ? "password" : "text"} autoComplete={secret ? "new-password" : "off"} data-1p-ignore data-lpignore="true" placeholder={current === true ? "Saved. Leave empty to keep it." : current || ""} value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} />
    </div>
  );
  const save = () => run(async () => {
    const r = await saveInboxSettings(form);
    if (!r.error) setForm({});
    return r.error ?? "Saved.";
  });

  return (
    <Card className="max-w-3xl">
      <div className="flex items-center justify-between gap-3 pb-3">
        <h2 className="font-admin-display text-lg text-gray-900">Connections</h2>
        <Button size="sm" variant="secondary" onClick={onClose}>Close</Button>
      </div>
      <Section title="Mailbox" on={!!settings.imap_user && saved.imap_password}>
        {field("imap_user", "Mailbox address", false, settings.imap_user)}
        {field("imap_password", "Mailbox password", true, saved.imap_password)}
      </Section>
      <Section title="Facebook and Instagram" on={saved.meta_app_secret && saved.meta_page_token}>
        <p className="text-sm text-gray-600">In Meta, set the webhook address to <span className="break-all font-mono text-xs">https://theuniquechoice.com/api/webhooks/meta</span> with this verify token: <span className="break-all font-mono text-xs">{settings.meta_verify_token}</span></p>
        {field("meta_app_secret", "Meta app secret", true, saved.meta_app_secret)}
        {field("meta_page_token", "Facebook Page token", true, saved.meta_page_token)}
        {field("instagram_id", "Instagram business account ID, for planned posts", false, settings.instagram_id)}
      </Section>
      <Section title="WhatsApp" on={!!settings.whatsapp_phone_id && saved.whatsapp_token}>
        {field("whatsapp_phone_id", "WhatsApp phone number ID", false, settings.whatsapp_phone_id)}
        {field("whatsapp_token", "WhatsApp token", true, saved.whatsapp_token)}
        {field("whatsapp_template", "Template name for shipment updates", false, settings.whatsapp_template)}
        <p className="text-sm text-gray-600">Meta must approve this template first. It needs two places to fill: {"{{1}}"} is the tracking number and {"{{2}}"} is the status.</p>
      </Section>
      <Section title="Google sign-in for clients" on={!!settings.google_client_id && saved.google_client_secret}>
        <p className="text-sm text-gray-600">In Google Cloud, set the return address to <span className="break-all font-mono text-xs">https://theuniquechoice.com/api/google-sign-in/callback</span></p>
        {field("google_client_id", "Google client ID", false, settings.google_client_id)}
        {field("google_client_secret", "Google client secret", true, saved.google_client_secret)}
      </Section>
      <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 py-4">
        <Button disabled={isPending || !Object.values(form).some((v) => v.trim())} onClick={save}>Save connections</Button>
        {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      </div>
      {saved.meta_page_token && (
        <details className="border-t border-gray-200 pt-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-gray-900">Post to your Facebook Page</summary>
          <textarea aria-label="Post text" rows={4} value={post} onChange={(e) => setPost(e.target.value)} className={`mt-2 ${inputClass}`} />
          <Button size="sm" className="mt-2" disabled={isPending || !post.trim()} onClick={() => { if (confirm("Publish this on your public Facebook Page?")) run(async () => { const r = await postToFacebookPage(post); if (r.ok) setPost(""); return r.message; }); }}>Publish</Button>
        </details>
      )}
    </Card>
  );
}
