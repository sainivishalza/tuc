import { readJson } from "@/lib/readLimited";

export const dynamic = "force-dynamic";

// Public pages repeat the same few reports on every view, so each kind is written to the log once per server run.
const seen = new Set<string>();

/** Browsers post here what the stricter trial policy would have blocked. Nothing is stored; it goes to the server log. */
export async function POST(request: Request) {
  const body = await readJson(request, 4_000);
  const report = (body?.["csp-report"] ?? {}) as Record<string, unknown>;
  const directive = String(report["effective-directive"] ?? report["violated-directive"] ?? "").slice(0, 100);
  const blocked = String(report["blocked-uri"] ?? "").slice(0, 200);
  const kind = `${directive} ${blocked}`;
  // The cap stops made-up reports from filling memory or the log.
  if (directive && seen.size < 200 && !seen.has(kind)) {
    seen.add(kind);
    console.warn("CSP trial:", JSON.stringify({ directive, blocked, page: String(report["document-uri"] ?? "").split("?")[0].slice(0, 200) }));
  }
  return new Response(null, { status: 204 });
}
