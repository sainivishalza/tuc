/** Questions about a picture, sent only to services the owner marked as able to see. */
import "server-only";
import { askAi, listAiProviders } from "@/lib/ai/store";
import { smallJpeg } from "@/lib/images";

export async function canSee(): Promise<boolean> {
  return (await listAiProviders()).some((p) => p.is_active && p.can_see && p.api_key);
}

export async function askAboutPicture(bytes: Uint8Array, question: string): Promise<string | null> {
  const picture = await smallJpeg(bytes);
  if (!picture) return null;
  const answer = await askAi([{ role: "user", content: [{ type: "text", text: question }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${picture.toString("base64")}` } }] }], { timeoutMs: 20_000, budgetMs: 40_000 });
  return answer?.text ?? null;
}
