// Runs once when the server process starts — which happens on every
// deploy, since the host restarts the Node process to pick up the new
// build. Used to purge the CDN edge cache automatically so visitors never
// get HTML from a stale edge pointing at deleted, content-hashed assets.
//
// Next.js awaits whatever this function returns before the server
// finishes starting up — so this deliberately does NOT await the purge.
// A slow or hanging Hostinger API call must never delay (or, worse,
// indefinitely block) the entire site from coming back up after a deploy.
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    import("@/lib/agent/timer").then(({ startAgentTimer }) => startAgentTimer()).catch((err) => console.log(`[startup] agent timer: ${String(err)}`));
    // Live site only. Waits so the new build is serving (and the cache purged) before anyone is invited to read it.
    if (process.env.NODE_ENV === "production") {
      setTimeout(() => {
        import("@/lib/indexnowDeployStore")
          .then(({ announceAfterDeploy }) => announceAfterDeploy())
          .then((result) => console.log(`[startup] IndexNow: ${result}`))
          .catch((err) => console.log(`[startup] IndexNow threw: ${err instanceof Error ? err.message : String(err)}`));
      }, 120_000).unref();
    }
    import("@/lib/hostinger")
      .then(({ purgeHostingerCache }) => purgeHostingerCache())
      .then((result) => {
        console.log(`[startup] Hostinger CDN purge: ${result.ok ? "ok" : "failed"} — ${result.message}`);
      })
      .catch((err) => {
        console.log(`[startup] Hostinger CDN purge threw: ${err instanceof Error ? err.message : String(err)}`);
      });
  }
}

// Next.js calls this for errors thrown while serving a request.
export async function onRequestError(err: unknown, request: { path: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { recordError } = await import("@/lib/errorLog");
  await recordError(request.path, err instanceof Error ? err.message : String(err));
}
