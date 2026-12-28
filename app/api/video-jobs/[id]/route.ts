import { readJson } from "@/lib/readLimited";
import { finishJob } from "@/lib/socialVideo";
import { workerAllowed } from "@/lib/videoWorkerAuth";

export const dynamic = "force-dynamic";

/** The free worker says a video is finished, or why it could not be made. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await workerAllowed(request))) return new Response("Not allowed", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const body = await readJson(request, 4_000);
  if (!body) return new Response("Bad request", { status: 400 });
  const files = Array.isArray(body.files) ? body.files.filter((f: unknown): f is string => typeof f === "string").slice(0, 5) : [];
  const result = body.ok === true ? { ok: true as const, files } : { ok: false as const, error: String(body.error ?? "the worker gave no reason").slice(0, 300) };
  const done = await finishJob(id, result);
  return Response.json(done, { status: done.ok ? 200 : 409 });
}
