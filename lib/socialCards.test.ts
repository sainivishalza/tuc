import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { CARD_H, CARD_W, cardSvg, renderCard } from "@/lib/socialCards";

describe("picture cards", () => {
  it("escapes the words", () => {
    const svg = cardSvg({ label: "Review", heading: "<b>Great</b> & fast", lines: ["Ravi"] , stars: 5 }, false);
    expect(svg).not.toContain("<b>");
    expect(svg).toContain("&lt;b&gt;");
    expect(svg).toContain("★★★★★");
  });
  it("draws a JPEG of the right size, with or without a photo", async () => {
    const sharp = createRequire(import.meta.url)("sharp");
    const photo = await sharp({ create: { width: 600, height: 400, channels: 3, background: "#336699" } }).jpeg().toBuffer();
    for (const p of [null, photo]) {
      const card = await renderCard({ label: "This week", heading: "12 shipments sent in 7 days", lines: ["Thank you"] }, p);
      const meta = await sharp(card).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", CARD_W, CARD_H]);
    }
  });
});
