/** Picture cards for posts that have no product photo of their own, such as a customer's review or this week's shipments.
 * The words are drawn by the site itself, with free fonts, so there are no design tools or rights to worry about. */
import { wrap } from "@/lib/videoRender.mjs";

export const CARD_W = 1080;
export const CARD_H = 1350;

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const FONT = "Noto Sans Devanagari, Noto Sans, DejaVu Sans, sans-serif";

export interface Card {
  /** A small label at the top, like "Customer review". */
  label: string;
  heading: string;
  lines: string[];
  /** Stars from 1 to 5, for a review. */
  stars?: number;
  footer?: string;
}

/** The card's words over a dark panel. With a photo, the photo fills the top half. */
export function cardSvg(card: Card, withPhoto: boolean): string {
  const top = withPhoto ? 700 : 240;
  const heading = wrap(card.heading, withPhoto ? 26 : 20, withPhoto ? 2 : 3);
  const size = withPhoto ? 60 : 76;
  const headingSvg = heading.map((l, i) => `<text x="80" y="${top + 40 + i * (size + 16)}" font-size="${size}" font-weight="700" fill="#ffffff" font-family="${FONT}">${xml(l)}</text>`).join("");
  const afterHeading = top + 40 + heading.length * (size + 16) + 20;
  const stars = card.stars ? `<text x="80" y="${afterHeading + 20}" font-size="56" fill="#F59E0B" font-family="DejaVu Sans, sans-serif">${"★".repeat(Math.min(5, Math.max(1, Math.round(card.stars))))}</text>` : "";
  const linesTop = afterHeading + (card.stars ? 110 : 30);
  const body = card.lines.flatMap((l) => wrap(l, 38, 3)).slice(0, withPhoto ? 6 : 10);
  const bodySvg = body.map((l, i) => `<text x="80" y="${linesTop + i * 58}" font-size="42" fill="#E5E7EB" font-family="${FONT}">${xml(l)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}">
<rect x="0" y="${withPhoto ? 640 : 0}" width="${CARD_W}" height="${withPhoto ? CARD_H - 640 : CARD_H}" fill="#0B1F3A"/>
<rect x="60" y="${withPhoto ? 600 : 90}" width="${Math.min(900, 70 + [...card.label].length * 24)}" height="76" rx="38" fill="#F59E0B"/>
<text x="${60 + Math.min(900, 70 + [...card.label].length * 24) / 2}" y="${withPhoto ? 652 : 142}" font-size="40" font-weight="700" text-anchor="middle" fill="#111111" font-family="${FONT}">${xml(card.label)}</text>
${headingSvg}${stars}${bodySvg}
<text x="80" y="${CARD_H - 70}" font-size="44" font-weight="700" fill="#25D366" font-family="${FONT}">${xml(card.footer ?? "theuniquechoice.com")}</text>
</svg>`;
}

/** The finished card as a JPEG. */
export async function renderCard(card: Card, photo: Buffer | null): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const words = Buffer.from(cardSvg(card, !!photo));
  const base = photo
    ? await sharp(photo).rotate().resize(CARD_W, 680, { fit: "cover" }).extend({ bottom: CARD_H - 680, background: "#0B1F3A" }).png().toBuffer()
    : await sharp({ create: { width: CARD_W, height: CARD_H, channels: 3, background: "#0B1F3A" } }).png().toBuffer();
  return sharp(base).composite([{ input: words, left: 0, top: 0 }]).jpeg({ quality: 86 }).toBuffer();
}
