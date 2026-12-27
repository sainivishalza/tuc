"use client";

import { useState } from "react";
import { deletePost, draftPost, savePost } from "@/lib/actions/social";
import type { SocialPost } from "@/lib/social";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, inputClass, labelClass } from "@/components/admin/ui";

const LABEL = { draft: "Draft", approved: "Approved", posting: "Going out", posted: "Posted", failed: "Did not go out" } as const;
const localTime = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const blank = { id: null as string | null, body: "", image_url: "", to_facebook: true, to_instagram: false, post_at: "" };

export default function PostsPanel({ posts, products, isOn }: { posts: SocialPost[]; products: { id: string; title: string }[]; isOn: boolean }) {
  const [form, setForm] = useState(blank);
  const { message, isPending, run } = useRun();
  const save = (approve: boolean) => run(async () => { const r = await savePost(form.id, { ...form, post_at: form.post_at ? new Date(form.post_at).toISOString() : "" }, approve); if (r.error) return r.error; setForm(blank); return approve ? "Approved. It goes out at that time." : "Saved as a draft."; });
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {!isOn && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Planned posts are switched off, so nothing goes out. Switch them on in Switches.</p>}
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      <Card className="flex flex-col gap-3">
        {products.length > 0 && <div><label className={labelClass} htmlFor="post-product">Start from a product</label><select id="post-product" value="" disabled={isPending} onChange={(e) => { const id = e.target.value; run(async () => { const d = await draftPost(id); if (d) setForm({ ...form, ...d }); return d ? "Draft written. Read it first." : "Not found."; }); }} className={inputClass}><option value="">Choose…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>}
        <div><label className={labelClass} htmlFor="post-body">Post</label><textarea id="post-body" rows={6} maxLength={2200} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className={inputClass} /></div>
        <div><label className={labelClass} htmlFor="post-image">Photo address (needed for Instagram)</label><input id="post-image" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className={inputClass} /></div>
        <div><label className={labelClass} htmlFor="post-at">When</label><input id="post-at" type="datetime-local" value={form.post_at} onChange={(e) => setForm({ ...form, post_at: e.target.value })} className={inputClass} /></div>
        <div className="flex gap-4 text-sm text-gray-800">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.to_facebook} onChange={(e) => setForm({ ...form, to_facebook: e.target.checked })} className="h-4 w-4 accent-accent" />Facebook Page</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.to_instagram} onChange={(e) => setForm({ ...form, to_instagram: e.target.checked })} className="h-4 w-4 accent-accent" />Instagram</label>
        </div>
        <div className="flex flex-wrap gap-2"><Button size="sm" disabled={isPending} onClick={() => { if (confirm("Approve this post? It goes out on your public pages at the time you chose.")) save(true); }}>Approve</Button><Button size="sm" variant="secondary" disabled={isPending} onClick={() => save(false)}>Save as draft</Button>{form.id && <Button size="sm" variant="secondary" onClick={() => setForm(blank)}>Cancel</Button>}</div>
      </Card>
      {posts.map((p) => (
        <Card key={p.id} className="flex flex-col gap-2 p-4">
          <p className="text-sm text-gray-600"><Badge tone={p.status === "posted" ? "success" : p.status === "failed" ? "danger" : p.status === "draft" ? "neutral" : "warning"}>{LABEL[p.status]}</Badge> <span suppressHydrationWarning>{new Date(p.post_at).toLocaleString()}</span>, {[p.to_facebook && "Facebook", p.to_instagram && "Instagram"].filter(Boolean).join(" and ")}</p>
          <p className="whitespace-pre-wrap text-sm text-gray-900">{p.body}</p>
          {p.problem && <p className="text-sm text-red-700">{p.problem}. Check your pages before you approve it again.</p>}
          {p.status !== "posted" && p.status !== "posting" && <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setForm({ id: p.id, body: p.body, image_url: p.image_url, to_facebook: p.to_facebook, to_instagram: p.to_instagram, post_at: localTime(p.post_at) })}>Change</Button><Button size="sm" variant="danger" disabled={isPending} onClick={() => { if (confirm("Delete this post?")) run(() => deletePost(p.id)); }}>Delete</Button></div>}
        </Card>
      ))}
    </div>
  );
}
