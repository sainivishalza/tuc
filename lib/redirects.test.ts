import { describe, it, expect, vi } from "vitest";
import { redirectProblem, normalizePath } from "@/lib/redirects";

describe("redirects", () => {
  it("only sends people to pages on this site", () => {
    expect(redirectProblem("/old", "/en/products")).toBeNull();
    expect(redirectProblem("/old", "/")).toBeNull();
    for (const to of ["https://evil.example", "//evil.example", "/\\evil.example", "page"]) expect(redirectProblem("/old", to), to).toBeTruthy();
    for (const from of ["/admin/x", "/api/x", "old", "//x", "/"]) expect(redirectProblem(from, "/new"), from).toBeTruthy();
    expect(redirectProblem("/a/", "/a")).toBeTruthy();
    expect(normalizePath("/a/b/?q=1")).toBe("/a/b");
  });
});

describe("redirect list", () => {
  it("never makes a later page view wait for the database", async () => {
    vi.useFakeTimers();
    const answers: (() => void)[] = [];
    vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => answers.push(() => resolve({ ok: true, json: async () => [{ from_path: "/a", to_path: "/b" }] })))));
    const { findRedirect } = await import("@/lib/redirects");
    const first = findRedirect("/a");
    answers[0]();
    expect(await first).toBe("/b");
    vi.advanceTimersByTime(61_000);
    // The second refresh is never answered, and the page view still gets the old list at once.
    expect(await findRedirect("/a")).toBe("/b");
    expect(answers).toHaveLength(2);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
