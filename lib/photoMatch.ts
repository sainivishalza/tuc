/** How many of the 64 bits differ. */
export function printDistance(a: string, b: string): number {
  let n = 0;
  for (let i = 0; i < 16; i += 2) {
    let bits = parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16);
    while (bits) {
      n += bits & 1;
      bits >>= 1;
    }
  }
  return n;
}

/** A plain wall or an empty frame looks like any other: too few edges to compare. */
export function isTooPlain(print: string): boolean {
  const ones = printDistance(print, "0000000000000000");
  return ones < 6 || ones > 58;
}

export interface Print {
  url: string;
  supplier_id: string;
  print: string;
}

/** Suppliers other than this one who already use the same picture. */
export function copiedFrom(prints: string[], supplierId: string, all: Print[]): string[] {
  const usable = prints.filter((p) => !isTooPlain(p));
  return [...new Set(all.filter((other) => other.supplier_id !== supplierId && usable.some((p) => printDistance(p, other.print) <= 8)).map((o) => o.supplier_id))];
}
