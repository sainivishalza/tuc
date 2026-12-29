import { describe, expect, it, vi } from "vitest";
import { contentSecurityPolicy, strictTrialPolicy } from "@/lib/csp.mjs";
import { POST } from "@/app/api/csp-report/route";

const record = vi.hoisted(() => vi.fn());
vi.mock("@/lib/cspReports", () => ({ recordCspReport: record }));

const post = (body: unknown) => POST(new Request("http://x/api/csp-report", { method: "POST", body: JSON.stringify(body) }));

describe("strict CSP trial", () => {
  it("drops inline scripts and keeps every outside source of the enforced rule", () => {
    const trial = strictTrialPolicy("x.supabase.co");
    const enforced = contentSecurityPolicy("x.supabase.co", "'unsafe-inline'", true);
    expect(trial).toBe(`${enforced.replace(" 'unsafe-inline' https://plausible.io", " https://plausible.io")}; report-uri /api/csp-report`);
    expect(trial.match(/script-src[^;]*/)![0]).not.toContain("unsafe-");
  });

  it("saves a report without its query string and ignores junk and add-ons", async () => {
    const send = (blocked: string) => post({ "csp-report": { "effective-directive": "script-src-elem", "blocked-uri": blocked, "document-uri": "http://x/en?q=secret" } });
    expect((await send("https://bad.example/a.js?k=secret")).status).toBe(204);
    await send("chrome-extension://abc/x.js");
    await post({ nothing: true });
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith("script-src-elem", "https://bad.example/a.js", "http://x/en");
  });
});
