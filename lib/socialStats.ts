/** How each post did on each place: the read-only calls, and reading their answers. */
import type { Platform } from "@/lib/socialPlatforms";

export interface StatsCall {
  url: string;
  token: "meta" | "youtube" | "pinterest";
}

export function statsCall(platform: Platform, id: string, today: string, postedDay: string): StatsCall | null {
  if (!/^[\w.:-]+$/.test(id)) return null;
  if (platform === "facebook") return { url: `https://graph.facebook.com/${id}?fields=reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares`, token: "meta" };
  if (platform === "instagram") return { url: `https://graph.facebook.com/${id}/insights?metric=reach,likes,comments,saved,shares`, token: "meta" };
  if (platform === "youtube") return { url: `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(id)}`, token: "youtube" };
  if (platform === "pinterest") return { url: `https://api.pinterest.com/v5/pins/${id}/analytics?start_date=${postedDay}&end_date=${today}&metric_types=IMPRESSION,SAVE,PIN_CLICK,OUTBOUND_CLICK`, token: "pinterest" };
  return null;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- each service answers in its own shape */
export function readStats(platform: Platform, data: any): Record<string, number> {
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  if (platform === "facebook") return { reactions: n(data?.reactions?.summary?.total_count), comments: n(data?.comments?.summary?.total_count), shares: n(data?.shares?.count) };
  if (platform === "instagram") return Object.fromEntries((data?.data ?? []).filter((m: any) => typeof m?.name === "string").map((m: any) => [m.name, n(m.values?.[0]?.value ?? m.total_value?.value)]));
  if (platform === "youtube") {
    const s = data?.items?.[0]?.statistics ?? {};
    return { views: n(s.viewCount), likes: n(s.likeCount), comments: n(s.commentCount) };
  }
  if (platform === "pinterest") {
    const all = data?.all?.lifetime_metrics ?? data?.all?.summary_metrics ?? {};
    return { impressions: n(all.IMPRESSION), saves: n(all.SAVE), clicks: n(all.PIN_CLICK), visits: n(all.OUTBOUND_CLICK) };
  }
  return {};
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** The posts that brought the most visitors to the site, best first. */
export function bestPosts<T extends { site_visits: number }>(posts: T[], count = 5): T[] {
  return [...posts].filter((p) => p.site_visits > 0).sort((a, b) => b.site_visits - a.site_visits).slice(0, count);
}
