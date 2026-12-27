import { gzipSync } from "node:zlib";
import { isAdminRequest } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { recordCronRun } from "@/lib/cronHealth";
import { tarEntry } from "@/lib/tar";
import { formPassword, lockedDownload, MIN_PASSWORD } from "@/lib/lockedFile";

export const dynamic = "force-dynamic";

/** Every uploaded file in every storage bucket, one at a time, so memory stays small. */
async function* archive() {
  const storage = getSupabaseAdminClient().storage;
  const failed: string[] = [];
  const { data: buckets, error } = await storage.listBuckets();
  if (error) failed.push(`buckets: ${error.message}`);
  // The site's own locked table copies are downloaded with the other button.
  for (const bucket of (buckets ?? []).filter((b) => b.name !== "backups")) {
    const folders = [""];
    while (folders.length) {
      const folder = folders.pop()!;
      for (let offset = 0; ; offset += 1000) {
        const { data, error: listError } = await storage.from(bucket.name).list(folder, { limit: 1000, offset });
        if (listError) failed.push(`${bucket.name}/${folder}: ${listError.message}`);
        for (const item of data ?? []) {
          const path = folder ? `${folder}/${item.name}` : item.name;
          // A folder has no id of its own.
          if (!item.id) {
            folders.push(path);
            continue;
          }
          const file = await storage.from(bucket.name).download(path);
          if (file.data) yield tarEntry(`${bucket.name}/${path}`, Buffer.from(await file.data.arrayBuffer()));
          else failed.push(`${bucket.name}/${path}`);
        }
        if (!data || data.length < 1000) break;
      }
    }
  }
  // What could not be read is named inside the archive, not silently left out.
  if (failed.length) yield tarEntry("MISSING.txt", Buffer.from(failed.join("\n")));
  yield Buffer.alloc(1024);
  await recordCronRun("backup-files", failed.length === 0, failed.join("; ").slice(0, 500) || undefined);
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return new Response("Not authenticated", { status: 401 });
  const password = await formPassword(request);
  if (!password) return new Response(`Choose a password of at least ${MIN_PASSWORD} characters.`, { status: 422 });
  // Locking needs the whole file in memory, so there is a ceiling. Read directly, so a storage fault is caught here.
  const parts: Buffer[] = [];
  let size = 0;
  try {
    for await (const part of archive()) {
      size += part.length;
      if (size > 150 * 1024 * 1024) return new Response("The uploaded files are too large for one download. Ask your developer for a split copy.", { status: 413 });
      parts.push(part);
    }
  } catch (err) {
    console.error("[backup files]", err instanceof Error ? err.message : err);
    return new Response("The files could not be read just now. Please try again.", { status: 502 });
  }
  return await lockedDownload(gzipSync(Buffer.concat(parts)), `unique-choice-files-${new Date().toISOString().slice(0, 10)}.tar.gz`, password);
}
