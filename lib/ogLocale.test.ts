import { describe, expect, it } from "vitest";
import { ogLocale } from "@/lib/ogLocale";
import OGImage from "@/app/[locale]/opengraph-image";

describe("share pictures", () => {
  it("draws the Arabic pages' picture in English, since Arabic script stops the picture library", () => {
    expect(ogLocale("ar")).toBe("en");
    expect(ogLocale("hi")).toBe("hi");
    expect(ogLocale("en")).toBe("en");
  });
  it("makes a real picture for the Arabic pages", async () => {
    const res = await OGImage({ params: Promise.resolve({ locale: "ar" }) });
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  }, 30_000);
});
