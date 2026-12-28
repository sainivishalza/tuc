"use client";

import { useState, type ReactNode } from "react";
import { checkConnections, checkVideoServer, dismissComment, draftRepliesNow, makeDraftsNow, makeWorkerKey, retryVideo, saveSocialSettings, sendCommentReply, stopEverything, testApprovalMessage, type SocialAdminView } from "@/lib/actions/social";
import { PLATFORM_NAMES, PLATFORMS, type Platform } from "@/lib/socialPlatforms";
import { useRun } from "@/components/admin/useRun";
import Toast from "@/components/admin/Toast";
import { Badge, Button, Card, inputClass, labelClass } from "@/components/admin/ui";

function Section({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <details className="border-t border-gray-200 py-1">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-gray-900">{title}{badge}</summary>
      <div className="flex flex-col gap-4 pb-4 pt-2">{children}</div>
    </details>
  );
}

const HELP: Record<Platform, string> = {
  facebook: "Uses the Facebook Page token saved in Inbox settings. Photo, carousel, Reel and text-with-link posts.",
  instagram: "Uses the Page token and the Instagram account ID saved in Inbox settings. The account must be a business account joined to the Facebook Page. Photo, carousel and Reel posts.",
  youtube: "Video posts only, as Shorts. Until Google checks your API project, uploads stay private, so keep the privacy on Private until then.",
  pinterest: "Photo and carousel pins with a link to the product. Make an app on developers.pinterest.com and a board for the products.",
  tiktok: "Video posts only. Until TikTok checks the app, posts can be seen only by you. TikTok does not work in India.",
  linkedin: "Text-with-link and photo posts on a LinkedIn company page.",
};

