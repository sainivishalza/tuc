/** Compares product photos between suppliers and leaves a note for the owner. It blocks nothing. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { BUCKET } from "@/lib/supplierFileUpload";
import { photoPrint } from "@/lib/images";
import { copiedFrom, type Print } from "@/lib/photoMatch";

export async function readPhoto(url: string): Promise<Uint8Array | null> {
  const path = url.split(`/object/public/${BUCKET}/`)[1];
  // Only pictures in our own storage are opened, never an outside address.
  if (!path) return null;
  const { data } = await getSupabaseAdminClient().storage.from(BUCKET).download(decodeURIComponent(path));
  return data ? new Uint8Array(await data.arrayBuffer()) : null;
}

export async function checkProductPhotos(product: { id: string; supplier_id: string; image_urls: string[] }): Promise<void> {
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("photo_prints").select("url, supplier_id, print").limit(10_000);
  const all = (data ?? []) as Print[];
  const prints: string[] = [];
  for (const url of product.image_urls) {
    const known = all.find((p) => p.url === url);
    const bytes = known ? null : await readPhoto(url);
    const print = known?.print ?? (bytes ? await photoPrint(bytes) : null);
    if (!print) continue;
    prints.push(print);
    if (!known) await supabase.from("photo_prints").upsert({ url, supplier_id: product.supplier_id, print });
  }
  const others = copiedFrom(prints, product.supplier_id, all);
  let note: string | null = null;
  if (others.length) {
    const { data: names } = await supabase.from("suppliers").select("company_name").in("id", others);
    note = `Same photo as ${(names ?? []).map((n) => n.company_name).join(", ") || "another supplier"}`.slice(0, 300);
  }
  await supabase.from("supplier_products").update({ photo_note: note }).eq("id", product.id);
}

/** Products whose photos were never compared, a few each day. */
export async function checkOlderPhotos(): Promise<number> {
  const supabase = getSupabaseAdminClient();
  const [{ data: products }, { data: prints }] = await Promise.all([supabase.from("supplier_products").select("id, supplier_id, image_urls").limit(5000), supabase.from("photo_prints").select("url").limit(10_000)]);
  const known = new Set((prints ?? []).map((p) => String(p.url)));
  const waiting = ((products ?? []) as { id: string; supplier_id: string; image_urls: string[] }[]).filter((p) => p.image_urls.some((url) => !known.has(url))).slice(0, 40);
  for (const product of waiting) await checkProductPhotos(product);
  return waiting.length;
}
