import { describe, it, expect } from "vitest";
import { droppedPrice, newMatches, type ProductAlert } from "@/lib/alerts/match";
import { reviewAfterEdit, isApproved } from "@/lib/productReview";
import { readRates } from "@/lib/rates";
import { readFlags, isFlag } from "@/lib/flags";
import { endingChecks, validChecks } from "@/lib/supplierChecks";
import { publicSample, type SampleOrder } from "@/lib/crm/samples";
import { createClientToken, verifyClientToken } from "@/lib/clientLinks";

const alert: ProductAlert = { id: "a", kind: "search", email: "a@b.co", locale: "en", query: "desk lamp", category_id: null, max_price: 10, product_id: null, last_price: 8, confirmed_at: "x", checked_at: "2026-12-20" };
const product = { id: "p", title: "LED desk lamp", description: null, category_id: "c", price_tiers: [{ min_qty: 1, price: 9 }, { min_qty: 100, price: 7 }], approved_at: "2026-12-25", created_at: "2026-01-01" };

describe("product alerts", () => {
  it("reports a product once it is approved, within the price and category", () => {
    expect(newMatches(alert, [product])).toHaveLength(1);
    expect(newMatches({ ...alert, checked_at: "2026-12-26" }, [product])).toHaveLength(0);
    expect(newMatches({ ...alert, max_price: 5 }, [product])).toHaveLength(0);
    expect(newMatches({ ...alert, category_id: "other" }, [product])).toHaveLength(0);
    expect(newMatches({ ...alert, query: "desk chair" }, [product])).toHaveLength(0);
  });
  it("reports only a real drop", () => {
    expect(droppedPrice(alert, product)).toBe(7);
    expect(droppedPrice({ ...alert, last_price: 7 }, product)).toBeNull();
    expect(droppedPrice(alert, undefined)).toBeNull();
  });
  it("keeps the stop link working for years, and only for alerts", () => {
    process.env.PORTAL_SESSION_SECRET = "test";
    const token = createClientToken("alert", "a", 0, 3650)!;
    expect(verifyClientToken("alert", token, 3000 * 86_400_000)).toBe("a");
    expect(verifyClientToken("quote", token, 1)).toBeNull();
  });
});

describe("approval, rates, switches, checks and samples", () => {
  it("asks for a new look after new words or photos, not after a new price", () => {
    const before = { title: "A", description: null, image_urls: ["1"], review_status: "approved" as const };
    expect(reviewAfterEdit(before, { title: "A", description: null, image_urls: ["1"] })).toBe("approved");
    expect(reviewAfterEdit(before, { title: "A", description: null, image_urls: ["2"] })).toBe("pending");
    expect(reviewAfterEdit({ ...before, review_status: "rejected" }, { title: "A", description: null, image_urls: ["1"] })).toBe("rejected");
    expect(isApproved({ review_status: undefined as never })).toBe(true);
    expect(isApproved({ review_status: "pending" })).toBe(false);
  });
  it("refuses rates that cannot be right", () => {
    expect(readRates({ result: "success", base_code: "USD", rates: { EUR: 0.9, INR: 900, CNY: "x" } })).toEqual({ EUR: 0.9 });
    expect(readRates({ result: "error" })).toBeNull();
    expect(readRates(null)).toBeNull();
  });
  it("treats a missing or odd switch as off", () => {
    expect(readFlags(null).alerts).toBe(false);
    expect(readFlags({ alerts: "true" }).alerts).toBe(false);
    expect(readFlags({ alerts: true }).alerts).toBe(true);
    expect(isFlag("constructor")).toBe(false);
  });
  it("does not count a check past its end date", () => {
    const checks = [{ check_key: "licence" as const, expires_on: "2026-12-01" }, { check_key: "visit" as const, expires_on: null }];
    expect(validChecks(checks, "2026-12-27").map((c) => c.check_key)).toEqual(["visit"]);
    expect(endingChecks(checks, "2026-11-15")).toHaveLength(1);
    expect(endingChecks(checks, "2026-10-01")).toHaveLength(0);
  });
  it("never shows the customer the supplier, cost or note", () => {
    const sample: SampleOrder = { id: "1", quote_request_id: "q", product: "Lamp", supplier_name: "Secret Co", status: "sent", tracking_number: "T1", cost: 5, note: "n", created_at: "", updated_at: "" };
    expect(Object.keys(publicSample(sample)).sort()).toEqual(["id", "product", "status", "tracking_number", "updated_at"]);
  });
});
