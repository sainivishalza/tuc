/** Reading DDU56's public tracking page and turning its lines into our own short English updates. Pure, so it can be tested. */
import type { ShipmentStatus } from "@/lib/supabase/types";

export interface RawEvent {
  /** The exact time, read from the page's China time. */
  at: string;
  place: string;
  text: string;
}

export type Kind = "received" | "loaded" | "export" | "departLater" | "sailed" | "arriveLater" | "arrived" | "clearing" | "inspection" | "inspection2" | "release" | "pickup" | "warehouse" | "delivered";

export interface ReadEvent {
  at: string;
  kind: Kind;
  place: string;
  description: string;
}

const PLACES: Record<string, string> = { 深圳: "Shenzhen", 南沙: "Nansha", 蛇口: "Shekou", 盐田: "Yantian", 广州: "Guangzhou", 香港: "Hong Kong", 南非: "South Africa", 德班: "Durban", 约翰内斯堡: "Johannesburg", 转运中: "In transit" };
const IN_CHINA = new Set(["Shenzhen", "Nansha", "Shekou", "Yantian", "Guangzhou", "Hong Kong"]);

const DATE = "(\\d{4})[-/年](\\d{1,2})[-/月](\\d{1,2})日?";
const line = (pattern: string) => new RegExp(`^${pattern.replace("DATE", DATE)}$`, "i");
const NEW_SAILING = "[，,]?(?:最新)?预计开船时间(?:更新)?为?[：:]?\\s*DATE";
const NEW_ARRIVAL = "[，,]?(?:最新)?预计到港时间(?:更新)?为?[：:]?\\s*DATE";

/** Every line must match as a whole. Anything with other words in it is not guessed at: a person looks at it. */
const LINES: [RegExp, Kind, string][] = [
  [line("Express information has been received（.*仓收到货）"), "received", "Parcel received at warehouse."],
  [line("Loaded into container（已装柜）(?:[：:]\\s*预计开船时间\\s*DATE)?"), "loaded", "Loaded into container. Estimated departure: {date}."],
  [line("Customs clearance completed in China（国内报关已放行）"), "export", "Customs clearance completed in China."],
  [line(`甩柜延一水${NEW_SAILING}`), "departLater", "Container moved to the next sailing. Estimated departure: {date}."],
  [line(`(?:受大船航程影响|受船司调度影响|航程延误|船期延误)${NEW_SAILING}`), "departLater", "Vessel schedule changed. Estimated departure: {date}."],
  [line("Estimated Time of Departure（已开船）(?:[：:]\\s*预计到港时间\\s*DATE)?"), "sailed", "Vessel departed. Estimated arrival: {date}."],
  [line(`(?:码头|港口)(?:严重)?(?:拥堵|堵塞)${NEW_ARRIVAL}`), "arriveLater", "Port congestion. Estimated arrival: {date}."],
  [line(`(?:受航程影响|航程延误|船期延误)${NEW_ARRIVAL}`), "arriveLater", "Vessel delayed. Estimated arrival: {date}."],
  [line("Actual Time of Arrival（已到港）"), "arrived", "Arrived at port."],
  [line("In customs clearance（清关中）"), "clearing", "In customs clearance."],
  [line("Routine inspection by customs\\s*[(（]海关查验[)）]"), "inspection", "Routine inspection by customs."],
  [line("提柜过程中[，,]海关叫停进行二次查验"), "inspection2", "During container pickup, customs stopped the container for a second inspection."],
  [line("customs release（清关放行）"), "release", "Customs release."],
  [line("Container picked up\\s*[(（]已提柜[)）](?:[：:]\\s*预计\\s*DATE\\s*到仓)?"), "pickup", "Container picked up. Estimated arrival at warehouse: {date}."],
  [line("The goods have arrived at the Johannesburg warehouse\\.（货物已抵达约翰内斯堡仓）"), "warehouse", "Arrived at the Johannesburg warehouse."],
  [line("(?:Delivered（已签收）|货物已签收)"), "delivered", "Delivered."],
];

/** Null when the line, its place or its date is not one we know. */
export function readEvent(event: RawEvent): ReadEvent | null {
  // Some lines carry a second place in front of the text; that one is where it happened.
  const inner = event.text.match(/^【([^】]+)】\s*/);
  const text = inner ? event.text.slice(inner[0].length) : event.text;
  const place = placeName(inner ? inner[1] : event.place);
  if (place === null) return null;
  for (const [pattern, kind, words] of LINES) {
    const m = text.match(pattern);
    if (!m) continue;
    const date = m[1] ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
    const sentence = date ? words.replace("{date}", date) : words.replace(/ Estimated [^.]*\{date\}\./, "");
    return { at: event.at, kind, place, description: place ? `[${place}] ${sentence}` : sentence };
  }
  return null;
}

/** "" when the page gives no place, null when it gives one we do not know. */
function placeName(place: string): string | null {
  if (!place) return "";
  const latin = place.match(/^([A-Za-z ]+)（.*）$/);
  return latin ? latin[1].trim() : (PLACES[place] ?? null);
}

/** Copied text puts the place in front of the line without brackets. An unknown place stays in the text, so a person sees it. */
export function splitPlace(line: string): { place: string; text: string } {
  const m = line.match(/^([A-Za-z ]+（([^（）]+)）|[^\sA-Za-z（）]+)\s+(.+)$/);
  return m && PLACES[m[2] ?? m[1]] ? { place: m[1], text: m[3] } : { place: "", text: line };
}

