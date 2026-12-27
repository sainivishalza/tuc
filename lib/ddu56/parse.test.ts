import { describe, it, expect } from "vitest";
import { chinaTime, isSaved, kindOfNote, parseEvents, planUpdate, readEvent, type RawEvent } from "@/lib/ddu56/parse";

const ev = (time: string, place: string, text: string): RawEvent => ({ at: chinaTime(time)!, place, text });
const RECEIVED = ev("2026-09-07 17:25:14", "Shenzhen（深圳）", "Express information has been received（深圳仓收到货）");
const SAILED = ev("2026-09-24 19:49:02", "南沙", "Estimated Time of Departure（已开船）：预计到港时间 2026-10-14");
const DELIVERED = ev("2026-11-19 12:25:54", "南非", "Delivered（已签收）");

describe("DDU56 tracking", () => {
  it("reads the page, oldest first, in UTC", () => {
    const li = (d: string, l: string, t: string) => `<li class="layui-timeline-item trackitem"><p><span class="trackdate">${d}</span>${l ? `<span class="tracklocation">【${l}】</span>` : ""}<span class="trackinfo">${t}</span></p></li>`;
    expect(parseEvents(`<ul>${li("2026-11-19 12:25:54", "南非", "Delivered（已签收）")}${li("2026-10-21 09:42:52", "", "a &lt;b&gt; <i>c</i>")}${li("soon", "", "x")}</ul>`)).toEqual([
      { at: "2026-10-21T01:42:52.000Z", place: "", text: "a <b> c" },
      { at: "2026-11-19T04:25:54.000Z", place: "南非", text: "Delivered（已签收）" },
    ]);
    expect(parseEvents("<html>login</html>")).toEqual([]);
  });

  it("words updates like the ones typed by hand", () => {
    expect(readEvent(RECEIVED)?.description).toBe("[Shenzhen] Parcel received at warehouse.");
    expect(readEvent(SAILED)?.description).toBe("[Nansha] Vessel departed. Estimated arrival: 2026-10-14.");
    expect(readEvent({ ...SAILED, text: "甩柜延一水，预计开船时间2026/9/4" })?.description).toBe("[Nansha] Container moved to the next sailing. Estimated departure: 2026-09-04.");
    expect(readEvent({ ...SAILED, text: "Estimated Time of Departure（已开船）" })?.description).toBe("[Nansha] Vessel departed.");
    expect(readEvent({ ...DELIVERED, text: "【南沙】受大船航程影响预计开船时间更新为2026-08-27" })?.place).toBe("Nansha");
  });

  it("does not guess: extra words, unknown places and vessels go to a person", () => {
    expect(readEvent({ ...DELIVERED, text: "Delivered（已签收）：少一件" })).toBeNull();
    expect(readEvent({ ...DELIVERED, place: "月球" })).toBeNull();
    const odd = { ...DELIVERED, text: "由于船舶严重爆舱，预计开船时间为：2026/10/13" };
    const plan = planUpdate([RECEIVED, odd], []);
    expect(plan.review).toEqual([odd]);
    // The newest line is not understood, so the status stays as it is.
    expect(plan.status).toBeNull();
  });

  it("does not add what is there already, whatever its words or clock", () => {
    const by = (event_at: string, description: string) => [{ event_at, description }];
    expect(isSaved(RECEIVED.at, "received", by("2026-09-07T09:25:00+00:00", "Shenzhen Express information has been received"))).toBe(true);
    expect(isSaved(RECEIVED.at, "received", by("2026-09-07T17:25:14+00:00", "Parcel received at warehouse."))).toBe(true);
    expect(isSaved(DELIVERED.at, "delivered", by("2026-11-01T04:25:00+00:00", "[South Africa] Arrived at port."))).toBe(false);
    // Two delays a week apart are two updates.
    expect(isSaved("2026-11-18T03:11:00Z", "arriveLater", by("2026-11-11T01:12:00Z", "Port congestion. Estimated arrival: 2026-11-18."))).toBe(false);
  });

  it("knows its own words again, so a second run adds nothing", () => {
    const first = planUpdate([RECEIVED, SAILED, DELIVERED], []);
    expect(first.status).toBe("delivered");
    expect(first.location).toBe("South Africa");
    expect(first.milestones).toEqual({ milestone_received_at: RECEIVED.at, milestone_departed_at: SAILED.at, milestone_delivered_at: DELIVERED.at });
    for (const e of first.add) expect(kindOfNote(e.description)).toBe(e.kind);
    const again = planUpdate([RECEIVED, SAILED, DELIVERED], first.add.map((e) => ({ event_at: e.at, description: e.description })));
    expect([again.add, again.review, again.fresh]).toEqual([[], [], []]);
  });

  it("keeps a status set by hand when the page has nothing new", () => {
    expect(planUpdate([RECEIVED], [{ event_at: RECEIVED.at, description: "x" }]).status).toBeNull();
  });

  it("does not call a stop in a Chinese port the arrival, and takes one of two delivery lines", () => {
    const port = ev("2026-09-20 10:00:00", "南沙", "Actual Time of Arrival（已到港）");
    expect(planUpdate([port], [])).toMatchObject({ status: null, milestones: {} });
    expect(planUpdate([DELIVERED, { ...DELIVERED, place: "South Africa（南非）", text: "货物已签收" }], []).add).toHaveLength(1);
  });
});
