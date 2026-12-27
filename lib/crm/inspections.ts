export interface InspectionPoint {
  label: string;
  ok: boolean;
  note: string;
}

export interface Inspection {
  id: string;
  quote_request_id: string;
  inspected_on: string;
  inspector: string;
  place: string;
  result: "pending" | "passed" | "failed";
  points: InspectionPoint[];
  summary: string;
  photos: string[];
  shared: boolean;
}

export const RESULT_LABELS = { pending: "Not decided", passed: "Passed", failed: "Failed" } as const;

/** One point per line: "+ stitching: even" is good, "- colour: too dark" is a problem. */
export function readPoints(text: string): InspectionPoint[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().match(/^([+-])\s*([^:]{1,200})(?::\s*(.*))?$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .slice(0, 60)
    .map((m) => ({ ok: m[1] === "+", label: m[2].trim(), note: (m[3] ?? "").trim().slice(0, 500) }));
}

export const writePoints = (points: InspectionPoint[]): string => points.map((p) => `${p.ok ? "+" : "-"} ${p.label}${p.note ? `: ${p.note}` : ""}`).join("\n");
