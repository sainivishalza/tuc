import { describe, it, expect } from "vitest";
import { awaitingReply, nextSearch, searchLines } from "@/lib/agent/plan";

describe("agent searches", () => {
  it("cleans the list and takes turns", () => {
    const lines = searchLines(" lamps Shenzhen \n\nab\nlamps Shenzhen\ntoys Kenya");
    expect(lines).toEqual(["lamps Shenzhen", "toys Kenya"]);
    expect(nextSearch(lines, 1)).toEqual({ query: "toys Kenya", cursor: 0 });
    expect(nextSearch(lines, 7)).toEqual({ query: "toys Kenya", cursor: 0 });
    expect(nextSearch([], 0)).toBeNull();
  });
});

describe("agent inbox", () => {
  it("picks only conversations the customer spoke last in", () => {
    const m = (thread: string, direction: string, created_at: string) => ({ channel: "email", thread, direction, created_at });
    expect(awaitingReply([m("a", "out", "3"), m("a", "in", "1"), m("b", "out", "1"), m("b", "in", "2")]).map((x) => x.thread)).toEqual(["b"]);
  });
});
