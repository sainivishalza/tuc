/** The social agent's extra rounds: other kinds of post, rewrites of turned-down drafts, the WhatsApp Approve buttons,
 * alerts to the owner, the Sunday report, follower counts and a list of small creators. Everything is off until switched on,
 * and nothing here posts, pays or writes to customers or creators: posts are drafts for the owner to approve. */
import "server-only";
import { randomUUID } from "node:crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { askAi } from "@/lib/ai/store";
import { inboxSettings } from "@/lib/inbox/store";
import { getPublicProducts } from "@/lib/actions/supplierProducts";
import { SITE, PLATFORM_NAMES, campaignOf, type Platform, type PostKind } from "@/lib/socialPlatforms";
import { istDay, istHour, nextPostTime, parseDraft, platformsFor, postMessages } from "@/lib/socialDrafts";
import { approvalProblem, readPost, type SocialPost } from "@/lib/social";
import { riskyClaims } from "@/lib/socialSmart";
import { buttonsRequest, buttonPresses, readButtonId, sameNumber } from "@/lib/socialApprove";
import { renderCard, type Card } from "@/lib/socialCards";
import { VIDEO_BUCKET } from "@/lib/socialVideo";
import { fetchFile } from "@/lib/videoRender.mjs";
import {
  IDEA_INFO, abWinners, adCandidate, bundlePairs, collectionFor, comparePair, festivalsDue, finishCaption, hashtagsFor, nextIdea, parseFestivals,
  repeatedQuestions, weakPlatforms, weekOf, weeklyReport, type IdeaKind, type PostResult,
} from "@/lib/socialIdeas";
import { realHttp, socialSettings, writeSettings, type SocialSettings } from "@/lib/socialStore";
import { messageOwner } from "@/lib/socialAlerts";
import { whatsappLink } from "@/lib/whatsapp";
import en from "@/lib/dictionaries/en.json";

const secret = () => process.env.ADMIN_SESSION_SECRET ?? "";
export { messageOwner };

