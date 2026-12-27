import { describe, it, expect } from "vitest";
import { offerTotals } from "@/lib/offers";

describe("supplier offers", () => {
  it("adds freight and margin without rounding drift", () => {
    expect(offerTotals({ unit_price: 0.1, quantity: 3, freight: 0.2 }, 10)).toEqual({ cost: 0.5, price: 0.55, profit: 0.05, unit: 0.18 });
    expect(offerTotals({ unit_price: 4.25, quantity: 500, freight: 300 }, 20)).toEqual({ cost: 2425, price: 2910, profit: 485, unit: 5.82 });
    expect(offerTotals({ unit_price: 1, quantity: 1, freight: 0 }, -50).price).toBe(1);
  });
});
