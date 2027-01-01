import "server-only";
import sitemap from "@/app/sitemap";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { sendToIndexNow } from "@/lib/indexnow";
import { announceChanges, type Seen } from "@/lib/indexnowDeploy";

const table = () => getSupabaseAdminClient().from("platform_settings");

export const announceAfterDeploy = () =>
  announceChanges({
    load: async () => {
      const { data, error } = await table().select("indexnow_seen").eq("id", "default").maybeSingle();
      return error || !data ? null : ((data.indexnow_seen ?? {}) as Seen);
    },
    list: () => sitemap(),
    send: async (urls) => Boolean((await sendToIndexNow(urls))?.ok),
    save: async (seen) => {
      await table().update({ indexnow_seen: seen }).eq("id", "default");
    },
  });
