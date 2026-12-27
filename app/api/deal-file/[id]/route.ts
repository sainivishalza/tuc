import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { DEAL_BUCKET, roomUser } from "@/lib/dealRoom";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("deal_messages").select("quote_request_id, file_path, file_name").eq("id", id).maybeSingle();
  if (!data?.file_path || !(await roomUser(data.quote_request_id))) return new Response("Not found.", { status: 404 });
  const { data: signed } = await supabase.storage.from(DEAL_BUCKET).createSignedUrl(data.file_path, 60, { download: data.file_name ?? true });
  if (!signed) return new Response("Not found.", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: signed.signedUrl, "Cache-Control": "no-store" } });
}
