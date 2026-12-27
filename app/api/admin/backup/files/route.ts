import { Readable } from "node:stream";
import { createGzip } from "node:zlib";
import { isAdminRequest } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { recordCronRun } from "@/lib/cronHealth";
import { tarEntry } from "@/lib/tar";

export const dynamic = "force-dynamic";

/** Every uploaded file in every storage bucket, one at a time, so memory stays small. */
async function* archive() {
  const storage = getSupabaseAdminClient().storage;
  const failed: string[] = [];
  const { data: buckets, error } = await storage.listBuckets();
  if (error) failed.push(`buckets: ${error.message}`);
  for (const bucket of buckets ?? []) {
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

export async function GET() {
  if (!(await isAdminRequest())) return new Response("Not authenticated", { status: 401 });
  const gzip = createGzip();
  Readable.from(archive()).on("error", (err) => gzip.destroy(err)).pipe(gzip);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(Readable.toWeb(gzip) as ReadableStream, {
    headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="unique-choice-files-${day}.tar.gz"`, "Cache-Control": "no-store" },
  });
}
