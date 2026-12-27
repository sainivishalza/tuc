import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { DEAL_BUCKET, roomUser } from "@/lib/dealRoom";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("inspections").select("quote_request_id, photos, shared").eq("id", id).maybeSingle();
  const user = data ? await roomUser(data.quote_request_id) : null;
  const path = data?.photos?.[Number(n)];
  if (!user || !path || (user.side === "client" && !data!.shared)) return new Response("Not found.", { status: 404 });
  const { data: file } = await supabase.storage.from(DEAL_BUCKET).download(path);
  if (!file) return new Response("Not found.", { status: 404 });
  return new Response(file, { headers: { "Content-Type": file.type, "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff" } });
}
