"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { postToFacebookPage, saveInboxSettings, type InboxSettingsView } from "@/lib/actions/inbox";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function InboxSettingsCard({ settings }: { settings: InboxSettingsView }) {
  const router = useRouter();
  const [form, setForm] = useState<Record<string, string>>({});
  const [post, setPost] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const field = (key: string, label: string, secret: boolean, saved = false) => (
    <div>
      <label className={labelClass} htmlFor={`inbox-${key}`}>{label}{saved ? " (saved; leave empty to keep)" : ""}</label>
      <input id={`inbox-${key}`} type={secret ? "password" : "text"} autoComplete="off" value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} />
    </div>
  );

  return (
    <Card className="flex max-w-2xl flex-col gap-3">
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-gray-900">Connect mail, Facebook, Instagram, WhatsApp and Google sign-in</summary>
        <div className="mt-3 flex flex-col gap-3">
          {field("imap_user", `Mailbox address${settings.imap_user ? ` (now ${settings.imap_user})` : ""}`, false)}
          {field("imap_password", "Mailbox password", true, settings.saved.imap_password)}
          <p className="text-xs text-gray-500">For Meta, set the webhook address to https://theuniquechoice.com/api/webhooks/meta with this verify token: <span className="break-all font-mono">{settings.meta_verify_token}</span></p>
          {field("meta_app_secret", "Meta app secret", true, settings.saved.meta_app_secret)}
          {field("meta_page_token", "Facebook Page token", true, settings.saved.meta_page_token)}
          {field("whatsapp_phone_id", `WhatsApp phone number ID${settings.whatsapp_phone_id ? ` (now ${settings.whatsapp_phone_id})` : ""}`, false)}
          {field("whatsapp_token", "WhatsApp token", true, settings.saved.whatsapp_token)}
          {field("whatsapp_template", `WhatsApp template name for shipment updates${settings.whatsapp_template ? ` (now ${settings.whatsapp_template})` : ""}`, false)}
          <p className="text-xs text-gray-500">Meta must approve this template first. It needs two places to fill: {"{{1}}"} is the tracking number and {"{{2}}"} is the status.</p>
          {field("instagram_id", `Instagram business account ID, for planned posts${settings.instagram_id ? ` (now ${settings.instagram_id})` : ""}`, false)}
          {field("google_client_id", `Google client ID, for client sign-in${settings.google_client_id ? ` (now ${settings.google_client_id})` : ""}`, false)}
          {field("google_client_secret", "Google client secret", true, settings.saved.google_client_secret)}
          <p className="text-xs text-gray-500">In Google Cloud, set the return address to <span className="break-all font-mono">https://theuniquechoice.com/api/google-sign-in/callback</span>. The button shows once both are saved.</p>
          <div><Button size="sm" disabled={isPending} onClick={() => startTransition(async () => { const r = await saveInboxSettings(form); setMessage(r.error ?? "Saved."); if (!r.error) { setForm({}); router.refresh(); } })}>Save</Button></div>
        </div>
      </details>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-gray-900">Post to your Facebook Page</summary>
        <div className="mt-3 flex flex-col gap-2">
          <textarea aria-label="Post text" rows={4} value={post} onChange={(e) => setPost(e.target.value)} className={inputClass} />
          <div><Button size="sm" disabled={isPending || !post.trim()} onClick={() => { if (confirm("Publish this on your public Facebook Page?")) startTransition(async () => { const r = await postToFacebookPage(post); setMessage(r.message); if (r.ok) setPost(""); }); }}>Publish</Button></div>
        </div>
      </details>
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
    </Card>
  );
}
