import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export const dynamic = "force-dynamic";

/** For an uptime checker. Says only whether the site can reach its database. */
export async function GET() {
  let ok = false;
  try {
    const { error } = await getSupabaseAdminClient().from("platform_settings").select("id").eq("id", "default").single();
    ok = !error;
  } catch {
    ok = false;
  }
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
