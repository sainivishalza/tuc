import { readRates } from "@/lib/rates";

/** One request a day to the free rate service, shared by all visitors. */
export async function GET() {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 86_400 }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  const rates = res?.ok ? readRates(await res.json().catch(() => null)) : null;
  return Response.json({ rates }, { headers: { "Cache-Control": rates ? "public, max-age=21600" : "no-store" } });
}
