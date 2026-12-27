-- Old addresses that should lead somewhere on this site.
create table if not exists public.site_redirects (
  id uuid primary key default gen_random_uuid(),
  from_path text not null unique,
  to_path text not null,
  created_at timestamptz not null default now()
);
alter table public.site_redirects enable row level security;
revoke all on public.site_redirects from anon, authenticated;
