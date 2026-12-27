/** Files a customer or the team may share. The first bytes must match the name's type; the browser's word is not enough. */
const TYPES: Record<string, { mime: string; magic: number[] }> = {
  pdf: { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  png: { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  webp: { mime: "image/webp", magic: [0x52, 0x49, 0x46, 0x46] },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", magic: [0x50, 0x4b, 0x03, 0x04] },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: [0x50, 0x4b, 0x03, 0x04] },
};

export const SHARED_FILES = Object.keys(TYPES).map((ext) => `.${ext}`).join(",");

export function sharedFileType(name: string, bytes: Uint8Array): { ext: string; mime: string } | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const type = Object.hasOwn(TYPES, ext) ? TYPES[ext] : null;
  return type && type.magic.every((b, i) => bytes[i] === b) ? { ext, mime: type.mime } : null;
}
