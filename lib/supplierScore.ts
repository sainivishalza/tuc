/** A guide for the owner, from facts already on file. Buyers do not see it. */
export interface ScoreFacts {
  checks: number;
  totalChecks: number;
  hasLicence: boolean;
  hasProfile: boolean;
  signed: boolean;
  productQuality: number | null;
  reviewAverage: number | null;
  reviewCount: number;
  copiedPhotos: number;
}

export function supplierScore(f: ScoreFacts): { score: number; parts: { label: string; got: number; of: number }[] } {
  const parts = [
    { label: `Checks by our team (${f.checks} of ${f.totalChecks})`, of: 45, got: Math.round((45 * f.checks) / f.totalChecks) },
    { label: "Business licence on file", of: 10, got: f.hasLicence ? 10 : 0 },
    { label: "Profile filled in", of: 5, got: f.hasProfile ? 5 : 0 },
    { label: "Agreement signed", of: 10, got: f.signed ? 10 : 0 },
    { label: "Product pages complete", of: 10, got: Math.round((f.productQuality ?? 0) / 10) },
    { label: f.reviewCount ? `Buyer reviews (${f.reviewCount})` : "Buyer reviews (none yet)", of: 20, got: f.reviewAverage === null ? 0 : Math.round(4 * f.reviewAverage) },
  ];
  if (f.copiedPhotos) parts.push({ label: `Products with another supplier's photo (${f.copiedPhotos})`, of: 0, got: -Math.min(20, 10 * f.copiedPhotos) });
  return { score: Math.max(0, parts.reduce((sum, p) => sum + p.got, 0)), parts };
}
