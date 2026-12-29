import { describe, expect, it } from "vitest";
import { journey } from "./journey";

const at = "2027-01-01T00:00:00Z";

describe("journey", () => {
  it("shows nothing done before the first step", () => {
    const j = journey({ status: "not_shipped" });
    expect(j.started).toBe(false);
    expect(j.percent).toBe(0);
    expect(j.stages.map((s) => s.key).indexOf("customs")).toBe(9);
    expect(j.stages).toHaveLength(12);
  });

  it("marks earlier steps done when a later one is recorded", () => {
    const j = journey({ status: "in_transit", milestone_shipped_at: at });
    expect(j.stages.filter((s) => s.done)).toHaveLength(7);
    expect(j.stages.find((s) => s.current)?.key).toBe("shipped");
    expect(j.stages[0].date).toBeNull();
  });

  it("puts customs as the current step, not yet done", () => {
    const j = journey({ status: "customs_clearance", milestone_arrived_at: at });
    expect(j.stages.find((s) => s.current)?.key).toBe("customs");
    expect(j.stages[9]).toMatchObject({ done: false, date: null });
  });

  it("finishes when delivered", () => {
    const j = journey({ status: "delivered" });
    expect(j.percent).toBe(100);
    expect(j.stages.some((s) => s.current)).toBe(false);
  });
});
