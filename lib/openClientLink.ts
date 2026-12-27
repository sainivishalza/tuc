/** A private link that is correctly signed, not too old and not stopped by the owner. */
import "server-only";
import { stillOpen } from "@/lib/authMarks";
import { LINK_DAYS, verifyClientToken, type LinkKind } from "@/lib/clientLinks";

export async function openClientLink(kind: Exclude<LinkKind, "alert" | "reviewer">, token: string): Promise<string | null> {
  const id = verifyClientToken(kind, token);
  if (!id) return null;
  const issuedAt = Number(token.split(".")[2]) - LINK_DAYS * 86_400_000;
  return (await stillOpen(token, `${kind}:${id}`, issuedAt)) ? id : null;
}
