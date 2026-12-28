"use client";

import { useState } from "react";
import { staffDecide } from "@/lib/actions/socialStaff";
import type { SocialPost } from "@/lib/social";
import { PLATFORM_NAMES } from "@/lib/socialPlatforms";
import { useRun } from "@/components/admin/useRun";
import Toast from "@/components/admin/Toast";
import { Badge, Button, Card, inputClass } from "@/components/admin/ui";

export default function PostApprovalsPanel({ posts }: { posts: SocialPost[] }) {
  const { message, isPending, run } = useRun();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  if (!posts.length) return <p className="text-sm text-gray-700">No drafts waiting.</p>;
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Toast message={message} />
      {posts.map((p) => (
        <Card key={p.id}>
          <div className="flex flex-col gap-2">
            <p className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
              {p.risk && <Badge tone="danger">Risky: {p.risk}</Badge>}
              <span>{p.platforms.map((x) => PLATFORM_NAMES[x]).join(", ")}</span>
              <span suppressHydrationWarning>{new Date(p.post_at).toLocaleString()}</span>
            </p>
            {p.title && <p className="font-semibold text-gray-900">{p.title}</p>}
            <p className="whitespace-pre-wrap text-sm text-gray-900">{p.body}</p>
            {p.media_urls.length > 0 && (
              <div className="flex gap-2 overflow-x-auto">
                {/* eslint-disable-next-line @next/next/no-img-element -- small previews of the post's own pictures */}
                {p.media_urls.slice(0, 4).map((u) => <img key={u} src={u} alt="" className="h-24 w-24 rounded-lg object-cover" />)}
              </div>
            )}
            <input aria-label="Reason if you turn it down" placeholder="Reason if you turn it down" value={reasons[p.id] ?? ""} onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })} className={inputClass} />
            <div className="flex gap-2">
              <Button size="sm" disabled={isPending || !!p.risk} onClick={() => run(async () => (await staffDecide(p.id, true)).message)}>Approve</Button>
              <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => (await staffDecide(p.id, false, reasons[p.id] ?? "")).message)}>Turn down</Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
