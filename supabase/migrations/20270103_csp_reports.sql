-- What the stricter trial security rule would have blocked, one row per kind.
-- Owner only: row security on, no policy, so only the server's service role can read or write.
create table if not exists public.csp_reports (
  kind text primary key,
  directive text not null,
  blocked text not null default '',
  page text not null default '',
  times integer not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
alter table public.csp_reports enable row level security;
revoke all on public.csp_reports from anon, authenticated;
