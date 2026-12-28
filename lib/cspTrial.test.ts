import { describe, expect, it, vi } from "vitest";
import { contentSecurityPolicy, strictTrialPolicy } from "@/lib/csp.mjs";
import { POST } from "@/app/api/csp-report/route";

const post = (body: unknown) => POST(new Request("http://x/api/csp-report", { method: "POST", body: JSON.stringify(body) }));

describe("strict CSP trial", () => {
  it("drops inline scripts and keeps every outside source of the enforced rule", () => {
    const trial = strictTrialPolicy("x.supabase.co");
    const enforced = contentSecurityPolicy("x.supabase.co", "'unsafe-inline'", true);
    expect(trial).toBe(`${enforced.replace(" 'unsafe-inline' https://plausible.io", " https://plausible.io")}; report-uri /api/csp-report`);
    expect(trial.match(/script-src[^;]*/)![0]).not.toContain("unsafe-");
  });

  it("logs each kind of report once and ignores junk", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const report = { "csp-report": { "effective-directive": "script-src-elem", "blocked-uri": "inline", "document-uri": "http://x/en?q=secret" } };
    expect((await post(report)).status).toBe(204);
    await post(report);
    await post({ nothing: true });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][1])).not.toContain("secret");
    warn.mockRestore();
  });
});
