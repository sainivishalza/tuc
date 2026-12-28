import { describe, it, expect } from "vitest";
import { oldSiteRedirects } from "@/lib/oldSite.mjs";

describe("old website addresses", () => {
  it("go permanently to a page on this site", () => {
    for (const r of oldSiteRedirects) {
      expect(r.destination, r.source).toMatch(/^\/en(\/[a-z0-9-]+)*$/);
      expect(r.permanent).toBe(true);
      expect(r.source, "never takes over a current page").toMatch(/\.html/);
    }
    expect(new Set(oldSiteRedirects.map((r) => r.source)).size).toBe(oldSiteRedirects.length);
  });
});
