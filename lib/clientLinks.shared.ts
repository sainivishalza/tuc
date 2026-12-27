/** Plain helpers for the browser and the proxy, which cannot load the signing code. */
/** Digits for wa.me, or null when the number cannot be a full international one. */
export function whatsappDigits(number: string | null): string | null {
  const digits = (number ?? "").replace(/[^\d]/g, "").replace(/^00/, "");
  return digits.length >= 8 && digits.length <= 15 && !digits.startsWith("0") ? digits : null;
}

export const REFERRAL_COOKIE = "tuc_ref";
export const isReferralCode = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{8}$/.test(value);
