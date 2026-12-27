import { isAdminRequest } from "@/lib/adminAuth";
import { getSupplierEmailIfValid } from "@/lib/supplierAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { DOCS_BUCKET, PRIVATE_MARK } from "@/lib/supplierFileUpload";

export const dynamic = "force-dynamic";

/** A supplier's licence or visiting card: for the owner, or the supplier it belongs to, through a link that lasts a minute. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const column = kind === "license" ? "business_license_url" : kind === "card" ? "visiting_card_url" : null;
  const admin = await isAdminRequest();
  const email = admin ? null : await getSupplierEmailIfValid();
  if (!admin && !email) return new Response("Please sign in first.", { status: 401 });
  if (!column) return new Response("Not found.", { status: 404 });
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("suppliers").select("*").eq("id", id).maybeSingle();
  if (!data || (!admin && String(data.email).toLowerCase() !== email)) return new Response("Not found.", { status: 404 });
  const saved = String(data[column] ?? "");
  if (!saved.startsWith(PRIVATE_MARK)) return new Response("Not found.", { status: 404 });
  const { data: signed } = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(saved.slice(PRIVATE_MARK.length), 60);
  return signed ? new Response(null, { status: 302, headers: { Location: signed.signedUrl, "Cache-Control": "no-store" } }) : new Response("Not found.", { status: 404 });
}
