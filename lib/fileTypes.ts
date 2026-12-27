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
  if (!type || !type.magic.every((b, i) => bytes[i] === b)) return null;
  if (ext === "xlsx" || ext === "docx") {
    // An office file is a zip. Its list of names must hold the parts of that kind of file, and no macro.
    const names = new TextDecoder("latin1").decode(bytes);
    if (!names.includes("[Content_Types].xml") || !names.includes(ext === "xlsx" ? "xl/" : "word/") || names.includes("vbaProject")) return null;
  }
  return { ext, mime: type.mime };
}