export default function SocialAgentPanel({ view, youtube }: { view: SocialAdminView; youtube: "connected" | "failed" | null }) {
  const { settings, saved, meta } = view;
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [places, setPlaces] = useState<Record<Platform, boolean>>(Object.fromEntries(PLATFORMS.map((p) => [p, settings.platforms[p].on])) as Record<Platform, boolean>);
  const [checks, setChecks] = useState<{ place: string; ok: boolean; message: string }[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [workerKey, setWorkerKey] = useState("");
  const { message, isPending, run } = useRun();
  const val = (key: string, fallback: unknown) => (key in form ? form[key] : fallback);
  const set = (key: string, value: unknown) => setForm({ ...form, [key]: value });
  const text = (key: string, label: string, current: string, hint = "") => (
    <div>
      <label className={labelClass} htmlFor={`social-${key}`}>{label}</label>
      <input id={`social-${key}`} value={String(val(key, current))} placeholder={hint} onChange={(e) => set(key, e.target.value)} className={inputClass} />
    </div>
  );
  const secret = (key: keyof SocialAdminView["saved"], label: string) => (
    <div>
      <label className={labelClass} htmlFor={`social-${key}`}>{label}</label>
      <input id={`social-${key}`} type="password" autoComplete="new-password" data-1p-ignore data-lpignore="true" placeholder={saved[key] ? "Saved. Leave empty to keep it." : ""} value={String(form[key] ?? "")} onChange={(e) => set(key, e.target.value)} className={inputClass} />
    </div>
  );
  const tick = (key: string, label: string, current: boolean) => (
    <label className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={val(key, current) === true} onChange={(e) => set(key, e.target.checked)} className="h-4 w-4 accent-accent" />{label}</label>
  );
  const onOff = (p: Platform) => (
    <label className="flex items-center gap-2 text-sm font-semibold text-gray-900"><input type="checkbox" checked={places[p]} onChange={(e) => setPlaces({ ...places, [p]: e.target.checked })} className="h-4 w-4 accent-accent" />Post to {PLATFORM_NAMES[p]}</label>
  );
  const save = () => run(async () => {
    const r = await saveSocialSettings({ ...form, platforms: Object.fromEntries(PLATFORMS.map((p) => [p, { on: places[p] }])) });
    if (!r.error) setForm({});
    return r.error ?? "Saved.";
  });
  const badge = (p: Platform) => <Badge tone={settings.platforms[p].on ? "success" : "neutral"}>{settings.platforms[p].on ? "On" : "Off"}</Badge>;

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {!view.postsSwitchOn && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Planned posts are switched off in Switches, so nothing goes out even after you approve it.</p>}
      {youtube === "connected" && <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">YouTube is connected.</p>}
      {youtube === "failed" && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">YouTube did not connect. Check the Google client ID and secret, and that the return address below is added in Google Cloud.</p>}
      <Toast message={message} />

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Places to post</h2>
        <Section title={PLATFORM_NAMES.facebook} badge={badge("facebook")}>
          <p className="text-sm text-gray-600">{HELP.facebook}</p>
          {onOff("facebook")}
          <p className="text-sm text-gray-700">Page token: {meta.pageToken ? "saved" : "not saved yet, add it in Inbox, Connections"}</p>
        </Section>
        <Section title={PLATFORM_NAMES.instagram} badge={badge("instagram")}>
          <p className="text-sm text-gray-600">{HELP.instagram}</p>
          {onOff("instagram")}
          <p className="text-sm text-gray-700">Page token: {meta.pageToken ? "saved" : "not saved yet"}. Instagram account ID: {meta.instagramId ? "saved" : "not saved yet, add it in Inbox, Connections"}.</p>
        </Section>
        <Section title={PLATFORM_NAMES.youtube} badge={badge("youtube")}>
          <p className="text-sm text-gray-600">{HELP.youtube}</p>
          {onOff("youtube")}
          <p className="text-sm text-gray-600">In Google Cloud, switch on the YouTube Data API and add this return address: <span className="break-all font-mono text-xs">https://theuniquechoice.com/api/admin/youtube/callback</span>. {meta.googleSignIn ? "Leave the client ID and secret empty to use the ones saved for Google sign-in." : ""}</p>
          {text("youtube_client_id", "Google client ID", settings.youtube_client_id)}
          {secret("youtube_client_secret", "Google client secret")}
          <div>
            <label className={labelClass} htmlFor="social-youtube_privacy">Who can see new Shorts</label>
            <select id="social-youtube_privacy" value={String(val("youtube_privacy", settings.youtube_privacy))} onChange={(e) => set("youtube_privacy", e.target.value)} className={inputClass}><option value="private">Private (until Google checks the project)</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select>
          </div>
          <p className="text-sm text-gray-700">{saved.youtube_refresh_token ? "Your channel is connected." : "Not connected yet."} Save the client ID and secret first, then connect your channel.</p>
          <Button size="sm" variant="secondary" onClick={() => { window.location.href = "/api/admin/youtube/start"; }}>{saved.youtube_refresh_token ? "Connect YouTube again" : "Connect YouTube"}</Button>
        </Section>
        <Section title={PLATFORM_NAMES.pinterest} badge={badge("pinterest")}>
          <p className="text-sm text-gray-600">{HELP.pinterest}</p>
          {onOff("pinterest")}
          {text("pinterest_board_id", "Board ID", settings.pinterest_board_id)}
          {secret("pinterest_token", "Access token")}
          <p className="text-sm text-gray-600">An access token lasts 30 days. Add these three as well, and the site makes a new one by itself:</p>
          {text("pinterest_app_id", "App ID", settings.pinterest_app_id)}
          {secret("pinterest_app_secret", "App secret")}
          {secret("pinterest_refresh_token", "Refresh token")}
        </Section>
        <Section title={PLATFORM_NAMES.tiktok} badge={badge("tiktok")}>
          <p className="text-sm text-gray-600">{HELP.tiktok}</p>
          {onOff("tiktok")}
          {text("tiktok_client_key", "Client key", settings.tiktok_client_key)}
          {secret("tiktok_client_secret", "Client secret")}
          {secret("tiktok_token", "Access token")}
          {secret("tiktok_refresh_token", "Refresh token")}
        </Section>
        <Section title={PLATFORM_NAMES.linkedin} badge={badge("linkedin")}>
          <p className="text-sm text-gray-600">{HELP.linkedin}</p>
          {onOff("linkedin")}
          {text("linkedin_org_id", "Company page ID (the number in the page's admin address)", settings.linkedin_org_id)}
          {secret("linkedin_token", "Access token (lasts 60 days)")}
        </Section>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Daily drafts</h2>
        <div className="flex flex-col gap-3">
          {tick("drafts_on", "Write drafts from live products every day", settings.drafts_on)}
          <p className="text-sm text-gray-600">Products with photos that were not posted in the last 30 days are used, newest first. Each draft waits in Social posts for your approval. Prices are never written; posts ask buyers to message for the price and minimum order.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className={labelClass} htmlFor="social-drafts_per_day">Drafts a day</label><input id="social-drafts_per_day" type="number" min={1} max={20} value={String(val("drafts_per_day", settings.drafts_per_day))} onChange={(e) => set("drafts_per_day", Number(e.target.value))} className={inputClass} /></div>
            <div><label className={labelClass} htmlFor="social-draft_hour">Write them at (hour, India time)</label><input id="social-draft_hour" type="number" min={0} max={23} value={String(val("draft_hour", settings.draft_hour))} onChange={(e) => set("draft_hour", Number(e.target.value))} className={inputClass} /></div>
            {text("post_time", "Post at (India time)", settings.post_time, "18:30")}
          </div>
          <div>
            <label className={labelClass} htmlFor="social-language">Language</label>
            <select id="social-language" value={String(val("language", settings.language))} onChange={(e) => set("language", e.target.value)} className={inputClass}><option value="en">English</option><option value="hi">Hindi</option><option value="both">English and Hindi</option></select>
          </div>
          {text("tone", "Tone", settings.tone, "simple, friendly, for business buyers")}
          {text("hashtags", "Hashtags on every post", settings.hashtags, "#TheUniqueChoice #Sourcing")}
          {text("banned_words", "Words a draft must never use (comma between them)", settings.banned_words)}
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await makeDraftsNow()).message)}>Write today&apos;s drafts now</Button>
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Approval on WhatsApp</h2>
        <div className="flex flex-col gap-3">
          {tick("notify_on", "Send me a WhatsApp message when new drafts are waiting", settings.notify_on)}
          <p className="text-sm text-gray-600">The message has the link to Social posts, where you approve, change or turn down each one. Nothing goes out from WhatsApp itself. Uses the WhatsApp token saved in Inbox settings{meta.whatsapp ? "" : ", which is not saved yet"}.</p>
          {text("approval_whatsapp", "Your WhatsApp number, with country code", settings.approval_whatsapp, "919896739100")}
          {text("approval_template", "Approved template name (optional)", settings.approval_template)}
          <p className="text-sm text-gray-600">Without a template, Meta delivers the message only within 24 hours of your own last message to the business number. A template needs one place to fill, {"{{1}}"}, the number of drafts.</p>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await testApprovalMessage()).message)}>Send me a test message</Button>
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Product videos</h2>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-gray-600">Short upright videos (Reels, Shorts, TikTok) made from a product&apos;s photos, with its name, &quot;Ask on WhatsApp for price and MOQ&quot; and the site address on every frame. When a supplier video is given, it is used instead, cut to 30 seconds, without its sound. Each finished video becomes a new draft in Social posts. Free: no paid service is used.</p>
          <div>
            <label className={labelClass} htmlFor="social-video_mode">Who makes the videos</label>
            <select id="social-video_mode" value={String(val("video_mode", settings.video_mode))} onChange={(e) => set("video_mode", e.target.value)} className={inputClass}>
              <option value="off">Nobody (off)</option>
              <option value="github">The free GitHub worker (recommended)</option>
              <option value="server">This server (only if FFmpeg is installed here)</option>
            </select>
          </div>
          <div><label className={labelClass} htmlFor="social-video_seconds">Seconds for each photo</label><input id="social-video_seconds" type="number" min={2} max={6} value={String(val("video_seconds", settings.video_seconds))} onChange={(e) => set("video_seconds", Number(e.target.value))} className={inputClass} /></div>
          {tick("videos_with_drafts", "Also make a video for each daily draft", settings.videos_with_drafts)}
          <details className="text-sm text-gray-700">
            <summary className="cursor-pointer font-semibold text-gray-900">Set up the free GitHub worker</summary>
            <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
              <li>Choose &quot;The free GitHub worker&quot; above and save.</li>
              <li>Press &quot;Make a worker key&quot; below and copy the key. It is shown only once.</li>
              <li>On GitHub, open the site&apos;s repository, then Settings, Secrets and variables, Actions, New repository secret. Name it VIDEO_WORKER_TOKEN and paste the key.</li>
              <li>The worker then looks for new videos every 30 minutes. To start it at once, open Actions, &quot;Social videos&quot;, Run workflow.</li>
            </ol>
          </details>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => { if (!settings.video_worker_saved || confirm("Make a new key? The old key stops working, so the GitHub secret must be changed too.")) run(async () => { const r = await makeWorkerKey(); setWorkerKey(r.key); return "New worker key made. Copy it now."; }); }}>Make a worker key</Button>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await checkVideoServer()).message)}>Can this server make videos?</Button>
          </div>
          {workerKey && <p className="break-all rounded-xl bg-gray-100 px-3 py-2 font-mono text-xs text-gray-900">{workerKey}</p>}
          {view.videos.length > 0 && (
            <ul className="flex flex-col gap-2 border-t border-gray-200 pt-3 text-sm">
              {view.videos.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-2">
                  <Badge tone={v.status === "done" ? "success" : v.status === "failed" ? "danger" : "warning"}>{{ queued: "Waiting", rendering: "Being made", done: "Ready", failed: "Did not work" }[v.status] ?? v.status}</Badge>
                  <span className="text-gray-900">{v.title || "Video"}</span>
                  {v.video_url && <a href={v.video_url} target="_blank" rel="noopener noreferrer" className="text-accent underline">Watch</a>}
                  {v.status === "done" && v.made_post_id && <span className="text-gray-600">Draft waiting in Social posts</span>}
                  {v.error && <span className="text-red-700">{v.error}</span>}
                  {v.status === "failed" && <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await retryVideo(v.id)).message)}>Try again</Button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Instagram link in bio</h2>
        <p className="text-sm text-gray-600">Put this address in the Instagram (and TikTok) profile. It lists the products you posted, newest first, and counts the visitors it brings: <span className="break-all font-mono text-xs">https://theuniquechoice.com/en/links</span></p>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Comments and results</h2>
        <div className="flex flex-col gap-3">
          {tick("comments_on", "Keep comments on our Facebook and Instagram posts, and write a reply draft for each", settings.comments_on)}
          <p className="text-sm text-gray-600">In Meta, the webhook must also send &quot;feed&quot; for the Page and &quot;comments&quot; for Instagram. Replies are only drafts: you read and send each one below.</p>
          {tick("stats_on", "Read how each post did, once a day", settings.stats_on)}
        </div>
      </Card>

      <p className="text-sm text-gray-600">Ticks and boxes take effect after you save. The buttons inside the boxes above use what is already saved.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={isPending} onClick={save}>Save social agent settings</Button>
        <Button variant="secondary" disabled={isPending} onClick={() => run(async () => { const r = await checkConnections(); setChecks(r.results); return "Checked. Nothing was posted."; })}>Check connections</Button>
        <Button variant="danger" disabled={isPending} onClick={() => { if (!confirm("Switch every place, the drafts, comments, results and planned posts off?")) return; run(async () => { const r = await stopEverything(); setPlaces(Object.fromEntries(PLATFORMS.map((p) => [p, false])) as Record<Platform, boolean>); setForm({}); return r.message; }); }}>Stop everything</Button>
      </div>
      {checks.length > 0 && <Card><ul className="flex flex-col gap-1 text-sm">{checks.map((c) => <li key={c.place}><Badge tone={c.ok ? "success" : "neutral"}>{c.ok ? "Works" : "Not working"}</Badge> {c.place}: {c.message}</li>)}</ul></Card>}

      <Card>
        <div className="flex items-center justify-between gap-3 pb-2">
          <h2 className="font-admin-display text-lg text-gray-900">Comments waiting</h2>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await draftRepliesNow()).message)}>Write reply drafts now</Button>
        </div>
        {view.comments.length === 0 && <p className="text-sm text-gray-600">No comments waiting.</p>}
        <div className="flex flex-col gap-3">
          {view.comments.map((c) => (
            <div key={c.id} className="flex flex-col gap-2 border-t border-gray-200 pt-3">
              <p className="flex flex-wrap items-center gap-2 text-sm text-gray-600">{c.urgent && <Badge tone="danger">Needs care</Badge>}<span>{c.platform === "instagram" ? "Instagram" : "Facebook"}</span><span className="font-semibold text-gray-900">{c.author || "Someone"}</span><span suppressHydrationWarning>{new Date(c.created_at).toLocaleString()}</span></p>
              <p className="whitespace-pre-wrap text-sm text-gray-900">{c.body}</p>
              <textarea aria-label="Reply" rows={3} value={replies[c.id] ?? c.reply_draft} onChange={(e) => setReplies({ ...replies, [c.id]: e.target.value })} className={inputClass} />
              <div className="flex gap-2">
                <Button size="sm" disabled={isPending || !(replies[c.id] ?? c.reply_draft).trim()} onClick={() => { if (confirm("Send this reply publicly under the comment?")) run(async () => (await sendCommentReply(c.id, replies[c.id] ?? c.reply_draft)).message); }}>Send reply</Button>
                <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => { await dismissComment(c.id); return "Left without a reply."; })}>No reply needed</Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Best posts, last 30 days</h2>
        {view.best.length === 0 && <p className="text-sm text-gray-600">No visits from posts yet. Each post&apos;s own link counts the visitors it brings.</p>}
        <ol className="flex flex-col gap-2 text-sm">{view.best.map((p) => <li key={p.id}><span className="font-semibold text-gray-900">{p.site_visits} visits</span> · {p.title || p.body} <span className="text-gray-600">({p.platforms.map((x) => PLATFORM_NAMES[x]).join(", ")})</span></li>)}</ol>
      </Card>
    </div>
  );
}
