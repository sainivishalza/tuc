"use client";

import { useState } from "react";
import { approvePost, deletePost, draftPost, makeVideo, rejectPost, savePost } from "@/lib/actions/social";
import type { SocialPost } from "@/lib/social";
import { ACCEPTS, PLATFORM_NAMES, PLATFORMS, type Platform, type PostKind } from "@/lib/socialPlatforms";
import { useRun } from "@/components/admin/useRun";
import Toast from "@/components/admin/Toast";
import { Badge, Button, Card, inputClass, labelClass } from "@/components/admin/ui";

const LABEL = { draft: "Waiting for you", approved: "Approved", posting: "Going out", posted: "Posted", failed: "Did not all go out", rejected: "Turned down" } as const;
const KINDS: { value: PostKind; label: string }[] = [
  { value: "photo", label: "One photo" },
  { value: "carousel", label: "Several photos (carousel)" },
  { value: "video", label: "Video (Reel, Short)" },
  { value: "text", label: "Text and link only" },
];
const localTime = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
type Form = { id: string | null; body: string; title: string; kind: PostKind; media: string; video_url: string; link: string; product_id: string | null; captions: Partial<Record<Platform, string>>; platforms: Platform[]; post_at: string };
const blank: Form = { id: null, body: "", title: "", kind: "photo", media: "", video_url: "", link: "", product_id: null, captions: {}, platforms: ["facebook"], post_at: "" };

