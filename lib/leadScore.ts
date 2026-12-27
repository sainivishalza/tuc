/** How ready to buy a quote request looks, from what the customer filled in. A hint for who to answer first. */
export interface LeadFacts {
  quantity: string | null;
  timeline: string | null;
  whatsapp: string | null;
  message: string | null;
  product: string | null;
  items: unknown[] | null;
  quoted_value: number | null;
}

export function leadScore(lead: LeadFacts): { score: number; label: "Hot" | "Warm" | "Cold" } {
  const amount = Number((lead.quantity ?? "").replace(/[,\s]/g, "").match(/\d+/)?.[0] ?? 0);
  let score = 0;
  if (lead.product?.trim() || lead.items?.length) score += 20;
  if (amount > 0) score += 15;
  if (amount >= 500 || (lead.items?.length ?? 0) >= 3) score += 15;
  if (lead.timeline?.trim()) score += 15;
  if (lead.whatsapp?.trim()) score += 15;
  if ((lead.message?.trim().length ?? 0) >= 40) score += 10;
  if ((lead.quoted_value ?? 0) > 0) score += 10;
  return { score, label: score >= 65 ? "Hot" : score >= 35 ? "Warm" : "Cold" };
}
