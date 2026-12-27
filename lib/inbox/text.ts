/** Making stored messages pleasant to read. Mail programs leave picture addresses and long links in the text. Pure, so it can be tested. */

/** Without addresses of pictures in brackets, invisible characters and piles of empty lines. */
export function cleanBody(body: string): string {
  return body
    .replace(/\[(?:https?:\/\/|cid:)[^\]\s]*\]/g, "")
    .replace(/[\u00AD\u034F\u200B-\u200D\u2060\uFEFF]+/g, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t\u00A0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type Piece = { text: string; href?: string };

/** Cuts the text into plain parts and links. A link shows its real site and a short path. */
export function splitLinks(text: string): Piece[] {
  return text.split(/(https?:\/\/[^\s<>"')\]]+)/).flatMap((part, i): Piece[] => {
    if (!part) return [];
    if (i % 2 === 0) return [{ text: part }];
    const end = part.match(/[.,;:!?]+$/)?.[0] ?? "";
    const href = end ? part.slice(0, -end.length) : part;
    try {
      const url = new URL(href);
      const path = url.pathname === "/" ? "" : url.pathname;
      return [{ text: url.host.replace(/^www\./, "") + (path.length > 24 ? `${path.slice(0, 24)}…` : path), href }, ...(end ? [{ text: end }] : [])];
    } catch {
      return [{ text: part }];
    }
  });
}

/** One line for the list. */
export function preview(subject: string, body: string): string {
  const text = splitLinks(cleanBody(body)).map((p) => p.text).join("").replace(/\s+/g, " ").trim();
  const title = subject.trim();
  return (text && title && !text.startsWith(title) ? `${title}: ${text}` : text || title).slice(0, 200);
}

export function timeAgo(iso: string, now: number): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (Number.isNaN(minutes)) return "";
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  if (minutes < 48 * 60) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(now - new Date(iso).getTime() > 300 * 86_400_000 ? { year: "numeric" } : {}) });
}
