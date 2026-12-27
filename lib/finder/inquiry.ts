/** The first email to a company the finder turned up. Written for the owner to correct before sending. */
export const INQUIRIES_PER_DAY = 10;

export function inquiryDraft(kind: "supplier" | "client", company: string, product: string) {
  const name = company.replace(/\s+/g, " ").trim().slice(0, 100);
  const item = product.replace(/\s+/g, " ").trim().slice(0, 100) || "your products";
  return kind === "supplier"
    ? { subject: `Enquiry about ${item}`, body: `Hello ${name},\n\nWe are The Unique Choice, a sourcing and shipping company. We are looking for a supplier of ${item}.\n\nCould you send us your price list, minimum order quantity, lead time and any certificates?\n\nKind regards,\nThe Unique Choice team\nhttps://theuniquechoice.com` }
    : { subject: `Sourcing ${item}`, body: `Hello ${name},\n\nWe are The Unique Choice. We source products from manufacturers, check them and ship them.\n\nIf you buy ${item}, we would be glad to quote for your next order. May we?\n\nKind regards,\nThe Unique Choice team\nhttps://theuniquechoice.com` };
}
