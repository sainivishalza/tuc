import { describe, expect, it } from "vitest";
import { guessCategory, monthTotals, readEntry, readLines, unusual, type Entry } from "./finance";

const entry = (over: Partial<Entry>): Entry => ({ id: "1", happened_on: "2026-12-01", kind: "expense", amount: 10, currency: "USD", category: "Goods", party: "A", note: "", ...over });

describe("money entries", () => {
  it("accepts a clean entry and sorts it into a category", () => {
    const read = readEntry({ happened_on: "2026-12-02", kind: "Expense", amount: "120.50", currency: "usd", party: "DHL", note: "parcel" });
    expect(read).toEqual({ entry: { happened_on: "2026-12-02", kind: "expense", amount: 120.5, currency: "USD", category: "Shipping", party: "DHL", note: "parcel" } });
    expect(guessCategory("income", "x", "y")).toBe("Sales");
  });

  it("refuses a bad date, kind, amount or currency", () => {
    for (const bad of [{ happened_on: "2026-02-30" }, { kind: "gift" }, { amount: "0" }, { amount: "1,000" }, { amount: "-5" }, { currency: "US" }]) {
      expect(readEntry({ happened_on: "2026-12-02", kind: "expense", amount: "5", currency: "USD", ...bad })).toHaveProperty("error");
    }
  });

  it("reads pasted lines and says which line is wrong", () => {
    const read = readLines("2026-12-01,income,500,USD,Buyer,order, first half\n\nwrong line");
    expect(read.entries).toHaveLength(1);
    expect(read.entries[0].note).toBe("order, first half");
    expect(read.errors).toEqual(["Line 3: Give the date as year-month-day."]);
  });

  it("adds up per month and currency without mixing or drifting", () => {
    const totals = monthTotals([entry({ amount: 0.1 }), entry({ id: "2", amount: 0.2 }), entry({ id: "3", kind: "income", amount: 1 }), entry({ id: "4", currency: "CNY", amount: 7 })]);
    expect(totals).toEqual([
      { month: "2026-12", currency: "CNY", income: 0, expense: 7, left: -7 },
      { month: "2026-12", currency: "USD", income: 1, expense: 0.3, left: 0.7 },
    ]);
  });

  it("points out doubles, very large amounts and unsorted ones", () => {
    const usual = [1, 2, 3].map((n) => entry({ id: `u${n}`, party: `p${n}`, amount: 10 }));
    const flags = unusual([...usual, entry({ id: "big", party: "b", amount: 100 }), entry({ id: "twice", party: "p1", amount: 10 }), entry({ id: "none", category: "Other", party: "n" })]);
    expect(flags.map((f) => f.id)).toEqual(["big", "twice", "none"]);
  });
});
