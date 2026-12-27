/** Locks keys that were saved before locking existed, or typed straight into the database. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { isSealed, seal } from "@/lib/secretBox";

const PLACES: [table: string, columns: string[]][] = [
  ["ai_providers", ["api_key"]],
  ["platform_settings", ["ai_api_key", "search_api_key", "admin_totp_secret"]],
  ["inbox_settings", ["imap_password", "meta_app_secret", "meta_page_token", "whatsapp_token", "google_client_secret", "meta_verify_token"]],
  ["admin_staff", ["totp_secret"]],
];

export async function lockSavedKeys(): Promise<void> {
  const supabase = getSupabaseAdminClient();
  for (const [table, columns] of PLACES) {
    const { data, error } = await supabase.from(table).select("*");
    if (error) throw new Error(`${table}: ${error.message}`);
    for (const row of data ?? []) {
      const locked = Object.fromEntries(
        columns.flatMap((column) => {
          const value = row[column];
          if (typeof value !== "string" || !value || isSealed(value)) return [];
          const result = seal(value);
          return isSealed(result) ? [[column, result]] : [];
        }),
      );
      if (!Object.keys(locked).length) continue;
      const { error: saveError } = await supabase.from(table).update(locked).eq("id", row.id);
      if (saveError) throw new Error(`${table}: ${saveError.message}`);
    }
  }
}
