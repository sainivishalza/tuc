/** Every uploaded picture is written anew: this drops the place and camera details phones hide in it. */
import "server-only";
import sharp from "sharp";
import { WATERMARK_PNG } from "@/lib/watermark";

const MAX_PIXELS = 50_000_000;

export async function cleanImage(bytes: Uint8Array, options: { mark?: boolean } = {}): Promise<Buffer | null> {
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_PIXELS }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true });
    if (!options.mark) return await image.toBuffer();
    const { data, info } = await image.toBuffer({ resolveWithObject: true });
    const mark = await sharp(Buffer.from(WATERMARK_PNG, "base64")).resize(Math.max(60, Math.round(info.width * 0.35))).toBuffer();
    // A very small picture has no room for the mark.
    const { height = 0, width = 0 } = await sharp(mark).metadata();
    return height > info.height || width > info.width ? data : await sharp(data).composite([{ input: mark, gravity: "southeast" }]).toBuffer();
  } catch {
    return null;
  }
}

/** 64 bits that stay nearly the same when a picture is resized, compressed or lightly edited. */
export async function photoPrint(bytes: Uint8Array): Promise<string | null> {
  try {
    const pixels = await sharp(bytes, { limitInputPixels: MAX_PIXELS }).rotate().greyscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
    let print = "";
    for (let row = 0; row < 8; row++) {
      let byte = 0;
      for (let col = 0; col < 8; col++) byte = (byte << 1) | (pixels[row * 9 + col] > pixels[row * 9 + col + 1] ? 1 : 0);
      print += byte.toString(16).padStart(2, "0");
    }
    return print;
  } catch {
    return null;
  }
}

/** A small copy for an AI service: enough to see the product, with nothing hidden in it. */
export async function smallJpeg(bytes: Uint8Array): Promise<Buffer | null> {
  try {
    return await sharp(bytes, { limitInputPixels: MAX_PIXELS }).rotate().resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 75 }).toBuffer();
  } catch {
    return null;
  }
}
