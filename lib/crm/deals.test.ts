import { describe, it, expect } from "vitest";
import { chance, countReasons, forecast } from "@/lib/crm/forecast";
import { findDuplicates } from "@/lib/crm/duplicates";
import { readCall } from "@/lib/crm/calls";
import { readPoints, writePoints } from "@/lib/crm/inspections";
import { sharedFileType } from "@/lib/fileTypes";
import { readHsAnswer } from "@/lib/hsCode";
import { priceRange, similarProducts } from "@/lib/priceRange";
import { quietDeals } from "@/lib/agent/plan";
import { FLAGS, readFlags } from "@/lib/flags";

const now = new Date("2026-12-27T12:00:00Z").getTime();

describe("deals", () => {
  it("weighs open deals only and keeps unpriced ones apart", () => {
    const deals = [
      { status: "contacted", quoted_value: 1000, expected_close: "2027-01-15", answer: "accepted" as const },
      { status: "new", quoted_value: 500, expected_close: null },
      { status: "contacted", quoted_value: null, expected_close: null },
      { status: "closed", quoted_value: 9999, expected_close: null },
    ];
    expect(forecast(deals)).toEqual({ open: 1500, likely: 950, unpriced: 1, months: [{ month: "2027-01", likely: 900 }, { month: "", likely: 50 }] });
    expect(chance({ status: "lost" })).toBe(0);
  });
  it("counts why deals were lost", () => {
    expect(countReasons([{ status: "lost", lost_reason: "Timing" }, { status: "lost", lost_reason: null }, { status: "lost", lost_reason: "Timing" }, { status: "new", lost_reason: "Timing" }])).toEqual([["Timing", 2], ["Not given", 1]]);
  });
  it("suggests the same person by phone or full name, not by a first name", () => {
    const c = (email: string, name: string, whatsapp: string | null) => ({ email, name, whatsapp, quote_count: 1 });
    expect(findDuplicates([c("a@x.co", "Ana", "+91 98967 39100"), c("b@x.co", "Bo", "0091-9896739100")])[0].why).toBe("Same WhatsApp number");
    expect(findDuplicates([c("a@x.co", "Ana Lopez", null), c("b@x.co", "ana  lopez", null)])).toHaveLength(1);
    expect(findDuplicates([c("a@x.co", "Ana", "123"), c("b@x.co", "Ana", "123")])).toEqual([]);
  });
  it("takes only a call time that can be kept", () => {
    const call = { name: "Ana", email: "a@x.co", wantedAt: "2026-12-28T09:00:00Z", timezone: "Asia/Dubai" };
    expect(readCall(call, now)).toMatchObject({ timezone: "Asia/Dubai", wanted_at: "2026-12-28T09:00:00.000Z" });
    expect(readCall({ ...call, timezone: "Mars/One" }, now)?.timezone).toBe("UTC");
    for (const wantedAt of ["2026-12-27T12:30:00Z", "2027-06-01T00:00:00Z", "soon", ""]) expect(readCall({ ...call, wantedAt }, now)).toBeNull();
  });
  it("follows up once per silence, and never after the customer answered", () => {
    const deal = { id: "1", email: "A@x.co", status: "contacted", created_at: "2026-12-01" };
    const sent = [{ thread: "a@x.co", created_at: "2026-12-10T00:00:00Z" }];
    expect(quietDeals([deal], sent, [], now).map((q) => q.ref)).toEqual(["follow:1:2026-12-10"]);
    expect(quietDeals([deal], sent, [{ thread: "a@x.co", created_at: "2026-12-11T00:00:00Z" }], now)).toEqual([]);
    expect(quietDeals([deal], [{ thread: "a@x.co", created_at: "2026-12-24T00:00:00Z" }], [], now)).toEqual([]);
    expect(quietDeals([deal], [], [], now)).toEqual([]);
  });
});

describe("files, inspections, codes and prices", () => {
  it("believes the file's bytes, not its name", () => {
    expect(sharedFileType("a.PDF", new Uint8Array([0x25, 0x50, 0x44, 0x46]))?.mime).toBe("application/pdf");
    expect(sharedFileType("a.pdf", new Uint8Array([0x3c, 0x68, 0x74, 0x6d]))).toBeNull();
    expect(sharedFileType("a.html", new Uint8Array([0x3c]))).toBeNull();
    expect(sharedFileType("a.constructor", new Uint8Array([1]))).toBeNull();
  });
  it("reads inspection points and writes them back", () => {
    const points = readPoints("+ Stitching: even\n- Colour: too dark\nno sign\n+ Labels");
    expect(points).toEqual([{ ok: true, label: "Stitching", note: "even" }, { ok: false, label: "Colour", note: "too dark" }, { ok: true, label: "Labels", note: "" }]);
    expect(readPoints(writePoints(points))).toEqual(points);
  });
  it("drops codes that cannot exist", () => {
    expect(readHsAnswer('Here: [{"code":"9405.21","about":"lamps"},{"code":"7700.00","about":"x"},{"code":"9405","about":"x"}]')).toEqual([{ code: "9405.21", about: "lamps" }]);
    expect(readHsAnswer("no idea")).toEqual([]);
    expect(readHsAnswer("[oops]")).toEqual([]);
  });
  it("gives a range from three like products up, by the same unit", () => {
    const p = (id: string, price: number, price_unit = "piece", category_id = "c") => ({ id, category_id, price_unit, price_tiers: [{ min_qty: 1, price }] });
    const list = [p("1", 2), p("2", 4), p("3", 6), p("4", 8), p("5", 1000), p("6", 1, "box")];
    expect(priceRange(list[0], list)).toEqual({ low: 4, high: 8, count: 5 });
    expect(priceRange(list[0], list.slice(0, 2))).toBeNull();
    expect(similarProducts(list[1], list, 2).map((x) => x.id)).toEqual(["1", "3"]);
  });
  it("starts with every switch off", () => {
    expect(Object.values(readFlags({}))).toEqual(Object.keys(FLAGS).map(() => false));
  });
});
