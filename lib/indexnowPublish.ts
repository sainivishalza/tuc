import "server-only";
import { after } from "next/server";
import { sendToIndexNow } from "@/lib/indexnow";

/** Called when a page is saved as published. Only the live site tells anyone, and a failure never stops the save. */
export function announcePublished(path: string, status: string): void {
  if (status !== "published" || process.env.NODE_ENV !== "production") return;
  after(async () => {
    await sendToIndexNow([`https://theuniquechoice.com${path}`]);
  });
}
