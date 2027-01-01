/** English titles written for search. The headings on the pages are separate and unchanged. */
const brand = (title: string) => `${title} — The Unique Choice`;

export const EN_TITLES = {
  home: brand("China & Hong Kong Sourcing Agent"),
  sourcing: brand("Products We Source from China & Hong Kong"),
  about: brand("About Us: China & Hong Kong Sourcing Agent"),
  contact: brand("Contact Our China Sourcing Team"),
};

const RETAIL: Record<string, string> = {
  "phone-accessories": "Phone Accessories Sourcing from China",
  "computer-accessories": "Computer Accessories Sourcing from China",
  "gaming-accessories": "Gaming Accessories Sourcing from China",
  gadgets: "Gadget Sourcing from China for Shops",
};

export const retailTitle = (slug: string): string | null => (RETAIL[slug] ? brand(RETAIL[slug]) : null);
