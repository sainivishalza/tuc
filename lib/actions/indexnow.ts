"use server";

import sitemap from "@/app/sitemap";
import { requireAdminAction } from "@/lib/adminAuth";
import { INDEXNOW_KEY } from "@/lib/indexnow";

/** Sends the public sitemap's addresses, only when the owner presses the button. */
export async function tellSearchEngines(): Promise<{ message: string }> {
  await requireAdminAction();
  const urlList = (await sitemap()).map((e) => e.url).slice(0, 10_000);
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: "theuniquechoice.com", key: INDEXNOW_KEY, keyLocation: `https://theuniquechoice.com/${INDEXNOW_KEY}.txt`, urlList }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (res?.ok) return { message: `${urlList.length} addresses sent.` };
  return { message: res ? `The service answered HTTP ${res.status}.` : "The service could not be reached." };
}
