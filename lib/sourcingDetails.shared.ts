export const DETAIL_FIELDS = ["moq", "lead_time", "price_range", "included", "not_included", "suits", "not_suits"] as const;
export type DetailField = (typeof DETAIL_FIELDS)[number];
export type SourcingDetails = Record<DetailField, string> & { slug: string; locale: string; video_url: string; updated_at: string };

/** Dictionary names of the labels, in the order of DETAIL_FIELDS. */
export const DETAIL_LABELS = { moq: "moq", lead_time: "leadTime", price_range: "priceRange", included: "included", not_included: "notIncluded", suits: "suits", not_suits: "notSuits" } as const;

export const filledDetails = (row: SourcingDetails | null): DetailField[] => (row ? DETAIL_FIELDS.filter((f) => row[f]?.trim()) : []);
