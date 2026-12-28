/** Comments on our own Facebook and Instagram posts, as Meta reports them. Replies are only ever drafted here; the owner sends them from Admin. */

export interface NewComment {
  platform: "facebook" | "instagram";
  comment_id: string;
  post_ref: string;
  author: string;
  body: string;
  urgent: boolean;
  created_at: string;
}

/** Anger, a complaint or money trouble goes to the top of the list. */
const URGENT = /\b(scam|fraud|fake|cheat(ed)?|refund|money back|complain(t)?|worst|angry|never (came|arrived|received)|not (received|delivered)|police|court|lawyer|chor|dhokha|bekaar|ghatiya)\b/i;
export const isUrgent = (text: string): boolean => URGENT.test(text);

/* eslint-disable @typescript-eslint/no-explicit-any -- the webhook body is whatever Meta sends; every field is checked before use */
export function parseComments(payload: any, ownIds: string[] = []): NewComment[] {
  const out: NewComment[] = [];
  const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 2000) : "");
  const own = new Set(ownIds.filter(Boolean));
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const v = change?.value;
      if (!v) continue;
      if (payload.object === "page" && change.field === "feed" && v.item === "comment" && v.verb === "add") {
        // Our own replies come back the same way; they are not new comments.
        if (own.has(String(v.from?.id ?? "")) || String(v.from?.id ?? "") === String(entry?.id ?? "")) continue;
        if (typeof v.comment_id !== "string" || !v.comment_id) continue;
        const body = text(v.message);
        out.push({ platform: "facebook", comment_id: v.comment_id, post_ref: text(v.post_id), author: text(v.from?.name), body, urgent: isUrgent(body), created_at: new Date(Number(v.created_time) > 0 ? Number(v.created_time) * 1000 : Date.now()).toISOString() });
      }
      if (payload.object === "instagram" && change.field === "comments") {
        if (typeof v.id !== "string" || !v.id) continue;
        if (own.has(String(v.from?.id ?? "")) || String(v.from?.id ?? "") === String(entry?.id ?? "")) continue;
        const body = text(v.text);
        out.push({ platform: "instagram", comment_id: v.id, post_ref: text(v.media?.id), author: text(v.from?.username), body, urgent: isUrgent(body), created_at: new Date(Number(entry?.time) > 0 ? Number(entry.time) * 1000 : Date.now()).toISOString() });
      }
    }
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** The call that sends one reply under a comment. */
export function commentReplyRequest(platform: "facebook" | "instagram", commentId: string, text: string, pageToken: string): { url: string; body: object } | { error: string } {
  if (!pageToken) return { error: "Add the Facebook Page token in Inbox settings first." };
  if (!/^[\w.-]+$/.test(commentId)) return { error: "This comment cannot be answered." };
  return { url: `https://graph.facebook.com/${commentId}/${platform === "facebook" ? "comments" : "replies"}`, body: { message: text.slice(0, 2000) } };
}