/** "2026-11-19 12:25:54" in China is 04:25:54 in UTC. */
export function chinaTime(text: string): string | null {
  const m = text.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/);
  const date = m ? new Date(`${m[1]}T${m[2]}+08:00`) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}

const plain = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** The updates of one shipment, oldest first. */
export function parseEvents(html: string): RawEvent[] {
  return html
    .split(/<li[^>]*trackitem/)
    .slice(1)
    .flatMap((item) => {
      const part = (name: string) => plain(item.match(new RegExp(`class="${name}">([\\s\\S]*?)</span>`))?.[1] ?? "");
      const at = chinaTime(part("trackdate"));
      const text = part("trackinfo").slice(0, 600);
      return at && text ? [{ at, place: part("tracklocation").replace(/^【|】$/g, "").slice(0, 60), text }] : [];
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** What a line typed by hand says. The words differ from ours, the meaning does not. */
export function kindOfNote(text: string): Kind | null {
  const has = (pattern: RegExp) => pattern.test(text);
  if (has(/estimated departure updated|estimated (departure|shipping) (time|date)|estimated departure/i) && !has(/loaded into container|sailing completed/i)) return "departLater";
  if (has(/received at warehouse|information has been received|shipment received|warehouse received/i)) return "received";
  if (has(/loaded into container/i)) return "loaded";
  if (has(/clearance completed/i)) return "export";
  if (has(/vessel departed|sailing completed/i)) return "sailed";
  if (has(/estimated arrival|latest estimated/i)) return has(/picked up/i) ? "pickup" : "arriveLater";
  if (has(/johannesburg warehouse/i)) return "warehouse";
  if (has(/arrived at port|time of arrival/i)) return "arrived";
  if (has(/in customs clearance/i)) return "clearing";
  if (has(/second inspection/i)) return "inspection2";
  if (has(/inspection/i)) return "inspection";
  if (has(/customs release/i)) return "release";
  if (has(/picked up/i)) return "pickup";
  if (has(/delivered|signed for/i)) return "delivered";
  return null;
}

export interface SavedEvent {
  event_at: string;
  description: string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const REPEATS = new Set<Kind>(["departLater", "arriveLater"]);

/** Whether an update is on the shipment already. Hand-typed times can be off, some by the 8 hours between China and UTC. */
export function isSaved(at: string, kind: Kind | null, saved: SavedEvent[]): boolean {
  return saved.some((s) => {
    const gap = Math.abs(new Date(at).getTime() - new Date(s.event_at).getTime());
    if (gap < 2 * MINUTE) return true;
    const theirs = kindOfNote(s.description);
    if (kind && theirs === kind) return gap < (REPEATS.has(kind) ? 9 : 48) * HOUR;
    // A line one side cannot name: only the shifted clock counts as the same.
    return (!kind || !theirs) && Math.abs(gap - 8 * HOUR) < 2 * MINUTE;
  });
}

const STATUS: Record<Kind, ShipmentStatus> = {
  received: "ready_to_ship",
  loaded: "ready_to_ship",
  export: "ready_to_ship",
  departLater: "ready_to_ship",
  sailed: "in_transit",
  arriveLater: "in_transit",
  arrived: "arrived",
  clearing: "customs_clearance",
  inspection: "customs_inspection",
  inspection2: "customs_inspection",
  release: "arrived",
  pickup: "arrived",
  warehouse: "arrived",
  delivered: "delivered",
};

const MILESTONES: Partial<Record<Kind, string>> = { received: "milestone_received_at", loaded: "milestone_shipped_at", sailed: "milestone_departed_at", arrived: "milestone_arrived_at", delivered: "milestone_delivered_at" };

export interface Plan {
  add: ReadEvent[];
  review: RawEvent[];
  status: ShipmentStatus | null;
  location: string | null;
  milestones: Record<string, string>;
  /** Dates that come from an update we did not have. They replace a date typed earlier, which could only be an estimate. */
  fresh: string[];
}

/** What the page has that the shipment does not. The status is set only from the newest update, and only when we understood it. */
export function planUpdate(raw: RawEvent[], saved: SavedEvent[]): Plan {
  const add: ReadEvent[] = [];
  const review: RawEvent[] = [];
  const known: ReadEvent[] = [];
  let newest: ReadEvent | null = null;
  for (const event of raw) {
    const read = readEvent(event);
    newest = read;
    // The page writes some deliveries twice, in two languages.
    if (read && known.some((k) => k.kind === read.kind && k.at === read.at)) continue;
    if (read) known.push(read);
    if (isSaved(event.at, read?.kind ?? null, saved)) continue;
    if (read) add.push(read);
    else review.push(event);
  }
  const delivered = known.find((k) => k.kind === "delivered");
  const last = delivered ?? newest;
  const milestones: Record<string, string> = {};
  for (const event of known) {
    const field = MILESTONES[event.kind];
    // "Arrived" in a Chinese port is not the arrival the customer waits for.
    if (field && !milestones[field] && !(event.kind === "arrived" && IN_CHINA.has(event.place))) milestones[field] = event.at;
  }
  const inTransitStill = last?.kind === "arrived" && IN_CHINA.has(last.place);
  return {
    add,
    review,
    status: !last || !(add.length || delivered) ? null : inTransitStill ? null : STATUS[last.kind],
    location: last && last.place && last.place !== "In transit" ? last.place : null,
    milestones,
    fresh: add.flatMap((e) => (MILESTONES[e.kind] && milestones[MILESTONES[e.kind]!] === e.at ? [MILESTONES[e.kind]!] : [])),
  };
}
