import { describe, it, expect } from "vitest";
import { contactToday, dueState, fillTemplate, sortTasks } from "@/lib/crm/tasks";

const now = new Date("2026-12-27T12:00:00Z").getTime();
const deal = (over: object) => ({ id: "1", name: "A", email: "A@x.com", status: "new", created_at: "2026-12-26T12:00:00Z", followup_sent_at: null, quoted_value: null, ...over });

describe("team work", () => {
  it("knows late, today and later", () => {
    expect([dueState("2026-12-26", "2026-12-27"), dueState("2026-12-27", "2026-12-27"), dueState("2027-01-01", "2026-12-27"), dueState(null, "2026-12-27")]).toEqual(["late", "today", "later", "none"]);
  });
  it("puts the earliest date first and undated work last", () => {
    const rows = [{ due_on: null, created_at: "1" }, { due_on: "2026-12-30", created_at: "2" }, { due_on: "2026-12-01", created_at: "3" }];
    expect(sortTasks(rows).map((r) => r.due_on)).toEqual(["2026-12-01", "2026-12-30", null]);
  });
  it("lists the unanswered and the quiet, not the just answered or the closed", () => {
    expect(contactToday([deal({})], {}, now)[0].reason).toBe("Not answered yet");
    expect(contactToday([deal({})], { "a@x.com": "2026-12-27T01:00:00Z" }, now)).toEqual([]);
    expect(contactToday([deal({ status: "contacted", created_at: "2026-12-01T00:00:00Z", quoted_value: 5 })], { "a@x.com": "2026-12-10T00:00:00Z" }, now)[0]).toMatchObject({ reason: "Has a quote, gone quiet", days: 17 });
    expect(contactToday([deal({ status: "closed", created_at: "2026-01-01T00:00:00Z" })], {}, now)).toEqual([]);
  });
  it("puts the first name in a saved reply", () => {
    expect(fillTemplate("Hi {name}, {NAME}", "Ana Lopez")).toBe("Hi Ana, Ana");
    expect(fillTemplate("Hi {name}", " ")).toBe("Hi there");
  });
});
