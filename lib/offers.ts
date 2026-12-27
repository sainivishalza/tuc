/** Turning suppliers' prices into a price for the customer. All amounts in US dollars, worked in cents. */
export interface Offer {
  id: string;
  supplier_name: string;
  unit_price: number;
  quantity: number;
  freight: number;
  lead_days: number | null;
  note: string;
}

export function offerTotals(offer: Pick<Offer, "unit_price" | "quantity" | "freight">, marginPercent: number) {
  const cost = Math.round((Number(offer.unit_price) * offer.quantity + Number(offer.freight)) * 100);
  const price = Math.round(cost * (1 + Math.max(0, marginPercent) / 100));
  return { cost: cost / 100, price: price / 100, profit: (price - cost) / 100, unit: Math.round(price / offer.quantity) / 100 };
}
