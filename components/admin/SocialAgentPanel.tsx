"use client";

import { useState, type ReactNode } from "react";
import { addCustomerPhoto, checkConnections, checkVideoServer, deleteCustomerPhoto, dismissComment, draftRepliesNow, findInfluencersNow, makeDraftsNow, makeIdeaNow, makeWorkerKey, retryVideo, saveSocialSettings, sendCommentReply, sendReportNow, setCustomerPhoto, setInfluencerStatus, stopEverything, testApprovalMessage, type SocialAdminView } from "@/lib/actions/social";
import { IDEA_INFO, type IdeaKind } from "@/lib/socialIdeas";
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
  x: "Text with a link, and up to four photos. Make an app on developer.x.com with write access. Its free plan allows a limited number of posts each month.",
};

/** Followers on each place over the last 90 days, as simple lines. */
function FollowerGraph({ rows }: { rows: { day: string; platform: string; followers: number }[] }) {
  const byPlace = new Map<string, { day: string; followers: number }[]>();
  for (const r of rows) byPlace.set(r.platform, [...(byPlace.get(r.platform) ?? []), r]);
  const days = [...new Set(rows.map((r) => r.day))].sort();
  const max = Math.max(1, ...rows.map((r) => r.followers));
  const x = (day: string) => (days.length < 2 ? 0 : (days.indexOf(day) / (days.length - 1)) * 300);
  const y = (n: number) => 100 - (n / max) * 95;
  const colors = ["#2563eb", "#db2777", "#16a34a", "#ea580c", "#7c3aed", "#0891b2", "#111827"];
  return (
    <div>
      <svg viewBox="0 0 300 100" className="h-32 w-full" role="img" aria-label="Followers over time">
        {[...byPlace.entries()].map(([p, list], i) => <polyline key={p} fill="none" stroke={colors[i % colors.length]} strokeWidth="2" points={list.map((r) => `${x(r.day)},${y(r.followers)}`).join(" ")} />)}
      </svg>
      <ul className="flex flex-wrap gap-3 text-xs">{[...byPlace.entries()].map(([p, list], i) => <li key={p} style={{ color: colors[i % colors.length] }}>{PLATFORM_NAMES[p as Platform] ?? p}: {list[list.length - 1]?.followers}</li>)}</ul>
    </div>
  );
}