/** Approve and Turn down buttons on the owner's WhatsApp, one message per new draft, three at most a round. Drafts with a risky claim get no Approve button. */
export async function sendApproveButtons(settings: SocialSettings, postIds: string[]): Promise<number> {
  if (!settings.wa_approve_on || !postIds.length || !secret()) return 0;
  const inbox = await inboxSettings();
  const { data } = await getSupabaseAdminClient().from("social_posts").select("*").in("id", postIds.slice(0, 3));
  let sent = 0;
  for (const post of (data ?? []).map(readPost)) {
    if (post.risk) {
      if (await messageOwner(settings, `A new draft has a risky claim (${post.risk}), so it waits for you in Admin: https://theuniquechoice.com/admin/posts`)) sent++;
      continue;
    }
    const request = buttonsRequest(post, settings.approval_whatsapp, { token: inbox.whatsapp_token, phoneId: inbox.whatsapp_phone_id, secret: secret() });
    if ("error" in request) return sent;
    const res = await fetch(request.url, { method: "POST", headers: { Authorization: `Bearer ${request.token}`, "Content-Type": "application/json" }, body: JSON.stringify(request.body), signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (res?.ok) sent++;
  }
  return sent;
}

/** A button press on the owner's WhatsApp. Only his own approval number counts, the code must be signed, and the draft must still wait. */
export async function handleButtonPresses(payload: unknown): Promise<number> {
  const presses = buttonPresses(payload);
  if (!presses.length) return 0;
  const settings = await socialSettings();
  if (!settings.wa_approve_on) return 0;
  const supabase = getSupabaseAdminClient();
  let done = 0;
  for (const press of presses) {
    if (!sameNumber(press.from, settings.approval_whatsapp)) continue;
    const read = readButtonId(press.id, secret());
    if (!read) continue;
    const { data } = await supabase.from("social_posts").select("*").eq("id", read.postId).maybeSingle();
    if (!data) continue;
    const post = readPost(data);
    if (post.status !== "draft") {
      await messageOwner(settings, `That post is already ${post.status}, so nothing changed.`);
      continue;
    }
    if (read.action === "approve") {
      if (post.risk) {
        await messageOwner(settings, `This draft has a risky claim (${post.risk}). Approve it in Admin after a look: https://theuniquechoice.com/admin/posts`);
        continue;
      }
      const problem = approvalProblem(post);
      if (problem) {
        await messageOwner(settings, `This draft cannot go out as it is (${problem}). Change it in Admin: https://theuniquechoice.com/admin/posts`);
        continue;
      }
      const { data: changed } = await supabase.from("social_posts").update({ status: "approved", problem: "" }).eq("id", post.id).eq("status", "draft").select("id");
      if (changed?.length) {
        done++;
        await messageOwner(settings, `Approved: "${(post.title || post.body).slice(0, 60)}". It goes out at its planned time.`);
      }
    } else {
      const { data: changed } = await supabase.from("social_posts").update({ status: "rejected", reject_reason: "" }).eq("id", post.id).eq("status", "draft").select("id");
      if (changed?.length) done++;
    }
  }
  return done;
}

/** Upset comments: a WhatsApp message to the owner as soon as one comes in, once each. */
export async function alertUrgentComments(): Promise<number> {
  const settings = await socialSettings();
  if (!settings.alerts_on) return 0;
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_comments").select("id, platform, author, body").eq("urgent", true).eq("alerted", false).limit(5);
  let sent = 0;
  for (const c of data ?? []) {
    // Marked first, so a second webhook call does not send it twice.
    const { data: mine } = await supabase.from("social_comments").update({ alerted: true }).eq("id", c.id).eq("alerted", false).select("id");
    if (!mine?.length) continue;
    if (await messageOwner(settings, `An upset comment on ${PLATFORM_NAMES[c.platform as Platform] ?? c.platform} needs you. "${String(c.body).slice(0, 200)}" A reply draft waits in Admin > Social posts.`)) sent++;
  }
  return sent;
}

/** A post that passed the owner's number of views: he hears once. */
export async function alertViralPosts(posts: SocialPost[]): Promise<number> {
  const settings = await socialSettings();
  if (!settings.alerts_on) return 0;
  const supabase = getSupabaseAdminClient();
  let sent = 0;
  for (const p of posts) {
    if (p.viral_notified) continue;
    const views = Object.values(p.results).reduce((s, r) => s + Number(r?.stats?.views ?? 0), 0);
    if (views < settings.viral_views) continue;
    const { data: mine } = await supabase.from("social_posts").update({ viral_notified: true }).eq("id", p.id).eq("viral_notified", false).select("id");
    if (!mine?.length) continue;
    if (await messageOwner(settings, `A post is doing well: ${views} views and ${p.site_visits} visits to the site. "${(p.title || p.body).slice(0, 80)}". A good time to answer its comments.`)) sent++;
  }
  return sent;
}

/** The hashtags and lines the owner chose, added to every caption of a new draft. */
export async function polishCaptions(settings: SocialSettings, captions: Partial<Record<Platform, string>>, body: string, category: string | null | undefined, link: string): Promise<{ body: string; captions: Partial<Record<Platform, string>> }> {
  const { data } = await getSupabaseAdminClient().from("social_posts").select("body").order("created_at", { ascending: false }).limit(5);
  const recent = (data ?? []).flatMap((r) => String(r.body ?? "").match(/#[\p{L}\p{N}_]+/gu) ?? []);
  const tags = hashtagsFor(category, settings.category_hashtags, settings.hashtags, recent);
  const whatsapp = settings.whatsapp_line ? `WhatsApp: ${whatsappLink(`Hi, I saw your post. ${link}`.trim())}` : "";
  const extras = { tags, footer: settings.footer_line, whatsapp };
  return {
    body: finishCaption(body, "facebook", { ...extras, whatsapp: "" }),
    captions: Object.fromEntries(Object.entries(captions).map(([p, text]) => [p, finishCaption(String(text), p as Platform, extras)])),
  };
}

/** Uploads a picture card and gives its public address. */
async function uploadCard(card: Card, photoUrl: string | null): Promise<string | null> {
  const photo = photoUrl ? await fetchFile(photoUrl, "image").catch(() => null) : null;
  const bytes = await renderCard(card, photo);
  const name = `card-${randomUUID()}.jpg`;
  const bucket = getSupabaseAdminClient().storage.from(VIDEO_BUCKET);
  const { error } = await bucket.upload(name, bytes, { contentType: "image/jpeg", upsert: false });
  return error ? null : bucket.getPublicUrl(name).data.publicUrl;
}

interface IdeaPlan {
  idea: string;
  task: string;
  facts: string;
  media: string[];
  link: string;
  product_id: string | null;
  category?: string | null;
  card?: { card: Card; photo: string | null };
}

const usedKeys = async (prefix: string): Promise<Set<string>> => {
  const { data } = await getSupabaseAdminClient().from("social_posts").select("idea").like("idea", `${prefix}%`).limit(2000);
  return new Set((data ?? []).map((r) => String(r.idea)));
};

/** Products that were out of stock when the agent last looked and are in stock now. Keeps the record up to date. */
export async function backInStock(products: { id: string; stock_status: string }[]): Promise<string[]> {
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_stock_seen").select("product_id, stock_status").limit(10000);
  const seen = new Map((data ?? []).map((r) => [String(r.product_id), String(r.stock_status)]));
  const back = products.filter((p) => p.stock_status === "in_stock" && seen.get(p.id) === "out_of_stock").map((p) => p.id);
  const changed = products.filter((p) => seen.get(p.id) !== p.stock_status).map((p) => ({ product_id: p.id, stock_status: p.stock_status, seen_at: new Date().toISOString() }));
  if (changed.length) await supabase.from("social_stock_seen").upsert(changed, { onConflict: "product_id" });
  return back;
}

/** What each kind of post would be about today, for the kinds switched on. */
async function plansFor(settings: SocialSettings, now: number): Promise<Partial<Record<IdeaKind, IdeaPlan>>> {
  const supabase = getSupabaseAdminClient();
  const on = settings.ideas;
  const products = await getPublicProducts();
  const plans: Partial<Record<IdeaKind, IdeaPlan>> = {};
  const since30 = new Date(now - 30 * 86_400_000).toISOString();
  const productFacts = (p: (typeof products)[number]) => [`Name: ${p.title}`, p.category_name && `Category: ${p.category_name}`, `About: ${(p.description ?? "").slice(0, 600)}`, p.moq && `Minimum order: ${p.moq}`, p.lead_time && `Lead time: ${p.lead_time}`].filter(Boolean).join("\n");
  const link = (id: string) => `${SITE}/en/products/${id}`;

  // The stock record is kept up to date whether or not the kind is on, so switching it on later does not post old changes.
  const back = await backInStock(products);
  if (on.back_in_stock && back.length) {
    const used = await usedKeys("back_in_stock:");
    const p = products.find((x) => back.includes(x.id) && x.image_urls.length && !used.has(`back_in_stock:${x.id}:${istDay(now)}`));
    if (p) plans.back_in_stock = { idea: `back_in_stock:${p.id}:${istDay(now)}`, task: "a post saying this product is back in stock and ready to ship", facts: `${productFacts(p)}\nStock: back in stock now`, media: p.image_urls.slice(0, 10), link: link(p.id), product_id: p.id, category: p.category_name };
  }
  if (on.review) {
    const used = await usedKeys("review:");
    const { data } = await supabase.from("testimonials").select("id, name, company, quote, rating, locale").eq("status", "approved").gte("rating", 5).order("created_at", { ascending: false }).limit(50);
    const t = (data ?? []).find((r) => !used.has(`review:${r.id}`) && String(r.quote ?? "").length >= 20);
    if (t) {
      const who = [String(t.name ?? "").split(/\s+/)[0], t.company].filter(Boolean).join(", ");
      plans.review = { idea: `review:${t.id}`, task: "a thank-you post that shares one customer's 5-star review in their own words, quoted exactly", facts: `Review, 5 stars, by ${who}: "${String(t.quote).slice(0, 500)}"`, media: [], link: `${SITE}/en`, product_id: null, card: { card: { label: "Customer review", heading: `“${String(t.quote).slice(0, 140)}${String(t.quote).length > 140 ? "…" : ""}”`, lines: [who], stars: 5 }, photo: null } };
    }
  }
  if (on.real_photo) {
    const { data } = await supabase.from("social_customer_photos").select("*").eq("permission", true).is("posted_post_id", null).order("created_at").limit(1);
    const ph = data?.[0];
    if (ph) plans.real_photo = { idea: `real_photo:${ph.id}`, task: "a post sharing a real photo a customer sent of their order, thanking them", facts: `Customer: ${String(ph.customer_name || "a customer").split(/\s+/)[0]}\nAbout the photo: ${String(ph.caption ?? "").slice(0, 300)}`, media: [String(ph.image_url)], link: `${SITE}/en`, product_id: null };
  }
  if (on.compare) {
    const used = await usedKeys("compare:");
    const recent = new Set([...used].flatMap((k) => k.split(":").slice(1)));
    const pair = comparePair(products, recent);
    if (pair) plans.compare = { idea: `compare:${pair[0].id}:${pair[1].id}`, task: "a post that sets two products of the same kind side by side and says, from their facts only, which suits which buyer", facts: `Product A\n${productFacts(pair[0])}\n\nProduct B\n${productFacts(pair[1])}`, media: [pair[0].image_urls[0], pair[1].image_urls[0]], link: `${SITE}/en/products`, product_id: null, category: pair[0].category_name };
  }
  if (on.five_facts) {
    const used = await usedKeys("five_facts:");
    const p = products.find((x) => x.image_urls.length && (x.description ?? "").length > 120 && !used.has(`five_facts:${x.id}`));
    if (p) plans.five_facts = { idea: `five_facts:${p.id}`, task: "a carousel post of 5 useful things to know about this product, numbered 1 to 5, one short line each, all from its facts", facts: productFacts(p), media: p.image_urls.slice(0, 10), link: link(p.id), product_id: p.id, category: p.category_name };
  }
  if (on.festival) {
    const done = await usedKeys("festival:");
    const due = festivalsDue(parseFestivals(settings.festivals), istDay(now), done)[0];
    const top = products.find((x) => x.image_urls.length);
    if (due) plans.festival = { idea: `festival:${due.date}`, task: `a short greeting post for ${due.name}, and a reminder that businesses can source and ship products for the season with The Unique Choice`, facts: `Occasion: ${due.name}\nDate: ${due.date}${top ? `\nOne product we source: ${top.title}` : ""}`, media: [], link: `${SITE}/en/products`, product_id: null, card: { card: { label: due.name.split(" (")[0].slice(0, 30), heading: due.name.split(" (")[0], lines: [due.name.includes("(") ? due.name.slice(due.name.indexOf("(") + 1).replace(/\)$/, "") : "Source and ship for the season"] }, photo: top?.image_urls[0] ?? null } };
  }
  if (on.collection) {
    const { data } = await supabase.from("social_posts").select("idea").like("idea", "collection:%").gte("created_at", since30).limit(200);
    const recentCats = new Set((data ?? []).map((r) => String(r.idea).slice("collection:".length)));
    const c = collectionFor(products, recentCats);
    if (c) plans.collection = { idea: `collection:${c.category}`, task: `a post showing a few ${c.category} products together, inviting buyers to see the whole range`, facts: c.items.map((p, i) => `${i + 1}. ${p.title}${p.moq ? ` (minimum order ${p.moq})` : ""}`).join("\n"), media: c.items.map((p) => p.image_urls[0]).slice(0, 6), link: `${SITE}/en/products`, product_id: null, category: c.category };
  }
  if (on.bundle) {
    const { data } = await supabase.from("quote_requests").select("items, product").gte("created_at", new Date(now - 90 * 86_400_000).toISOString()).limit(2000);
    const requests = (data ?? []).map((r) => (Array.isArray(r.items) ? r.items.map((i: { name?: string; product?: string }) => String(i?.name ?? i?.product ?? "")) : [String(r.product ?? "")]));
    const byTitle = new Map(products.filter((p) => p.image_urls.length).map((p) => [p.title.trim().toLowerCase(), p]));
    const used = await usedKeys("bundle:");
    const pair = bundlePairs(requests).map((b) => [byTitle.get(b.a), byTitle.get(b.b)] as const).find(([a, b]) => a && b && !used.has(`bundle:${a.id}:${b.id}`));
    if (pair?.[0] && pair[1]) plans.bundle = { idea: `bundle:${pair[0].id}:${pair[1].id}`, task: "a post about two products that buyers often source together, so one order can bring both", facts: `Product A\n${productFacts(pair[0])}\n\nProduct B\n${productFacts(pair[1])}`, media: [pair[0].image_urls[0], pair[1].image_urls[0]], link: `${SITE}/en/products`, product_id: null, category: pair[0].category_name };
  }
  if (on.faq) {
    const { data } = await supabase.from("product_questions").select("question, answer").gte("created_at", since30).neq("answer", "").limit(1000);
    const used = await usedKeys("faq:");
    const answered = new Map((data ?? []).filter((q) => String(q.answer ?? "").trim()).map((q) => [String(q.question), String(q.answer)]));
    const top = repeatedQuestions([...answered.keys()], 1).find((q) => !used.has(`faq:${q.question.slice(0, 60)}`));
    if (top) plans.faq = { idea: `faq:${top.question.slice(0, 60)}`, task: "a post that answers a question buyers ask often, using only the answer given", facts: `Question: ${top.question}\nAnswer: ${answered.get(top.question) ?? ""}`, media: [], link: `${SITE}/en`, product_id: null, card: { card: { label: "Buyers ask", heading: top.question.slice(0, 120), lines: [String(answered.get(top.question) ?? "").slice(0, 200)] }, photo: null } };
  }
  if (on.shipped) {
    const { count } = await supabase.from("shipments").select("id", { count: "exact", head: true }).gte("milestone_shipped_at", new Date(now - 7 * 86_400_000).toISOString());
    const used = await usedKeys(`shipped:${weekOf(istDay(now))}`);
    if ((count ?? 0) >= 3 && !used.size) plans.shipped = { idea: `shipped:${weekOf(istDay(now))}`, task: `a short post saying The Unique Choice sent ${count} shipments to customers in the last 7 days, and thanking them. Use that exact number`, facts: `Shipments sent in the last 7 days: ${count}`, media: [], link: `${SITE}/en/track`, product_id: null, card: { card: { label: "This week", heading: `${count} shipments sent in 7 days`, lines: ["Thank you to every business that sourced with us."] }, photo: null } };
  }
  if (on.policy) {
    const month = istDay(now).slice(0, 7);
    const used = await usedKeys(`policy:${month}`);
    const items = (en as { faq?: { items?: { q: string; a: string }[] } }).faq?.items ?? [];
    if (!used.size && items.length) plans.policy = { idea: `policy:${month}`, task: "a post that explains simply how ordering works with The Unique Choice: samples, payment, inspection and shipping, from the site's own answers", facts: items.slice(0, 6).map((i) => `Q: ${i.q}\nA: ${i.a}`).join("\n\n"), media: [], link: `${SITE}/en`, product_id: null, card: { card: { label: "How it works", heading: "Ordering with The Unique Choice", lines: items.slice(0, 4).map((i) => i.q) }, photo: null } };
  }
  if (on.most_saved) {
    const { data } = await supabase.from("product_alerts").select("product_id").gte("created_at", since30).not("product_id", "is", null).limit(5000);
    const counts = new Map<string, number>();
    for (const r of data ?? []) counts.set(String(r.product_id), (counts.get(String(r.product_id)) ?? 0) + 1);
    const used = await usedKeys(`most_saved:${istDay(now).slice(0, 7)}`);
    const id = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const p = products.find((x) => x.id === id && x.image_urls.length);
    if (p && !used.size) plans.most_saved = { idea: `most_saved:${istDay(now).slice(0, 7)}:${p.id}`, task: "a post about the product that the most visitors asked to hear about this month", facts: `${productFacts(p)}\nVisitors who asked to hear about it this month: ${counts.get(p.id)}`, media: p.image_urls.slice(0, 10), link: link(p.id), product_id: p.id, category: p.category_name };
  }
  return plans;
}

/** Makes one draft from a plan. */
async function draftFromPlan(settings: SocialSettings, plan: IdeaPlan, offset: number, now: number): Promise<string | null> {
  const supabase = getSupabaseAdminClient();
  let media = plan.media.filter(Boolean);
  if (!media.length && plan.card) {
    const url = await uploadCard(plan.card.card, plan.card.photo).catch(() => null);
    if (url) media = [url];
  }
  const kind: PostKind = media.length > 1 ? "carousel" : media.length ? "photo" : "text";
  const platforms = platformsFor(kind, (pl) => settings.platforms[pl].on);
  if (!platforms.length) return null;
  const { data: rejected } = await supabase.from("social_posts").select("reject_reason").eq("status", "rejected").neq("reject_reason", "").order("created_at", { ascending: false }).limit(10);
  const answer = await askAi(postMessages(plan.task, plan.facts, settings, platforms, (rejected ?? []).map((r) => String(r.reject_reason))), { timeoutMs: 45_000 });
  if (!answer) return null;
  const draft = parseDraft(answer.text, platforms, settings.banned_words);
  if (!draft) return null;
  const polished = await polishCaptions(settings, draft.captions, draft.body, plan.category, plan.link);
  const risk = riskyClaims([polished.body, draft.title, ...Object.values(draft.captions)].join("\n"), plan.facts);
  const { data } = await supabase.from("social_posts").insert({
    body: polished.body,
    title: draft.title,
    captions: polished.captions,
    hook: draft.hooks[0] ?? "",
    risk: risk.join(", "),
    kind,
    media_urls: media.slice(0, 10),
    image_url: media[0] ?? "",
    link: plan.link,
    product_id: plan.product_id,
    idea: plan.idea,
    platforms,
    to_facebook: platforms.includes("facebook"),
    to_instagram: platforms.includes("instagram"),
    post_at: nextPostTime(now, settings.post_time, offset),
    status: "draft",
    made_by: "agent",
  }).select("id");
  const id = data?.[0]?.id ? String(data[0].id) : null;
  if (id && plan.idea.startsWith("real_photo:")) await supabase.from("social_customer_photos").update({ posted_post_id: id }).eq("id", plan.idea.slice("real_photo:".length));
  return id;
}

/** Once a day: one draft of another kind, until this week's number is reached. Gives the new draft's id. */
export async function runIdeas(settings: SocialSettings, now = Date.now(), force = false): Promise<{ made: string[]; problem?: string }> {
  if (!Object.values(settings.ideas).some(Boolean)) return { made: [] };
  if (!force && (settings.ideas_per_week < 1 || settings.last_idea_day === istDay(now))) return { made: [] };
  // A test from Admin does not use up the day's own round.
  if (!force) await writeSettings({ last_idea_day: istDay(now) });
  const supabase = getSupabaseAdminClient();
  const monday = Date.parse(`${weekOf(istDay(now))}T00:00:00Z`) - 330 * 60_000;
  // Only the drafts this round wrote count: videos, A/B second versions and rewrites made from them do not.
  const { data: week } = await supabase.from("social_posts").select("idea, created_at").neq("idea", "").neq("kind", "video").neq("variant", "b").is("rewrite_of", null).gte("created_at", new Date(monday).toISOString()).limit(500);
  if (!force && (week ?? []).length >= settings.ideas_per_week) return { made: [] };
  const plans = await plansFor(settings, now);
  const { data: last } = await supabase.from("social_posts").select("idea, created_at").neq("idea", "").order("created_at", { ascending: false }).limit(300);
  const lastUsed: Partial<Record<IdeaKind, string>> = {};
  for (const r of last ?? []) {
    const k = String(r.idea).split(":")[0] as IdeaKind;
    if (!lastUsed[k]) lastUsed[k] = String(r.created_at);
  }
  // Back in stock and festivals are time-bound, so they come first when they have something.
  const urgent = (["back_in_stock", "festival"] as IdeaKind[]).find((k) => plans[k]);
  const kind = urgent ?? nextIdea(settings.ideas, new Set(Object.keys(plans) as IdeaKind[]), lastUsed);
  if (!kind || !plans[kind]) return { made: [], problem: "Nothing new to post about for the kinds of post switched on." };
  const id = await draftFromPlan(settings, plans[kind]!, 1, now);
  return id ? { made: [id] } : { made: [], problem: `The ${IDEA_INFO[kind].name} draft could not be made. Check that a place for photo posts is switched on and an AI service answers.` };
}

/** Turned-down drafts with a reason: the agent writes each once more, with the reason in mind, as a new draft. Two a round at most. */
export async function rewriteTurnedDown(settings: SocialSettings, now = Date.now()): Promise<string[]> {
  if (!settings.rewrite_on) return [];
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_posts").select("*").eq("status", "rejected").eq("rewritten", false).eq("made_by", "agent").neq("reject_reason", "").is("rewrite_of", null).gte("created_at", new Date(now - 7 * 86_400_000).toISOString()).order("created_at").limit(2);
  const made: string[] = [];
  for (const row of data ?? []) {
    const post = readPost(row);
    // Marked first, so it is rewritten once only.
    const { data: mine } = await supabase.from("social_posts").update({ rewritten: true }).eq("id", post.id).eq("rewritten", false).select("id");
    if (!mine?.length) continue;
    const platforms = post.platforms.filter((p) => settings.platforms[p].on);
    if (!platforms.length) continue;
    const facts = `The earlier draft:\n${post.body}\n\nThe owner turned it down because: ${post.reject_reason}`;
    const answer = await askAi(postMessages("a new version of a post the owner turned down. Keep its facts, fix what the owner said, and write it fresh", facts, settings, platforms, [post.reject_reason]), { timeoutMs: 45_000 });
    const draft = answer ? parseDraft(answer.text, platforms, settings.banned_words) : null;
    if (!draft) continue;
    const risk = riskyClaims([draft.body, draft.title, ...Object.values(draft.captions)].join("\n"), post.body);
    const { data: inserted } = await supabase.from("social_posts").insert({
      body: draft.body, title: draft.title || post.title, captions: draft.captions, hook: draft.hooks[0] ?? "", risk: risk.join(", "), kind: post.kind, media_urls: post.media_urls, image_url: post.media_urls[0] ?? "",
      video_url: post.video_url, cover_url: post.cover_url, link: post.link, product_id: post.product_id, idea: post.idea, platforms, to_facebook: platforms.includes("facebook"), to_instagram: platforms.includes("instagram"),
      post_at: nextPostTime(now, settings.post_time, 1), status: "draft", made_by: "agent", rewrite_of: post.id,
    }).select("id");
    if (inserted?.[0]?.id) made.push(String(inserted[0].id));
  }
  return made;
}

/** A post's numbers, read from what is saved, for the reports. */
export function resultOf(p: SocialPost): PostResult {
  const engagement: Partial<Record<Platform, number>> = {};
  for (const [pl, r] of Object.entries(p.results) as [Platform, NonNullable<SocialPost["results"][Platform]>][]) {
    const s = r?.stats;
    if (s) engagement[pl] = Number(s.likes ?? 0) + Number(s.comments ?? 0) + Number(s.shares ?? 0) + Number(s.saves ?? 0);
  }
  return { id: p.id, title: p.title || p.body.slice(0, 80), kind: p.kind, idea: p.idea, hook: p.hook, variant: p.variant, ab_group: p.ab_group, product_id: p.product_id, post_at: p.post_at, platforms: p.platforms, site_visits: p.site_visits, actions: p.site_actions, engagement };
}

/** Posts of the last days, with their numbers. */
export async function recentResults(days: number, now = Date.now()): Promise<{ posts: SocialPost[]; results: PostResult[] }> {
  const { data } = await getSupabaseAdminClient().from("social_posts").select("*").eq("status", "posted").gte("post_at", new Date(now - days * 86_400_000).toISOString()).limit(500);
  const posts = (data ?? []).map(readPost);
  return { posts, results: posts.map(resultOf) };
}

/** How many visitors who came from a post then clicked WhatsApp or asked for a quote. */
export async function actionsFromPost(postId: string): Promise<number> {
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("analytics_events").select("session_id").eq("utm_campaign", campaignOf(postId)).not("session_id", "is", null).limit(2000);
  const sessions = [...new Set((data ?? []).map((r) => String(r.session_id)))];
  if (!sessions.length) return 0;
  const { data: clicks } = await supabase.from("analytics_events").select("session_id").eq("event_type", "cta_click").in("session_id", sessions.slice(0, 500)).limit(5000);
  return new Set((clicks ?? []).map((r) => String(r.session_id))).size;
}

/** Sunday evening, India time: one WhatsApp message with the week's numbers. */
export async function runWeeklyReport(settings: SocialSettings, now = Date.now(), force = false): Promise<boolean> {
  const day = istDay(now);
  if (!force && (!settings.weekly_report_on || new Date(`${day}T00:00:00Z`).getUTCDay() !== 0 || istHour(now) < 18 || settings.last_report_day === day)) return false;
  if (!force) await writeSettings({ last_report_day: day });
  const supabase = getSupabaseAdminClient();
  const { posts: weekPosts, results: week } = await recentResults(7, now);
  const views = weekPosts.reduce((s, p) => s + Object.values(p.results).reduce((t, r) => t + Number(r?.stats?.views ?? 0), 0), 0);
  const { results: month } = await recentResults(30, now);
  const { count: enquiries } = await supabase.from("quote_requests").select("id", { count: "exact", head: true }).gte("created_at", new Date(now - 7 * 86_400_000).toISOString());
  const { data: f } = await supabase.from("social_followers").select("day, followers").order("day", { ascending: false }).limit(20);
  const latestDay = f?.[0]?.day;
  const followers = latestDay ? (f ?? []).filter((r) => r.day === latestDay).reduce((s, r) => s + Number(r.followers), 0) : null;
  const sum = (fn: (p: PostResult) => number) => week.reduce((s, p) => s + fn(p), 0);
  const best = [...week].sort((a, b) => b.site_visits - a.site_visits || b.actions - a.actions)[0];
  const ad = adCandidate(month, now);
  const weak = weakPlatforms(month, (Object.keys(settings.platforms) as Platform[]).filter((p) => settings.platforms[p].on)).map((p) => PLATFORM_NAMES[p]);
  const text = weeklyReport({ posts: week.length, likes: sum((p) => Object.values(p.engagement).reduce((s, n) => s + (n ?? 0), 0)), views, visits: sum((p) => p.site_visits), actions: sum((p) => p.actions), enquiries: enquiries ?? 0, best: best?.title ?? "", followers }, ad?.title ?? null, weak);
  return messageOwner(settings, text);
}

/** Once a day: followers on each place that is switched on and has a key. */
export async function runFollowers(settings: SocialSettings, keys: { meta: string; instagramId: string; youtube: string; pinterest: string; x: string }, now = Date.now()): Promise<number> {
  if (!settings.stats_on || settings.last_follower_day === istDay(now)) return 0;
  await writeSettings({ last_follower_day: istDay(now) });
  const read = async (url: string, token: string, pick: (d: Record<string, unknown>) => unknown): Promise<number | null> => {
    if (!token) return null;
    const res = await realHttp(url, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    if (!res?.ok) return null;
    const n = Number(pick((await res.json().catch(() => ({}))) as Record<string, unknown>));
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  };
  /* eslint-disable @typescript-eslint/no-explicit-any -- each service answers in its own shape */
  const counts: Partial<Record<Platform, number | null>> = {
    facebook: settings.platforms.facebook.on ? await read("https://graph.facebook.com/v21.0/me?fields=followers_count,fan_count", keys.meta, (d: any) => d.followers_count ?? d.fan_count) : null,
    instagram: settings.platforms.instagram.on && /^\d+$/.test(keys.instagramId) ? await read(`https://graph.facebook.com/v21.0/${keys.instagramId}?fields=followers_count`, keys.meta, (d: any) => d.followers_count) : null,
    youtube: settings.platforms.youtube.on ? await read("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", keys.youtube, (d: any) => d.items?.[0]?.statistics?.subscriberCount) : null,
    pinterest: settings.platforms.pinterest.on ? await read("https://api.pinterest.com/v5/user_account", keys.pinterest, (d: any) => d.follower_count) : null,
    x: settings.platforms.x.on ? await read("https://api.x.com/2/users/me?user.fields=public_metrics", keys.x, (d: any) => d.data?.public_metrics?.followers_count) : null,
  };
  /* eslint-enable @typescript-eslint/no-explicit-any */
  const rows = Object.entries(counts).filter(([, n]) => typeof n === "number").map(([platform, followers]) => ({ day: istDay(now), platform, followers }));
  if (rows.length) await getSupabaseAdminClient().from("social_followers").upsert(rows, { onConflict: "day,platform" });
  return rows.length;
}

/** A list of small creators found by one web search, for the owner to look at and contact himself if he wants. Nobody is written to. */
export async function findInfluencers(query: string): Promise<{ added: number; error?: string }> {
  const q = query.trim().slice(0, 150);
  if (q.length < 3) return { added: 0, error: "Say what kind of creators to look for." };
  const { searchKey } = await import("@/lib/finder/search");
  const key = await searchKey();
  if (!key) return { added: 0, error: "Save a search key in Admin > System > Broker and lawyer finder first." };
  const res = await fetch("https://google.serper.dev/search", { method: "POST", headers: { "X-API-KEY": key, "Content-Type": "application/json" }, body: JSON.stringify({ q: `${q} (site:instagram.com OR site:youtube.com)`, num: 20 }), signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res?.ok) return { added: 0, error: `The search service answered ${res ? `HTTP ${res.status}` : "nothing"}.` };
  const rows = (((await res.json().catch(() => ({}))) as { organic?: { title?: string; link?: string; snippet?: string }[] }).organic ?? []);
  const profiles = rows
    .map((r) => ({ title: String(r.title ?? "").slice(0, 120), url: String(r.link ?? ""), about: String(r.snippet ?? "").slice(0, 300) }))
    .filter((r) => /^https:\/\/(www\.)?(instagram\.com\/[A-Za-z0-9_.]+\/?$|youtube\.com\/(@[A-Za-z0-9_.-]+|channel\/[A-Za-z0-9_-]+)\/?$)/.test(r.url));
  if (!profiles.length) return { added: 0 };
  const { data } = await getSupabaseAdminClient().from("social_influencers").upsert(profiles.map((p) => ({ name: p.title || p.url, url: p.url, platform: p.url.includes("youtube") ? "youtube" : "instagram", about: p.about })), { onConflict: "url", ignoreDuplicates: true }).select("id");
  return { added: data?.length ?? 0 };
}

/** Questions that came up again and again in comments, as hints for the site's FAQ. */
export async function commentQuestions(): Promise<{ question: string; times: number }[]> {
  const { data } = await getSupabaseAdminClient().from("social_comments").select("body").order("created_at", { ascending: false }).limit(1000);
  return repeatedQuestions((data ?? []).map((r) => String(r.body ?? ""))).slice(0, 10);
}

/** For A/B tests: the second version of a product draft, with the second-best opening line, a day later. */
export async function makeVariant(settings: SocialSettings, firstId: string, secondHook: string, facts: string): Promise<string | null> {
  if (!settings.ab_on || !secondHook) return null;
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("social_posts").select("*").eq("id", firstId).maybeSingle();
  if (!data) return null;
  const a = readPost(data);
  const group = randomUUID();
  const swap = (text: string) => (a.hook && text.startsWith(a.hook) ? `${secondHook}${text.slice(a.hook.length)}` : `${secondHook}\n\n${text}`);
  const body = swap(a.body);
  const captions = Object.fromEntries(Object.entries(a.captions).map(([k, v]) => [k, k === "x" || k === "pinterest" ? v : swap(String(v))]));
  // The new opening line is checked on its own, so a risky line cannot slip past the hold.
  const risk = riskyClaims([body, a.title, ...Object.values(captions)].join("\n"), facts).join(", ");
  const { data: inserted } = await supabase.from("social_posts").insert({
    body, title: a.title, captions, hook: secondHook, risk, kind: a.kind, media_urls: a.media_urls, image_url: a.media_urls[0] ?? "",
    link: a.link, product_id: a.product_id, platforms: a.platforms, to_facebook: a.platforms.includes("facebook"), to_instagram: a.platforms.includes("instagram"),
    post_at: new Date(Date.parse(a.post_at) + 86_400_000).toISOString(), status: "draft", made_by: "agent", variant: "b", ab_group: group, idea: a.idea,
  }).select("id");
  if (!inserted?.[0]?.id) return null;
  await supabase.from("social_posts").update({ variant: "a", ab_group: group }).eq("id", firstId);
  return String(inserted[0].id);
}

export { abWinners };
