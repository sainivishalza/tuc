import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { recordCronRun } from "@/lib/cronHealth";
import { collectBackup, latestBackup } from "@/lib/autoBackup";

export const dynamic = "force-dynamic";

const file = (body: string, day: string) =>
  new NextResponse(body, { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="unique-choice-backup-${day}.json"`, "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  // ?stored=latest opens the newest copy the site made by itself.
  if (new URL(request.url).searchParams.get("stored")) {
    const saved = await latestBackup();
    return saved ? file(saved.json, saved.name) : NextResponse.json({ error: "No stored copy yet." }, { status: 404 });
  }
  const copy = await collectBackup();
  // Kept in the cron table so the System page can say when the last copy was taken.
  await recordCronRun("backup", copy.missing.length === 0, copy.missing.join("; ").slice(0, 500) || undefined);
  return file(JSON.stringify(copy), copy.takenAt.slice(0, 10));
}
