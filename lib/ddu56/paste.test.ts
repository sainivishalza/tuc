import { describe, it, expect } from "vitest";
import { parsePaste } from "@/lib/ddu56/paste";
import { planUpdate } from "@/lib/ddu56/parse";
import { checkWarning, type TrackingCheck } from "@/lib/ddu56/check";

const COPIED = `单号: FZBZA0907435
状态: 成功签收
国家: 南非
2026-11-19 12:25 南非 Delivered（已签收）
2026-10-21 09:42 港口堵塞，大船先停开普敦后停德班，预计到港时间2026/10/28
2026-09-07 17:25 Shenzhen（深圳） Express information has been received（深圳仓收到货）
================================
Waybill No: fzbza1026703
Status: In transit
Country: 南非
2026-11-24 22:35 南沙 Estimated Time of Departure（已开船）：预计到港时间 2026-12-06
2026-11-25 10:00 月球 Delivered（已签收）
================================`;

describe("pasted tracking", () => {
  it("reads the text of the copy button, shipment by shipment", () => {
    const [a, b] = parsePaste(COPIED);
    expect(a.number).toBe("FZBZA0907435");
    expect(a.events.map((e) => [e.at, e.place])).toEqual([["2026-09-07T09:25:00.000Z", "Shenzhen（深圳）"], ["2026-10-21T01:42:00.000Z", ""], ["2026-11-19T04:25:00.000Z", "南非"]]);
    const plan = planUpdate(a.events, []);
    expect(plan.add.map((e) => e.description)).toEqual(["[Shenzhen] Parcel received at warehouse.", "[South Africa] Delivered."]);
    expect(plan.review).toHaveLength(1);
    expect(b.number).toBe("FZBZA1026703");
    // A place we do not know is not guessed at.
    expect(planUpdate(b.events, []).review).toHaveLength(1);
  });
  it("adds nothing when the same updates are there with seconds", () => {
    const [a] = parsePaste(COPIED);
    expect(planUpdate(a.events, [{ event_at: "2026-11-19T04:25:54Z", description: "[South Africa] Delivered." }]).add.map((e) => e.kind)).toEqual(["received"]);
  });
  it("reads a plain list of numbers, each once", () => {
    expect(parsePaste("FZBZA0907435, FZBZA0915854；fzbza0907435\nFZB26090221 hello 2026").map((s) => s.number)).toEqual(["FZBZA0907435", "FZBZA0915854", "FZB26090221"]);
    expect(parsePaste("")).toEqual([]);
  });
});

describe("warning about the check", () => {
  const now = new Date("2026-12-27T00:00:00Z").getTime();
  const base: TrackingCheck = { id: "1", kind: "weekly", started_at: "2026-12-26T00:00:00Z", finished_at: "2026-12-26T00:01:00Z", checked: 5, changes: [], review: 0, missing: [], unmatched: [], failed: [], problem: "" };
  it("is silent when all is well, before the first check, and about pasted lists", () => {
    expect(checkWarning([base, { ...base, kind: "paste", started_at: "2026-12-26T09:00:00Z", problem: "x" }], now)).toBeNull();
    expect(checkWarning([], now)).toBeNull();
    expect(checkWarning([{ ...base, missing: ["A"] }], now)).toBeNull();
  });
  it("speaks up when the page fails, changes, or was not checked", () => {
    expect(checkWarning([{ ...base, problem: "answered 500." }], now)).toContain("answered 500");
    expect(checkWarning([{ ...base, failed: ["A: no updates"] }], now)).toContain("1 shipment");
    expect(checkWarning([{ ...base, missing: ["1", "2", "3", "4", "5"] }], now)).toContain("may have changed");
    expect(checkWarning([{ ...base, started_at: "2026-12-10T00:00:00Z" }], now)).toContain("more than a week");
    expect(checkWarning([{ ...base, finished_at: null }], now)).toContain("stopped");
    // An older failure is over once a newer check went well.
    expect(checkWarning([{ ...base, started_at: "2026-12-20T00:00:00Z", problem: "x" }, base], now)).toBeNull();
  });
});
