import { describe, expect, it } from "vitest";
import { feedPrice, feedReady, googleMerchantXml, leadDays, metaCatalogCsv, schemaAvailability, type FeedProduct } from "@/lib/catalogFeed";

const p = (over: Partial<FeedProduct> = {}): FeedProduct => ({ id: "11111111-1111-4111-8111-111111111111", title: "Steel bottle", description: "Keeps water cold, \"750 ml\"", image_urls: ["https://a/1.jpg", "https://a/2.jpg"], price_tiers: [{ min_qty: 100, price: 3 }, { min_qty: 1, price: 5 }], price_unit: "USD / piece", moq: "100", lead_time: "15-20 days", stock_status: "made_to_order", category_name: "Kitchen & Home", ...over });

describe("product lists for Meta and Google", () => {
  it("uses the price for the smallest order and its currency", () => {
    expect(feedPrice(p())).toEqual({ amount: 5, currency: "USD" });
    expect(feedPrice(p({ price_tiers: [], price_unit: null }))).toBeNull();
    expect(feedPrice(p({ price_unit: "INR" }))?.currency).toBe("INR");
  });
  it("reads lead times", () => {
    expect(leadDays("15-20 days")).toBe(20);
    expect(leadDays("2 weeks")).toBe(14);
    expect(leadDays(null)).toBe(30);
  });
  it("leaves out products without a photo or a price", () => {
    expect(feedReady(p({ image_urls: [] }))).toBe(false);
    expect(feedReady(p({ price_tiers: [{ min_qty: 1, price: 0 }] }))).toBe(false);
    const csv = metaCatalogCsv([p(), p({ id: "x", image_urls: [] })]);
    expect(csv.trim().split("\n")).toHaveLength(2);
  });
  it("writes Meta's file with quotes where needed and honest stock words", () => {
    const csv = metaCatalogCsv([p()]);
    expect(csv).toContain('"Keeps water cold, ""750 ml"" Minimum order: 100."');
    expect(csv).toContain("available for order");
    expect(csv).toContain("5.00 USD");
    expect(csv).toContain("https://theuniquechoice.com/en/products/11111111-1111-4111-8111-111111111111");
    expect(metaCatalogCsv([p({ stock_status: "in_stock" })])).toContain(",in stock,");
  });
  it("writes Google's file escaped, with a ready date for made-to-order products", () => {
    const xml = googleMerchantXml([p({ title: "Cup <b> & lid" })], Date.parse("2026-12-28T00:00:00Z"));
    expect(xml).toContain("Cup &amp; lid");
    expect(xml).not.toContain("<b>");
    expect(xml).toContain("<g:availability>backorder</g:availability>");
    expect(xml).toContain("<g:availability_date>2027-01-17</g:availability_date>");
    expect(xml).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(googleMerchantXml([p({ stock_status: "out_of_stock" })])).toContain("out_of_stock");
  });
  it("tells search engines the real stock state", () => {
    expect(schemaAvailability("in_stock")).toBe("https://schema.org/InStock");
    expect(schemaAvailability("made_to_order")).toBe("https://schema.org/BackOrder");
    expect(schemaAvailability("out_of_stock")).toBe("https://schema.org/OutOfStock");
  });
});
