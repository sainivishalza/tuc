import { describe, it, expect } from "vitest";
import { nextSearch, searchLines } from "@/lib/agent/plan";

describe("agent searches", () => {
  it("cleans the list and takes turns", () => {
    const lines = searchLines(" lamps Shenzhen \n\nab\nlamps Shenzhen\ntoys Kenya");
    expect(lines).toEqual(["lamps Shenzhen", "toys Kenya"]);
    expect(nextSearch(lines, 1)).toEqual({ query: "toys Kenya", cursor: 0 });
    expect(nextSearch(lines, 7)).toEqual({ query: "toys Kenya", cursor: 0 });
    expect(nextSearch([], 0)).toBeNull();
  });
});
