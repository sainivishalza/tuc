import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { cleanImage, photoPrint } from "@/lib/images";
import { copiedFrom, isTooPlain, printDistance } from "@/lib/photoMatch";
import { productQuality } from "@/lib/productQuality";
import { supplierScore } from "@/lib/supplierScore";
import { SCAM_ALERTS } from "@/lib/scamAlerts";

/** A picture with edges, different for each seed. */
function picture(seed: number, size = 320) {
  const boxes = Array.from({ length: 14 }, (_, i) => `<rect x="${(i * 97 * seed) % 280}" y="${(i * 53 * (seed + 3)) % 280}" width="${30 + ((i * 31) % 60)}" height="${30 + ((i * 17 * seed) % 60)}" fill="hsl(${(i * 80) % 360} 60% ${20 + ((i * 23) % 60)}%)"/>`).join("");
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="#ddd"/>${boxes}</svg>`)).resize(size, size);
}

describe("pictures", () => {
  it("removes where and with what a photo was taken", async () => {
    const photo = await picture(1).jpeg().withExif({ IFD0: { Make: "SecretPhone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "22/1 30/1 0/1" } }).toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    const clean = (await cleanImage(new Uint8Array(photo)))!;
    const meta = await sharp(clean).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.format).toBe("jpeg");
  });
  it("marks a photo only when asked, and refuses what is not a picture", async () => {
    const photo = new Uint8Array(await picture(1).png().toBuffer());
    expect((await cleanImage(photo, { mark: true }))!.equals((await cleanImage(photo))!)).toBe(false);
    expect(await cleanImage(new Uint8Array(await picture(1, 40).png().toBuffer()), { mark: true })).not.toBeNull();
    expect(await cleanImage(new Uint8Array([1, 2, 3]))).toBeNull();
  });
  it("knows a resized copy, and not another picture", async () => {
    const first = (await photoPrint(new Uint8Array(await picture(1).jpeg().toBuffer())))!;
    const copy = (await photoPrint(new Uint8Array(await picture(1, 150).webp({ quality: 50 }).toBuffer())))!;
    const other = (await photoPrint(new Uint8Array(await picture(7).jpeg().toBuffer())))!;
    expect(printDistance(first, copy)).toBeLessThanOrEqual(8);
    expect(printDistance(first, other)).toBeGreaterThan(8);
    const all = [{ url: "a", supplier_id: "s1", print: first }];
    expect(copiedFrom([copy], "s2", all)).toEqual(["s1"]);
    expect(copiedFrom([copy], "s1", all)).toEqual([]);
    expect(isTooPlain("0000000000000000")).toBe(true);
    expect(copiedFrom(["0000000000000000"], "s2", [{ url: "b", supplier_id: "s1", print: "0000000000000000" }])).toEqual([]);
  });
});

describe("supplier trust", () => {
  it("says what a product page still needs", () => {
    const empty = { title: "x", description: null, image_urls: [], price_tiers: [], price_unit: null, moq: null, lead_time: null, category_id: null, port_of_shipment: null };
    expect(productQuality(empty).percent).toBe(0);
    expect(productQuality({ ...empty, description: "d".repeat(80), image_urls: ["1", "2", "3"], price_tiers: [{ min_qty: 1, price: 1 }], price_unit: "pc", moq: "1", lead_time: "1", category_id: "c", port_of_shipment: "p" })).toEqual({ percent: 100, missing: [] });
  });
  it("scores from 0 to 100", () => {
    const best = { checks: 7, totalChecks: 7, hasLicence: true, hasProfile: true, signed: true, productQuality: 100, reviewAverage: 5, reviewCount: 3, copiedPhotos: 0 };
    expect(supplierScore(best).score).toBe(100);
    expect(supplierScore({ checks: 0, totalChecks: 7, hasLicence: false, hasProfile: false, signed: false, productQuality: null, reviewAverage: null, reviewCount: 0, copiedPhotos: 5 }).score).toBe(0);
  });
  it("has the same alerts in every language", () => {
    for (const list of Object.values(SCAM_ALERTS)) {
      expect(list).toHaveLength(SCAM_ALERTS.en.length);
      for (const a of list) expect(a.title && a.sign && a.act).toBeTruthy();
    }
  });
});
