import { NextRequest, NextResponse } from "next/server";
import { safeCompare } from "@/lib/adminAuth";
import { runAgent } from "@/lib/agent/run";
import { recordCronRun } from "@/lib/cronHealth";

export const dynamic = "force-dynamic";

/** Called by a Hostinger cron job, like the daily digest, with `Authorization: Bearer <CRON_SECRET>`. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !provided || !safeCompare(provided, secret)) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  try {
    const run = await runAgent();
    await recordCronRun("agent", !run.problem, run.problem);
    return NextResponse.json({ ok: true, ...run });
  } catch (err) {
    const message = err instanceof Error ? err.message : "failed";
    await recordCronRun("agent", false, message);
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
