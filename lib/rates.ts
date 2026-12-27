/** Daily exchange rates for the "about" prices. When the service does not answer, the fixed rates in lib/currency.ts are used. */
import { CURRENCIES } from "@/lib/currency";

export type Rates = Record<string, number>;

/** Keeps only our currencies, and refuses a rate more than half away from the one we know, which would be a mistake at the source. */
export function readRates(data: unknown): Rates | null {
  const source = data as { result?: unknown; base_code?: unknown; rates?: Record<string, unknown> } | null;
  if (source?.result !== "success" || source.base_code !== "USD" || !source.rates) return null;
  const rates: Rates = {};
  for (const { code, rate } of CURRENCIES) {
    const value = Number(source.rates[code]);
    if (Number.isFinite(value) && value > rate * 0.5 && value < rate * 1.5) rates[code] = value;
  }
  return Object.keys(rates).length ? rates : null;
}
