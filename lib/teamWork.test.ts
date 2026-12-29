import { describe, expect, it } from "vitest";
import { funnel, launchMessages, leadIds, monthGrid, parseLaunch, readLeadFields, shiftMonth, ticketStatus, weekOnWeek, niceDay, niceMonth, countWords, indiaDay, indiaTime } from "./teamWork";

const at = "2027-01-15T00:00:00Z";
const now = Date.parse(at);

describe("team work", () => {
  it("counts the sales funnel", () => {
    const deals = ["new", "contacted", "closed", "lost"].map((status) => ({ status, created_at: at, quoted_value: 100 }));
    expect(funnel(deals)).toEqual({ enquiries: 4, contacted: 3, won: 1, lost: 1, conversion: 25, revenue: 100 });
    expect(funnel([]).conversion).toBe(0);
  });

  it("compares this week with the one before", () => {
    expect(weekOnWeek(["2027-01-14T00:00:00Z", "2027-01-07T00:00:00Z", "2026-12-01T00:00:00Z"], now)).toEqual({ now: 1, before: 1 });
  });

  it("lays out a month from Monday", () => {
    const grid = monthGrid("2027-02");
    expect(grid[0][0]).toBe("2027-02-01");
    expect(grid.flat().filter(Boolean)).toHaveLength(28);
    expect(monthGrid("2027-01")[0].indexOf("2027-01-01")).toBe(4);
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("writes dates the way people read them", () => {
    expect(niceDay("2026-12-29T10:00:00Z")).toBe("29 Dec 2026");
    expect(niceMonth("2026-12")).toBe("December 2026");
    expect(niceDay("soon")).toBe("soon");
  });

  it("uses India's day and time, and the singular for one", () => {
    expect(indiaDay("2026-12-31T20:00:00Z")).toBe("2027-01-01");
    expect(indiaTime("2026-12-31T20:00:00Z")).toBe("01:30");
    expect(countWords(1, "open tasks")).toBe("open task");
    expect(countWords(2, "open tasks")).toBe("open tasks");
  });

  it("opens a closed talk again when the customer writes", () => {
    const saved = { status: "closed" as const, updated_at: at };
    expect(ticketStatus(saved, "2027-01-14T00:00:00Z")).toBe("closed");
    expect(ticketStatus(saved, "2027-01-16T00:00:00Z")).toBe("open");
    expect(ticketStatus(undefined, at)).toBe("open");
  });

  it("reads only the known launch sections", () => {
    expect(parseLaunch('Here: {"plan":"Do it","other":"x","faq":5}')).toEqual({ plan: "Do it" });
    expect(parseLaunch("no json")).toBeNull();
    expect(launchMessages("LED lamps")[1].content).toBe("LED lamps");
  });

  it("takes lead ad ids from a page call only", () => {
    const change = { field: "leadgen", value: { leadgen_id: "1234567", form_id: "9" } };
    expect(leadIds({ object: "page", entry: [{ changes: [change, { field: "feed", value: {} }] }] })).toEqual([{ leadgen_id: "1234567", form_id: "9" }]);
    expect(leadIds({ object: "instagram", entry: [{ changes: [change] }] })).toEqual([]);
    expect(leadIds({ object: "page", entry: [{ changes: [{ field: "leadgen", value: { leadgen_id: "../x" } }] }] })).toEqual([]);
  });

  it("reads a lead's answers", () => {
    expect(readLeadFields({ field_data: [{ name: "full_name", values: ["A B"] }, { name: "email", values: ["a@b.co"] }] })).toMatchObject({ name: "A B", email: "a@b.co", phone: "" });
  });
});
