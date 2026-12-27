-- Old addresses that should lead somewhere on this site.
create table if not exists public.site_redirects (
  id uuid primary key default gen_random_uuid(),
  from_path text not null unique,
  to_path text not null,
  created_at timestamptz not null default now()
);
alter table public.site_redirects enable row level security;
revoke all on public.site_redirects from anon, authenticated;

-- An article links to an address that does not exist.
insert into public.site_redirects (from_path, to_path)
values ('/en/blog/how-to-find-reliable-suppliers-in-china', '/en/blog/common-china-sourcing-scams-and-how-to-avoid-them')
on conflict (from_path) do nothing;
