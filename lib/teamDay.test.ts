import { describe, expect, it } from "vitest";
import { todaysPlan, waitingList } from "./teamDay";

describe("the day view", () => {
  it("puts the longest wait first and marks more than a day", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    const list = waitingList(
      [
        { channel: "email", thread: "new@x.test", created_at: "2026-12-10T09:00:00Z" },
        { channel: "email", thread: "old@x.test", sender_name: "Old", created_at: "2026-12-09T12:00:00Z" },
      ],
      now,
    );
    expect(list).toEqual([
      { key: "email:old@x.test", who: "Old", hours: 24, escalate: true },
      { key: "email:new@x.test", who: "new@x.test", hours: 3, escalate: false },
    ]);
  });

  it("plans customers first and leaves out empty steps", () => {
    const none = { lateTasks: 0, hotBuyers: 0, escalations: 0, replyDrafts: 0, newQuotes: 0, postDrafts: 0, moneyFlags: 0, errors: 0 };
    expect(todaysPlan(none)).toEqual([]);
    expect(todaysPlan({ ...none, moneyFlags: 2, hotBuyers: 1 }).map((s) => s.href)).toEqual(["/admin/tasks", "/admin/finance"]);
  });
});
