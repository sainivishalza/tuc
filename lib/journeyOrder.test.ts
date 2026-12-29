import { describe, expect, it } from "vitest";
import { datesOutOfOrder } from "@/lib/journey";

describe("tracking dates out of order", () => {
  it("names the step that is dated before the one it follows", () => {
    expect(datesOutOfOrder({ milestone_ready_to_ship_at: "2026-01-05T10:00", milestone_qc_passed_at: "2026-01-09T10:00" })).toEqual([{ key: "readyToShip", after: "qcPassed" }]);
  });

  it("is silent for ordered and missing dates", () => {
    expect(datesOutOfOrder({ milestone_deposit_paid_at: "2026-01-01T10:00", milestone_received_at: "", milestone_delivered_at: "2026-02-01T10:00" })).toEqual([]);
  });
});
