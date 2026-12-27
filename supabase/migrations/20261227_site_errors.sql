-- Errors visitors or the server ran into, for Admin, System.
create table if not exists public.site_errors (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  message text not null,
  alerted boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists site_errors_created_idx on public.site_errors (created_at desc);
alter table public.site_errors enable row level security;
revoke all on public.site_errors from anon, authenticated;
