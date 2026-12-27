import { describe, it, expect } from "vitest";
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
