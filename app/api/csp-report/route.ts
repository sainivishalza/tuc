import { recordCspReport } from "@/lib/cspReports";
import { readJson } from "@/lib/readLimited";

export const dynamic = "force-dynamic";

const withoutQuery = (value: unknown) => String(value ?? "").split(/[?#]/)[0].slice(0, 200);

/** Browsers post here what the stricter trial policy would have blocked. Admin lists it under Security reports. */
export async function POST(request: Request) {
  const body = await readJson(request, 4_000);
  const report = (body?.["csp-report"] ?? {}) as Record<string, unknown>;
  const directive = String(report["effective-directive"] ?? report["violated-directive"] ?? "").slice(0, 100);
  const blocked = withoutQuery(report["blocked-uri"]);
  // A visitor's own browser add-on is not something the site can fix.
  if (directive && !/^(chrome|moz|safari|safari-web)-extension/.test(blocked)) {
    await recordCspReport(directive, blocked, withoutQuery(report["document-uri"]));
  }
  return new Response(null, { status: 204 });
}
