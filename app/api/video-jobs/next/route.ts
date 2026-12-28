import { extraAddresses, takeJobs, uploadAddress } from "@/lib/socialVideo";
import { workerAllowed } from "@/lib/videoWorkerAuth";

export const dynamic = "force-dynamic";

/** The free worker asks for videos to make. Each comes with a one-time address for its finished file. */
export async function POST(request: Request) {
  if (!(await workerAllowed(request))) return new Response("Not allowed", { status: 403 });
  const jobs = await takeJobs(2);
  const out = [];
  for (const job of jobs) {
    const upload = await uploadAddress(job.id);
    if (upload) out.push({ id: job.id, spec: job.spec, upload, uploads: await extraAddresses(job) });
  }
  return Response.json({ jobs: out }, { headers: { "Cache-Control": "no-store" } });
}
