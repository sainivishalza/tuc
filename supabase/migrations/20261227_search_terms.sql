-- What visitors type in the product search, and how much they found. No names, no addresses.
create table if not exists public.search_terms (
  term text primary key,
  times integer not null default 1,
  results integer not null default 0,
  last_at timestamptz not null default now()
);
alter table public.search_terms enable row level security;
revoke all on public.search_terms from anon, authenticated;
