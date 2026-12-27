/** One email to someone who just wrote a review, asking them to show the address is theirs. */
import "server-only";
import { createClientToken } from "@/lib/clientLinks";
import { sendEmail } from "@/lib/email";
import { takeAttempt } from "@/lib/rateLimit";

// Behind Hostinger's proxy the request address is an internal one.
const SITE_URL = "https://theuniquechoice.com";

export async function askToConfirmReview(id: string, email: string): Promise<void> {
  const token = createClientToken("reviewer", id);
  if (!token || !(await takeAttempt(`review-mail:${email}`, { maxAttempts: 2, windowMs: 86_400_000 })).allowed) return;
  const link = `${SITE_URL}/review/confirm/${token}`;
  const result = await sendEmail({ to: email, subject: "Confirm your review on The Unique Choice", html: `<p>Thank you for your review. Please confirm this is your email address:</p><p><a href="${link}">Confirm my review</a></p><p>If you did not write a review, ignore this email.</p>` });
  if (!result.ok) console.error(`[review] confirmation not sent: ${result.message}`);
}