export default function PostsPanel({ posts, products, on, isOn }: { posts: SocialPost[]; products: { id: string; title: string }[]; on: Record<Platform, boolean>; isOn: boolean }) {
  const [form, setForm] = useState<Form>(blank);
  const [show, setShow] = useState<SocialPost["status"] | "all">("all");
  const { message, isPending, run } = useRun();
  const input = () => ({ body: form.body, title: form.title, kind: form.kind, media_urls: form.media.split(/\s+/).filter(Boolean), video_url: form.video_url, link: form.link, product_id: form.product_id, captions: form.captions, platforms: form.platforms.filter((p) => ACCEPTS[p].includes(form.kind)), post_at: form.post_at ? new Date(form.post_at).toISOString() : "" });
  const save = (approve: boolean) => run(async () => {
    let r = await savePost(form.id, input(), approve);
    // A held post is already saved, so the next press changes that one instead of making a copy.
    if (r.id && r.id !== form.id) setForm({ ...form, id: r.id });
    if (r.risk && approve && confirm(`This post has ${r.risk}. Approve it anyway?`)) r = await savePost(r.id ?? form.id, input(), true, true);
    if (r.error) return r.error;
    setForm(blank);
    return approve ? "Approved. It goes out at that time, to the places switched on." : "Saved as a draft.";
  });
  const toggle = (p: Platform) => setForm({ ...form, platforms: form.platforms.includes(p) ? form.platforms.filter((x) => x !== p) : [...form.platforms, p] });
  const edit = (p: SocialPost) => setForm({ id: p.id, body: p.body, title: p.title, kind: p.kind, media: p.media_urls.join("\n"), video_url: p.video_url, link: p.link, product_id: p.product_id, captions: p.captions, platforms: p.platforms, post_at: localTime(p.post_at) });
  const change = (p: SocialPost) => { edit(p); document.getElementById("post-form")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const waiting = posts.filter((p) => p.status === "draft").length;
  const tabs = (["all", "draft", "approved", "posted", "failed", "rejected"] as const).map((s) => ({ s, n: s === "all" ? posts.length : posts.filter((p) => p.status === s).length })).filter((t) => t.s === "all" || t.n > 0);
  const shown = posts.filter((p) => show === "all" || p.status === show);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {!isOn && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Planned posts are switched off, so nothing goes out. Switch them on in Switches, and each place in Social agent.</p>}
      {waiting > 0 && <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900">{waiting} post{waiting === 1 ? " waits" : "s wait"} for your approval below.</p>}
      <Toast message={message} />
      <Card className="flex flex-col gap-3">
        <h2 id="post-form" className="scroll-mt-24 font-admin-display text-lg text-gray-900">{form.id ? "Change this post" : "New post"}</h2>
        {products.length > 0 && <div><label className={labelClass} htmlFor="post-product">Start from a product</label><select id="post-product" value="" disabled={isPending} onChange={(e) => { const id = e.target.value; run(async () => { const d = await draftPost(id); if (d) setForm({ ...form, body: d.body, title: d.title, kind: d.kind, media: d.media_urls.join("\n"), link: d.link, product_id: d.product_id, captions: d.captions, platforms: PLATFORMS.filter((p) => on[p] && ACCEPTS[p].includes(d.kind)).length ? PLATFORMS.filter((p) => on[p] && ACCEPTS[p].includes(d.kind)) : form.platforms }); return d ? "Draft written. Read it first." : "Not found."; }); }} className={inputClass}><option value="">Choose…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>}
        <div><label className={labelClass} htmlFor="post-kind">Kind of post</label><select id="post-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as PostKind })} className={inputClass}>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
        <div><label className={labelClass} htmlFor="post-title">Title (YouTube, Pinterest, LinkedIn link card)</label><input id="post-title" maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></div>
        <div><label className={labelClass} htmlFor="post-body">Post</label><textarea id="post-body" rows={6} maxLength={2200} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className={inputClass} /><p className="mt-1 text-right text-xs text-gray-500">{form.body.length} / 2200</p></div>
        {(form.kind === "photo" || form.kind === "carousel") && <div><label className={labelClass} htmlFor="post-media">Photo addresses, one per line (https://)</label><textarea id="post-media" rows={3} value={form.media} onChange={(e) => setForm({ ...form, media: e.target.value })} className={inputClass} /></div>}
        {form.kind === "video" && <div><label className={labelClass} htmlFor="post-video">Video address (an MP4 that opens on its own, https://, under 90 seconds, upright 9:16)</label><input id="post-video" value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} className={inputClass} /></div>}
        <div><label className={labelClass} htmlFor="post-link">Link on our site (each place gets its own tracked link)</label><input id="post-link" placeholder="https://theuniquechoice.com/en/products/…" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} className={inputClass} /></div>
        <div><label className={labelClass} htmlFor="post-at">When</label><input id="post-at" type="datetime-local" value={form.post_at} onChange={(e) => setForm({ ...form, post_at: e.target.value })} className={inputClass} /></div>
        <fieldset className="flex flex-col gap-2 text-sm text-gray-800">
          <legend className={labelClass}>Where</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {PLATFORMS.map((p) => (
              <label key={p} className={`flex items-center gap-2 ${ACCEPTS[p].includes(form.kind) ? "" : "opacity-40"}`}>
                <input type="checkbox" disabled={!ACCEPTS[p].includes(form.kind)} checked={form.platforms.includes(p) && ACCEPTS[p].includes(form.kind)} onChange={() => toggle(p)} className="h-4 w-4 accent-accent" />
                {PLATFORM_NAMES[p]}{!on[p] && <span className="text-xs text-amber-700">(off in Social agent)</span>}
              </label>
            ))}
          </div>
        </fieldset>
        {form.platforms.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold text-gray-900">Different text for a place (optional)</summary>
            <div className="mt-2 flex flex-col gap-3">
              {form.platforms.filter((p) => ACCEPTS[p].includes(form.kind)).map((p) => <div key={p}><label className={labelClass} htmlFor={`cap-${p}`}>{PLATFORM_NAMES[p]}</label><textarea id={`cap-${p}`} rows={3} maxLength={2200} value={form.captions[p] ?? ""} onChange={(e) => setForm({ ...form, captions: { ...form.captions, [p]: e.target.value } })} className={inputClass} /></div>)}
            </div>
          </details>
        )}
        <div className="flex flex-wrap gap-2"><Button size="sm" disabled={isPending} onClick={() => { if (confirm("Approve this post? It goes out on your public pages at the time you chose.")) save(true); }}>Approve</Button><Button size="sm" variant="secondary" disabled={isPending} onClick={() => save(false)}>Save as draft</Button>{form.id && <Button size="sm" variant="secondary" onClick={() => setForm(blank)}>Cancel</Button>}</div>
      </Card>
      {posts.length === 0 && <p className="text-sm text-gray-600">No posts yet. Write one above, or switch on daily drafts in Social agent.</p>}
      {posts.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Show posts">{tabs.map((t) => <Button key={t.s} size="sm" variant={show === t.s ? "primary" : "secondary"} aria-pressed={show === t.s} onClick={() => setShow(t.s)}>{t.s === "all" ? "All" : LABEL[t.s]} ({t.n})</Button>)}</div>}
      {shown.map((p) => (
        <Card key={p.id} className="flex flex-col gap-2 p-4">
          <p className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
            <Badge tone={p.status === "posted" ? "success" : p.status === "failed" ? "danger" : p.status === "draft" ? "neutral" : p.status === "rejected" ? "neutral" : "warning"}>{LABEL[p.status]}</Badge>
            {p.made_by === "agent" && <Badge tone="neutral">Written by the agent</Badge>}
            <span suppressHydrationWarning>{new Date(p.post_at).toLocaleString()}</span>
            <span>{p.platforms.map((x) => PLATFORM_NAMES[x]).join(", ")}</span>
          </p>
          {p.title && <p className="text-sm font-semibold text-gray-900">{p.title}</p>}
          {p.risk && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Held for you: this draft has {p.risk}. Change the words, or approve it knowing this.</p>}
          {(p.hook || p.idea || p.variant || p.rewrite_of) && <p className="flex flex-wrap gap-2 text-xs text-gray-600">{p.hook && <span>Opening line score {p.hook_score} of 100</span>}{p.idea && <span>Kind: {p.idea.split(":")[0].replace(/_/g, " ")}</span>}{p.variant && <span>A/B version {p.variant.toUpperCase()}</span>}{p.rewrite_of && <span>Rewritten after you turned one down</span>}</p>}
          <p className="whitespace-pre-wrap text-sm text-gray-900">{p.body}</p>
          {(p.media_urls.length > 0 || p.video_url) && <p className="flex flex-wrap items-center gap-3 text-xs">{p.media_urls.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt={`Photo ${i + 1}`} loading="lazy" className="h-16 w-16 rounded-lg border border-gray-200 object-cover" /></a>)}{p.video_url && <a href={p.video_url} target="_blank" rel="noopener noreferrer" className="text-accent underline">Video</a>}{p.cover_url && <a href={p.cover_url} target="_blank" rel="noopener noreferrer" className="text-accent underline">Cover</a>}</p>}
          {Object.keys(p.results).length > 0 && (
            <ul className="text-xs text-gray-700">
              {p.platforms.map((x) => { const r = p.results[x]; if (!r) return null; return <li key={x}>{PLATFORM_NAMES[x]}: {r.ok ? `went out${r.stats ? `, ${Object.entries(r.stats).map(([k, v]) => `${v} ${k}`).join(", ")}` : ""}` : <span className="text-red-700">{r.error}</span>}</li>; })}
            </ul>
          )}
          {p.status === "posted" && <p className="text-xs text-gray-700">{p.site_visits} visit{p.site_visits === 1 ? "" : "s"} to the site from this post&apos;s links, {p.site_actions} of them pressed WhatsApp or asked for a quote</p>}
          {p.reject_reason && <p className="text-xs text-gray-600">Turned down: {p.reject_reason}</p>}
          {p.problem && p.status === "failed" && <p className="text-sm text-red-700">Check the places above. Approving again sends it only where it did not go out.</p>}
          {p.status !== "posted" && p.status !== "posting" && (
            <div className="flex flex-wrap gap-2">
              {p.status !== "approved" && <Button size="sm" disabled={isPending} onClick={() => { if (!confirm(p.risk ? `This draft has ${p.risk}. Approve it anyway? It goes out on your public pages at its time.` : "Approve this post? It goes out on your public pages at its time.")) return; run(async () => (await approvePost(p.id, !!p.risk)).error ?? "Approved."); }}>{p.risk ? "Approve anyway" : "Approve"}</Button>}
              <Button size="sm" variant="secondary" onClick={() => change(p)}>Change</Button>
              {p.status !== "rejected" && <Button size="sm" variant="secondary" disabled={isPending} onClick={() => { const reason = prompt("Why not? The agent avoids this in later drafts.") ?? null; if (reason !== null) run(async () => (await rejectPost(p.id, reason)).error ?? "Turned down."); }}>Turn down</Button>}
              {(p.kind === "photo" || p.kind === "carousel") && p.media_urls.length > 0 && <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await makeVideo(p.id)).message)}>Make a video</Button>}
              <Button size="sm" variant="danger" disabled={isPending} onClick={() => { if (confirm("Delete this post?")) run(() => deletePost(p.id)); }}>Delete</Button>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
