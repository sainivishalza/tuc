import { Button, inputClass } from "@/components/admin/ui";

/** A plain form, so the browser saves the file itself. */
export default function BackupDownload() {
  return (
    <form method="post" action="/api/admin/backup" className="flex flex-wrap items-center gap-2">
      <input type="password" name="password" required minLength={10} autoComplete="new-password" aria-label="Password for the downloaded file" placeholder="Password, 10 characters or more" className={`${inputClass} max-w-xs`} />
      <Button type="submit" variant="secondary">Download backup</Button>
      <Button type="submit" variant="secondary" formAction="/api/admin/backup?stored=latest">Download last automatic copy</Button>
      <Button type="submit" variant="secondary" formAction="/api/admin/backup/files">Download uploaded files</Button>
    </form>
  );
}
