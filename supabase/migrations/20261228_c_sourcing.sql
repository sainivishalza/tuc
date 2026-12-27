-- Factory inspection reports. Photos go to the private deal-files bucket.
create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid not null references public.quote_requests(id) on delete cascade,
  inspected_on date not null,
  inspector text not null default '',
  place text not null default '',
  result text not null default 'pending' check (result in ('pending', 'passed', 'failed')),
  points jsonb not null default '[]'::jsonb,
  summary text not null default '',
  photos text[] not null default '{}',
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists inspections_quote_idx on public.inspections (quote_request_id);
alter table public.inspections enable row level security;
revoke all on public.inspections from anon, authenticated;
