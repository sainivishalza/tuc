/** After a deploy restarts the server: tell IndexNow only about addresses that are new, or changed since last time. */
export type Listed = { url: string; lastModified?: string | Date };
export type Seen = Record<string, string>;

const stamp = (value?: string | Date) => (value ? new Date(value).toISOString() : "");

export function changedUrls(previous: Seen, current: Listed[]): { send: string[]; seen: Seen } {
  const now = current.map((e) => [e.url, stamp(e.lastModified)] as const);
  return {
    // A date that disappeared (a read failed) is not a change.
    send: now.filter(([url, date]) => !(url in previous) || (date !== "" && date !== previous[url])).map(([url]) => url),
    // Kept, never replaced: a short list on a bad day must not make old pages look new tomorrow.
    seen: { ...previous, ...Object.fromEntries(now.filter(([url, date]) => date !== "" || !(url in previous))) },
  };
}

export type Deps = {
  /** null: the saved list could not be read, so nothing is done. */
  load: () => Promise<Seen | null>;
  list: () => Promise<Listed[]>;
  send: (urls: string[]) => Promise<boolean>;
  save: (seen: Seen) => Promise<void>;
};

export async function announceChanges({ load, list, send, save }: Deps): Promise<string> {
  const previous = await load();
  if (!previous) return "no saved list to compare with";
  const current = await list();
  if (!current.length) return "the sitemap is empty";
  const { send: urls, seen } = changedUrls(previous, current);
  // The very first time there is nothing to compare with: remember the list and send nothing.
  if (!Object.keys(previous).length) {
    await save(seen);
    return "first list saved";
  }
  if (!urls.length) return "nothing new";
  // Saved only after a yes, so a refused send is tried again after the next restart.
  if (!(await send(urls.slice(0, 10_000)))) return "IndexNow did not accept the list";
  await save(seen);
  return `${urls.length} sent`;
}
