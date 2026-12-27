/** Who may open a deal's room: the team, or the signed-in client whose request it is. */
import "server-only";
import { getViewer } from "@/lib/staff";
import { getPortalEmailIfValid } from "@/lib/portalAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export const DEAL_BUCKET = "deal-files";

export interface DealMessage {
  id: string;
  sender: "client" | "team";
  author: string;
  body: string;
  file_name: string | null;
  created_at: string;
}

export type RoomUser = { side: "team" | "client"; name: string };

export async function roomUser(quoteId: string): Promise<RoomUser | null> {
  const viewer = await getViewer();
  if (viewer) return { side: "team", name: viewer.role === "owner" ? "The Unique Choice" : viewer.name };
  const email = await getPortalEmailIfValid();
  if (!email) return null;
  const { data } = await getSupabaseAdminClient().from("quote_requests").select("name, email").eq("id", quoteId).maybeSingle();
  return data && String(data.email).toLowerCase() === email.toLowerCase() ? { side: "client", name: String(data.name) } : null;
}
