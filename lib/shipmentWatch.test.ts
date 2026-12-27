import { describe, it, expect } from "vitest";
import { askForReview, expectedArrival, expectedDelivery, needsLook, type PastTrip, type WatchedShipment } from "@/lib/shipmentWatch";

const at = (event_at: string, description: string) => ({ event_at, description });

describe("expected arrival", () => {
  const sailed = at("2026-11-15T21:34:00Z", "[Nansha] Vessel departed. Estimated arrival: 2026-12-12.");
  it("takes the newest date, in our words or typed by hand", () => {
    expect(expectedArrival("in_transit", [sailed, at("2026-12-17T02:00:00Z", "[South Africa] Port congestion, estimated arrival time is 2026/12/9")])).toBe("2026-12-09");
    expect(expectedArrival("in_transit", [at("2026-11-16T00:00:00Z", "Customs release."), sailed])).toBe("2026-12-12");
  });
  it("is silent after arrival, without a date, and about the warehouse", () => {
    expect(expectedArrival("arrived", [sailed])).toBeNull();
    expect(expectedArrival("in_transit", [at("2026-11-16T00:00:00Z", "Vessel departed.")])).toBeNull();
    expect(expectedArrival("in_transit", [at("2026-11-16T00:00:00Z", "Container picked up. Estimated arrival at warehouse: 2026-11-13.")])).toBeNull();
  });
});

describe("shipments to look at", () => {
  const now = new Date("2026-12-27T10:00:00Z").getTime();
  const base: WatchedShipment = { id: "1", tracking_number: "A", customer_name: null, status: "in_transit", created_at: "2026-12-20T00:00:00Z", last_event_at: "2026-12-20T00:00:00Z", expected_arrival: null, not_found: false };
  it("leaves out what is fine or delivered", () => {
    expect(needsLook([base, { ...base, status: "delivered", last_event_at: "2026-01-01T00:00:00Z" }], now)).toEqual([]);
  });
  it("gives the reason, longest silence first", () => {
    const quiet = { ...base, id: "2", last_event_at: "2026-10-09T10:00:00Z" };
    const late = { ...base, id: "3", expected_arrival: "2026-12-21" };
    const unknown = { ...base, id: "4", not_found: true };
    expect(needsLook([late, unknown, quiet], now).map((r) => [r.shipment.id, r.reasons])).toEqual([
      ["2", ["No new update for 79 days"]],
      ["3", ["Was expected on 2026-12-21, no arrival yet"]],
      ["4", ["The carrier's page does not know this number"]],
    ]);
  });
});

describe("expected delivery", () => {
  const now = new Date("2026-12-27T00:00:00Z").getTime();
  const trip = (arrived: string | null, delivered: string | null): PastTrip => ({ received: null, departed: null, arrived, delivered });
  const past = [trip("2026-11-01", "2026-11-11"), trip("2026-11-01", "2026-11-13"), trip("2026-11-01", "2026-12-20")];
  it("adds the middle time of past shipments", () => expect(expectedDelivery(trip("2026-12-20", null), past, now)).toBe("2027-01-01"));
  it("is silent with too few, when passed, or delivered", () => {
    expect(expectedDelivery(trip("2026-12-20", null), past.slice(1), now)).toBeNull();
    expect(expectedDelivery(trip("2026-10-01", null), past, now)).toBeNull();
    expect(expectedDelivery(trip("2026-12-20", "2026-12-25"), past, now)).toBeNull();
  });
});

describe("asking for a review", () => {
  const s = (id: string, customer_email: string | null, milestone_delivered_at: string | null, review_asked_at: string | null = null) => ({ id, tracking_number: id, customer_name: null, customer_email, status: milestone_delivered_at ? ("delivered" as const) : ("arrived" as const), milestone_delivered_at, review_asked_at });
  it("asks each customer once, about the newest delivery", () => {
    expect(askForReview([s("1", "a@x.com", "2026-11-01"), s("2", "A@x.com", "2026-12-01"), s("3", "b@x.com", "2026-12-01"), s("4", "b@x.com", "2026-10-01", "2026-10-05"), s("5", "c@x.com", null), s("6", null, "2026-12-01")]).map((x) => x.id)).toEqual(["2"]);
  });
});