export default function SocialAgentPanel({ view, youtube }: { view: SocialAdminView; youtube: "connected" | "failed" | null }) {
  const { settings, saved, meta } = view;
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [places, setPlaces] = useState<Record<Platform, boolean>>(Object.fromEntries(PLATFORMS.map((p) => [p, settings.platforms[p].on])) as Record<Platform, boolean>);
  const [checks, setChecks] = useState<{ place: string; ok: boolean; message: string }[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [workerKey, setWorkerKey] = useState("");
  const [ideas, setIdeas] = useState<Record<IdeaKind, boolean>>(settings.ideas);
  const [sizes, setSizes] = useState<("square" | "wide")[]>(settings.video_sizes);
  const [creatorQuery, setCreatorQuery] = useState(settings.influencer_query);
  const tagLines = Object.entries(settings.category_hashtags).map(([k, v]) => `${k}: ${v}`).join("\n");
  const area = (key: string, label: string, current: string, rows = 4, hint = "") => (
    <div>
      <label className={labelClass} htmlFor={`social-${key}`}>{label}</label>
      <textarea id={`social-${key}`} rows={rows} value={String(val(key, current))} placeholder={hint} onChange={(e) => set(key, e.target.value)} className={inputClass} />
    </div>
  );
  const num = (key: string, label: string, current: number, min: number, max: number) => (
    <div><label className={labelClass} htmlFor={`social-${key}`}>{label}</label><input id={`social-${key}`} type="number" min={min} max={max} value={String(val(key, current))} onChange={(e) => set(key, Number(e.target.value))} className={inputClass} /></div>
  );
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
    const extra: Record<string, unknown> = { ideas, video_sizes: sizes };
    if (typeof form.category_hashtags_text === "string") extra.category_hashtags = Object.fromEntries(String(form.category_hashtags_text).split("\n").map((l) => l.split(":")).filter((p) => p.length >= 2 && p[0].trim()).map(([k, ...v]) => [k.trim(), v.join(":").trim()]));
    const rest = Object.fromEntries(Object.entries(form).filter(([k]) => k !== "category_hashtags_text"));
    const r = await saveSocialSettings({ ...rest, ...extra, platforms: Object.fromEntries(PLATFORMS.map((p) => [p, { on: places[p] }])) });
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
        <Section title={PLATFORM_NAMES.x} badge={badge("x")}>
          <p className="text-sm text-gray-600">{HELP.x}</p>
          {onOff("x")}
          <p className="text-sm text-gray-600">In the X developer portal, set the app to read and write, then make a user access token with &quot;offline.access&quot;. The site keeps it fresh by itself.</p>
          {text("x_client_id", "Client ID", settings.x_client_id)}
          {secret("x_client_secret", "Client secret (leave empty for a public app)")}
          {secret("x_token", "Access token")}
          {secret("x_refresh_token", "Refresh token")}
        </Section>
        <div className="border-t border-gray-200 pt-3">{num("daily_limit", "Most posts a day on one place (more wait for the next day)", settings.daily_limit, 1, 10)}</div>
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
            <select id="social-language" value={String(val("language", settings.language))} onChange={(e) => set("language", e.target.value)} className={inputClass}><option value="en">English</option><option value="hi">Hindi</option><option value="hinglish">Hinglish (Hindi in English letters)</option><option value="both">English and Hindi</option><option value="all">English, Hinglish and Hindi</option></select>
          </div>
          {text("tone", "Tone", settings.tone, "simple, friendly, for business buyers")}
          {text("hashtags", "Hashtags on every post", settings.hashtags, "#TheUniqueChoice #Sourcing")}
          {text("banned_words", "Words a draft must never use (comma between them)", settings.banned_words)}
          <div>
            <label className={labelClass} htmlFor="social-category_hashtags_text">Hashtags for each category (one line each, like &quot;Kitchen: #kitchen #homedecor&quot;)</label>
            <textarea id="social-category_hashtags_text" rows={4} value={String(val("category_hashtags_text", tagLines))} onChange={(e) => set("category_hashtags_text", e.target.value)} className={inputClass} />
            <p className="pt-1 text-xs text-gray-600">A category&apos;s own set is used for its products, turned over so the same tags do not repeat every post. Others get the hashtags above.</p>
          </div>
          {area("brand_rules", "Brand rules the agent always follows (tone, what to say and not say)", settings.brand_rules, 3, "Never call products cheap. Say quality checked before shipping.")}
          {text("footer_line", "Your own line at the end of every post (optional)", settings.footer_line, "Samples available. Shipping to India, UAE and Africa.")}
          {tick("whatsapp_line", "Add a WhatsApp link to posts on places where links open (not Instagram or TikTok)", settings.whatsapp_line)}
          {tick("best_time_on", "Learn the best posting time from results (after enough posts, it replaces the time above)", settings.best_time_on)}
          {tick("ab_on", "A/B test: make a second version of each product draft with another opening line, a day later", settings.ab_on)}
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
          {tick("wa_approve_on", "Send each new draft to my WhatsApp with Approve and Turn down buttons", settings.wa_approve_on)}
          <p className="text-sm text-gray-600">Only a press from your number above counts. A draft with a risky claim gets no Approve button; it waits for you here. Meta allows these button messages only within 24 hours of your own last message to the business number.</p>
          {tick("rewrite_on", "When I turn a draft down with a reason, write it again once with that reason in mind", settings.rewrite_on)}
          {tick("staff_can_approve", "Let staff approve or turn down drafts on the Post approvals page (never ones with a risky claim)", settings.staff_can_approve)}
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Alerts and the weekly report</h2>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-gray-600">These go only to your WhatsApp number above.</p>
          {tick("alerts_on", "Tell me at once about an upset comment, and when a post passes this many views", settings.alerts_on)}
          {num("viral_views", "Views for a post to count as doing well", settings.viral_views, 50, 10000000)}
          {tick("key_alerts_on", "Tell me when a place's saved key stops working", settings.key_alerts_on)}
          {tick("weekly_report_on", "Send me a report every Sunday at 6 PM: posts, likes, views, visits, clicks, enquiries and the best post", settings.weekly_report_on)}
          {text("alert_template", "Approved template for alerts (optional, one place to fill: {{1}})", settings.alert_template)}
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await sendReportNow()).message)}>Send me this week&apos;s report now</Button>
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Other kinds of post</h2>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-gray-600">Besides single products, the agent can write these. Each one is a draft that waits for your approval. Only real numbers and real words from the site are used.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {view.ideaKinds.map((k) => (
              <label key={k} className="flex items-start gap-2 text-sm text-gray-800"><input type="checkbox" checked={ideas[k]} onChange={(e) => setIdeas({ ...ideas, [k]: e.target.checked })} className="mt-0.5 h-4 w-4 accent-accent" /><span><strong>{IDEA_INFO[k].name}.</strong> {IDEA_INFO[k].help}</span></label>
            ))}
          </div>
          {num("ideas_per_week", "How many of these a week", settings.ideas_per_week, 0, 14)}
          {area("festivals", `Festivals and seasons (${view.festivalCount} dates, one a line: 2027-10-29 Diwali)`, settings.festivals, 6)}
          <p className="text-xs text-gray-600">Check the dates each year; some festivals move with the moon.</p>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await makeIdeaNow()).message)}>Make one now</Button>
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Customer photos</h2>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-gray-600">Photos customers send of their orders. A photo is used in a post or on the bio page only after you tick that the customer said yes. The place it was taken and other hidden details are removed when it is saved.</p>
          {tick("photo_request_on", "Add a line asking for a photo to the review email after delivery (you still send each email yourself)", settings.photo_request_on)}
          {area("photo_request_text", "The line", settings.photo_request_text, 2, "If you can, reply with a photo of your order. With your permission, we may share it on our pages.")}
          <form className="flex flex-col gap-2 rounded-xl bg-gray-50 p-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const el = e.currentTarget; run(async () => { const r = await addCustomerPhoto(f); el.reset(); return r.message; }); }}>
            <input name="photo" type="file" accept="image/*" aria-label="Photo" className="text-sm" />
            <input name="customer_name" placeholder="Customer's first name" aria-label="Customer's first name" className={inputClass} />
            <input name="caption" placeholder="What it shows" aria-label="What it shows" className={inputClass} />
            <label className="flex items-center gap-2 text-sm text-gray-800"><input name="permission" type="checkbox" className="h-4 w-4 accent-accent" />The customer said yes to sharing it</label>
            <Button size="sm" variant="secondary" disabled={isPending}>Add photo</Button>
          </form>
          {view.photos.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-3">
              {view.photos.map((ph) => (
                <li key={ph.id} className="flex flex-col gap-1 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small preview of a stored photo */}
                  <img src={ph.image_url} alt={ph.caption || "Customer photo"} className="aspect-square w-full rounded-lg object-cover" />
                  <span className="text-gray-900">{ph.customer_name || "Customer"}{ph.posted_post_id ? " · used in a post" : ""}</span>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={ph.permission} onChange={(e) => run(async () => (await setCustomerPhoto(ph.id, { permission: e.target.checked })).message ?? "Saved.")} className="h-4 w-4 accent-accent" />Customer said yes</label>
                  <label className="flex items-center gap-2"><input type="checkbox" disabled={!ph.permission} checked={ph.on_bio} onChange={(e) => run(async () => (await setCustomerPhoto(ph.id, { on_bio: e.target.checked })).message ?? "Saved.")} className="h-4 w-4 accent-accent" />Show on the bio page</label>
                  <Button size="sm" variant="secondary" disabled={isPending} onClick={() => confirm("Delete this photo?") && run(async () => { await deleteCustomerPhoto(ph.id); return "Deleted."; })}>Delete</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Shop catalogues and the Meta pixel</h2>
        <div className="flex flex-col gap-3">
          {tick("catalog_on", "Share the product list with Meta and Google", settings.catalog_on)}
          <p className="text-sm text-gray-600">Live products with a photo and a price, updated every hour. Then connect them yourself:</p>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-gray-700">
            <li>Meta Commerce Manager: Catalogue, Data sources, Data feed, scheduled, with <span className="break-all font-mono text-xs">https://theuniquechoice.com/catalog-meta.csv</span>. The same catalogue then shows on the Facebook and Instagram shop (for product tags on posts) and can be linked to the WhatsApp Business catalogue.</li>
            <li>Google Merchant Center: Products, Add products from a file, scheduled fetch, with <span className="break-all font-mono text-xs">https://theuniquechoice.com/catalog-google.xml</span>. Switch on free listings to show in the Shopping tab.</li>
          </ol>
          {tick("pixel_on", "Use the Meta pixel on the public site (it loads only after a visitor allows it)", settings.pixel_on)}
          {text("pixel_id", "Meta pixel ID", settings.pixel_id)}
          <p className="text-sm text-gray-600">The pixel sets cookies, so a small box asks each visitor first. The Privacy page should also mention it before you switch it on. Retargeting audiences are made in Meta Ads Manager once the pixel has data.</p>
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
          <div>
            <label className={labelClass} htmlFor="social-music">Music</label>
            <select id="social-music" value={String(val("music", settings.music))} onChange={(e) => set("music", e.target.value)} className={inputClass}><option value="none">No music</option><option value="soft">Soft (made by the video tool itself, free to use)</option><option value="bright">Bright (made by the video tool itself, free to use)</option><option value="own">My own music file</option></select>
          </div>
          {val("music", settings.music) === "own" && text("music_url", "Address of your music file (https, MP3)", settings.music_url)}
          {val("music", settings.music) === "own" && tick("music_rights", "I own this music or have the right to use it in videos", settings.music_rights)}
          {tick("video_subtitles", "Show the post's sentences on the video, for people who watch without sound", settings.video_subtitles)}
          <div>
            <label className={labelClass} htmlFor="social-video_template">Label at the top of each video</label>
            <select id="social-video_template" value={String(val("video_template", settings.video_template))} onChange={(e) => set("video_template", e.target.value)} className={inputClass}><option value="clean">None</option><option value="new">New arrival</option><option value="sample">Free sample</option><option value="bulk">Bulk orders</option></select>
            <p className="pt-1 text-xs text-gray-600">Back-in-stock posts always say &quot;Back in stock&quot;.</p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-gray-800">
            <span>Also make:</span>
            {(["square", "wide"] as const).map((z) => <label key={z} className="flex items-center gap-2"><input type="checkbox" checked={sizes.includes(z)} onChange={(e) => setSizes(e.target.checked ? [...sizes, z] : sizes.filter((x) => x !== z))} className="h-4 w-4 accent-accent" />{z === "square" ? "Square (Facebook feed)" : "Wide (YouTube)"}</label>)}
          </div>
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
                  {v.cover_url && <a href={v.cover_url} target="_blank" rel="noopener noreferrer" className="text-accent underline">Cover</a>}
                  {Object.entries(v.extras).filter(([k]) => k !== "cover").map(([k, u]) => <a key={k} href={u} target="_blank" rel="noopener noreferrer" className="text-accent underline">{k === "square" ? "Square" : "Wide"}</a>)}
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

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">What works, last 60 days</h2>
        <div className="flex flex-col gap-4 text-sm text-gray-800">
          <p>Visitors from posts who then pressed WhatsApp or asked for a quote: <strong>{view.results.totalActions}</strong></p>
          {view.results.ad && <p className="rounded-xl bg-blue-50 px-3 py-2 text-blue-900">Worth a small ad of your own (you choose the money in Meta Ads Manager): &quot;{view.results.ad.title}&quot;, {view.results.ad.site_visits} visits, {view.results.ad.actions} WhatsApp or quote clicks.</p>}
          {view.results.weak.length > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">These brought nothing in 30 days, so you could pause them: {view.results.weak.map((p) => PLATFORM_NAMES[p]).join(", ")}.</p>}
          <div>
            <h3 className="font-semibold text-gray-900">By kind of post (average per post)</h3>
            {view.results.kinds.length === 0 ? <p className="text-gray-600">No posts yet.</p> : <ul>{view.results.kinds.map((k) => <li key={k.kind}>{k.kind}: {k.posts} posts, {k.visits} visits, {k.engagement} likes and comments</li>)}</ul>}
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Products that bring buyers from social media</h3>
            {view.results.products.length === 0 ? <p className="text-gray-600">None yet.</p> : <ol className="list-decimal pl-5">{view.results.products.map((p) => <li key={p.product_id}>{p.title}: {p.visits} visits, {p.actions} clicks</li>)}</ol>}
          </div>
          {Object.keys(view.results.hours).length > 0 && <div><h3 className="font-semibold text-gray-900">Best hour so far (India time)</h3><ul>{Object.entries(view.results.hours).map(([p, h]) => <li key={p}>{PLATFORM_NAMES[p as Platform]}: {String(h).padStart(2, "0")}:00</li>)}</ul></div>}
          {view.results.ab.length > 0 && <div><h3 className="font-semibold text-gray-900">A/B tests</h3><ul>{view.results.ab.map((a, i) => <li key={i}>Won: &quot;{a.hook || a.winner}&quot;</li>)}</ul></div>}
          <div>
            <h3 className="font-semibold text-gray-900">Followers</h3>
            {view.results.followers.length === 0 ? <p className="text-gray-600">Read once a day when results are switched on.</p> : <FollowerGraph rows={view.results.followers} />}
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Questions people keep asking in comments</h2>
        {view.commentQuestions.length === 0 ? <p className="text-sm text-gray-600">None asked twice yet.</p> : <ul className="flex flex-col gap-1 text-sm text-gray-800">{view.commentQuestions.map((q) => <li key={q.question}>{q.times} times: {q.question}</li>)}</ul>}
        <p className="pt-2 text-xs text-gray-600">Worth adding to the site&apos;s FAQ in Pages.</p>
      </Card>

      <Card>
        <h2 className="pb-2 font-admin-display text-lg text-gray-900">Small creators to contact yourself</h2>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-gray-600">One web search for Instagram and YouTube creators, added to this list. The site never writes to them; you decide who to contact.</p>
          <div className="flex gap-2"><input aria-label="What kind of creators" value={creatorQuery} onChange={(e) => setCreatorQuery(e.target.value)} placeholder="gadget review india" className={inputClass} /><Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await findInfluencersNow(creatorQuery)).message)}>Search</Button></div>
          {view.influencers.length > 0 && (
            <ul className="flex flex-col gap-2 text-sm">
              {view.influencers.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-2">
                  <a href={i.url} target="_blank" rel="noopener noreferrer" className="text-accent underline">{i.name.slice(0, 60)}</a>
                  <span className="text-gray-600">{i.about.slice(0, 100)}</span>
                  <select aria-label="Status" value={i.status} onChange={(e) => run(async () => { await setInfluencerStatus(i.id, e.target.value as "new" | "contacted" | "not_a_fit"); return "Saved."; })} className="rounded border px-2 py-1 text-xs"><option value="new">New</option><option value="contacted">I contacted them</option><option value="not_a_fit">Not a fit</option></select>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
