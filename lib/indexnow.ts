/** IndexNow asks Bing and others to re-read pages. The key is public by design: it is served at /<key>.txt. */
export const INDEXNOW_KEY = "59e2435700efb6a3c77fbb549be93f58";
const HOST = "theuniquechoice.com";

export function sendToIndexNow(urlList: string[]): Promise<Response | null> {
  return fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: INDEXNOW_KEY, keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`, urlList }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
}
