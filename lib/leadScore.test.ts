import { describe, it, expect } from "vitest";
import { leadScore } from "@/lib/leadScore";

const empty = { quantity: null, timeline: null, whatsapp: null, message: null, product: null, items: null, quoted_value: null };

describe("lead score", () => {
  it("ranks a filled-in request above an empty one", () => {
    expect(leadScore(empty)).toEqual({ score: 0, label: "Cold" });
    expect(leadScore({ ...empty, product: "lamps", quantity: "1,000 pcs", timeline: "March", whatsapp: "+1" }).label).toBe("Hot");
    expect(leadScore({ ...empty, product: "lamps", quantity: "20" }).label).toBe("Warm");
  });
});
