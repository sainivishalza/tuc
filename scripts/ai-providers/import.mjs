// Reads the list from export-island.php on standard input and adds it to ai_providers. Prints names only, never keys.
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");

let input = "";
for await (const chunk of process.stdin) input += chunk;
let rows, searchKey;
try {
  ({ providers: rows, search_api_key: searchKey } = JSON.parse(input));
} catch {
  throw new Error("Nothing readable came in from the export.");
}

const db = createClient(url, key, { auth: { persistSession: false } });
const table = db.from("ai_providers");
// Already saved services are left alone, so running this again changes nothing.
const { data, error } = await table.upsert(rows, { onConflict: "base_url,model", ignoreDuplicates: true }).select("name, model");
if (error) throw new Error(error.message);
console.log(`Added ${data.length} of ${rows.length}:`);
for (const row of data) console.log(`  ${row.name} | ${row.model}`);

if (searchKey) {
  // Only into an empty box, so a key typed into this site is never overwritten.
  const saved = await db.from("platform_settings").update({ search_api_key: searchKey }).eq("id", "default").is("search_api_key", null).select("id");
  if (saved.error) throw new Error(saved.error.message);
  console.log(saved.data.length ? "Search key added." : "A search key is already saved here; left as it is.");
}
