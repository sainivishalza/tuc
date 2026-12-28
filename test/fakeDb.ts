/** A small in-memory stand-in for the database and storage, enough for the social agent's reads and writes. */
type Row = Record<string, unknown>;
export const db = { tables: {} as Record<string, Row[]>, files: {} as Record<string, Set<string>> };

function table(name: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let action: { kind: "select" | "update" | "insert" | "upsert"; patch?: Row | Row[]; returning?: boolean } = { kind: "select" };
  const orderBy: { key: string; asc: boolean }[] = [];
  let max = Infinity;
  let single = false;
  let headCount = false;
  const rows = () => (db.tables[name] ??= []);
  const b = {
    select: (_cols?: string, opts?: { head?: boolean }) => { if (action.kind !== "select") action.returning = true; if (opts?.head) headCount = true; return b; },
    eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return b; },
    neq: (k: string, v: unknown) => { filters.push((r) => r[k] !== v); return b; },
    lte: (k: string, v: string) => { filters.push((r) => String(r[k]) <= v); return b; },
    gte: (k: string, v: string) => { filters.push((r) => String(r[k]) >= v); return b; },
    in: (k: string, v: unknown[]) => { filters.push((r) => v.includes(r[k])); return b; },
    not: (k: string) => { filters.push((r) => r[k] !== null && r[k] !== undefined); return b; },
    is: (k: string, v: unknown) => { filters.push((r) => (v === null ? r[k] === null || r[k] === undefined : r[k] === v)); return b; },
    like: (k: string, pattern: string) => { const re = new RegExp(`^${pattern.split("%").map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`); filters.push((r) => re.test(String(r[k] ?? ""))); return b; },
    order: (key: string, o?: { ascending?: boolean }) => { orderBy.push({ key, asc: o?.ascending !== false }); return b; },
    limit: (n: number) => { max = n; return b; },
    maybeSingle: () => { single = true; return b; },
    single: () => { single = true; return b; },
    update: (patch: Row) => { action = { kind: "update", patch }; return b; },
    insert: (patch: Row | Row[]) => { action = { kind: "insert", patch }; return b; },
    upsert: (patch: Row | Row[]) => { action = { kind: "upsert", patch }; return b; },
    then: (resolve: (v: unknown) => void) => {
      const match = rows().filter((r) => filters.every((f) => f(r)));
      if (action.kind === "insert" || action.kind === "upsert") {
        const made: Row[] = [];
        for (const p of [action.patch].flat() as Row[]) {
          const found = action.kind === "upsert" ? rows().find((r) => (p.id && r.id === p.id) || (p.comment_id && r.comment_id === p.comment_id) || (p.product_id && r.product_id === p.product_id && name === "social_stock_seen") || (p.url && r.url === p.url) || (p.day && p.platform && r.day === p.day && r.platform === p.platform)) : undefined;
          if (found) Object.assign(found, p);
          else {
            const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), status: name === "social_videos" ? "queued" : "draft", results: {}, attempts: 0, error: "", video_url: "", made_post_id: null, ...p };
            rows().push(row);
            made.push(row);
          }
        }
        return resolve({ data: action.returning ? made.map((r) => ({ id: r.id })) : null, error: null });
      }
      if (action.kind === "update") {
        for (const r of match) Object.assign(r, action.patch);
        return resolve({ data: action.returning ? match.map((r) => ({ id: r.id })) : null, error: null });
      }
      let out = [...match];
      for (const o of [...orderBy].reverse()) out.sort((a, c) => (String(a[o.key]) < String(c[o.key]) ? -1 : String(a[o.key]) > String(c[o.key]) ? 1 : 0) * (o.asc ? 1 : -1));
      out = out.slice(0, max);
      if (headCount) return resolve({ count: out.length, data: null, error: null });
      return resolve({ data: single ? out[0] ?? null : out, error: null });
    },
  };
  return b;
}

function storage(bucket: string) {
  const files = (db.files[bucket] ??= new Set());
  return {
    list: async (_dir: string, o: { search?: string }) => ({ data: [...files].filter((f) => !o?.search || f.includes(o.search)).map((name) => ({ name })), error: null }),
    getPublicUrl: (path: string) => ({ data: { publicUrl: `https://store.example/${bucket}/${path}` } }),
    createSignedUploadUrl: async (path: string) => ({ data: { signedUrl: `https://store.example/upload/${bucket}/${path}?token=t`, path, token: "t" }, error: null }),
    upload: async (path: string) => { files.add(path); return { data: { path }, error: null }; },
    remove: async (paths: string[]) => { for (const p of paths) files.delete(p); return { data: null, error: null }; },
  };
}

export const fakeClient = { from: table, storage: { from: storage } };
