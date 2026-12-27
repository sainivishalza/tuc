/** Reading what the owner pastes: a list of tracking numbers, or the text DDU56's "Copy all track details" button gives. Pure, so it can be tested. */
import { chinaTime, splitPlace, type RawEvent } from "@/lib/ddu56/parse";

export interface PastedShipment {
  number: string;
  /** Empty when only the number was pasted; then the updates are read from the page. */
  events: RawEvent[];
}

const HEADER = /^(?:Waybill No|单号)\s*[:：]\s*(\S+)/i;
const DATED = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})(?::(\d{2}))?\s+(.+)$/;
const NUMBER = /^(?=.*\d)[A-Z0-9-]{6,40}$/i;

export function parsePaste(text: string): PastedShipment[] {
  const found = new Map<string, PastedShipment>();
  const take = (raw: string) => {
    const number = raw.toUpperCase();
    if (!found.has(number)) found.set(number, { number, events: [] });
    return found.get(number)!;
  };
  let current: PastedShipment | null = null;
  for (const line of text.slice(0, 500_000).split(/\r?\n/).map((l) => l.trim())) {
    const header = line.match(HEADER);
    if (header) {
      current = take(header[1]);
      continue;
    }
    if (/^={5,}$/.test(line)) {
      current = null;
      continue;
    }
    const dated = line.match(DATED);
    if (dated) {
      const at = chinaTime(`${dated[1]} ${dated[2]}:${dated[3] ?? "00"}`);
      if (current && at) current.events.push({ at, ...splitPlace(dated[4].slice(0, 660)) });
      continue;
    }
    // Status and country lines belong to the shipment above them; other lines may be a plain list of numbers.
    if (!current) for (const word of line.split(/[\s,;；，、]+/)) if (NUMBER.test(word)) take(word);
  }
  for (const s of found.values()) s.events.sort((a, b) => a.at.localeCompare(b.at));
  return [...found.values()];
}
