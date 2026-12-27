/** Planned posts for the Facebook Page and Instagram. A post goes out once, after approval, and only while the switch is on. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { flagOn } from "@/lib/flagStore";
import { inboxSettings } from "@/lib/inbox/store";

export interface SocialPost {
  id: string;
  body: string;
  image_url: string;
  to_facebook: boolean;
  to_instagram: boolean;
  post_at: string;
  status: "draft" | "approved" | "posting" | "posted" | "failed";
  problem: string;
}

type Call = (path: string, body: Record<string, string>) => Promise<string>;

/** Sends to each chosen place and returns what went wrong, if anything. */
export async function publish(post: Pick<SocialPost, "body" | "image_url" | "to_facebook" | "to_instagram">, instagramId: string, call: Call): Promise<string[]> {
  const problems: string[] = [];
  const attempt = async (place: string, work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (err) {
      problems.push(`${place}: ${err instanceof Error ? err.message : "failed"}`);
    }
  };
  if (post.to_facebook) await attempt("Facebook", () => (post.image_url ? call("me/photos", { url: post.image_url, message: post.body }) : call("me/feed", { message: post.body })));
  if (post.to_instagram) {
    await attempt("Instagram", async () => {
      if (!/^\d+$/.test(instagramId)) throw new Error("add the Instagram account ID in Inbox settings");
      if (!post.image_url) throw new Error("a post needs a photo");
      const creation_id = await call(`${instagramId}/media`, { image_url: post.image_url, caption: post.body });
      await call(`${instagramId}/media_publish`, { creation_id });
    });
  }
  return problems;
}

export async function runSocialPosts(): Promise<number> {
  if (!(await flagOn("socialPosts"))) return 0;
  const supabase = getSupabaseAdminClient();
  const settings = await inboxSettings();
  if (!settings.meta_page_token) return 0;
  const { data } = await supabase.from("social_posts").select("*").eq("status", "approved").lte("post_at", new Date().toISOString()).order("post_at").limit(3);
  let sent = 0;
  for (const post of (data ?? []) as SocialPost[]) {
    // Taken first, so a second run cannot post it again.
    const { data: taken } = await supabase.from("social_posts").update({ status: "posting" }).eq("id", post.id).eq("status", "approved").select("id");
    if (!taken?.length) continue;
    const problems = await publish(post, settings.instagram_id, async (path, body) => {
      const res = await fetch(`https://graph.facebook.com/${path}`, { method: "POST", headers: { Authorization: `Bearer ${settings.meta_page_token}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`not accepted (HTTP ${res.status})`);
      return String((await res.json()).id ?? "");
    });
    await supabase.from("social_posts").update({ status: problems.length ? "failed" : "posted", problem: problems.join(". ").slice(0, 500) }).eq("id", post.id);
    if (!problems.length) sent++;
  }
  return sent;
}
