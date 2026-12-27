-- Tracking lines from a carrier's page that the site did not understand. A person words them before customers see them.
create table if not exists public.tracking_reviews (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  event_at timestamptz not null,
  original text not null,
  draft text not null default '',
  status text not null default 'new' check (status in ('new', 'added', 'skipped')),
  created_at timestamptz not null default now(),
  unique (shipment_id, event_at, original)
);
alter table public.tracking_reviews enable row level security;
revoke all on public.tracking_reviews from anon, authenticated;

-- One row per look at the carrier's page: what changed, what was not found and what went wrong.
create table if not exists public.tracking_checks (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('weekly', 'button', 'paste')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  checked int not null default 0,
  changes jsonb not null default '[]',
  review int not null default 0,
  missing text[] not null default '{}',
  unmatched text[] not null default '{}',
  failed text[] not null default '{}',
  problem text not null default ''
);
create index if not exists tracking_checks_started on public.tracking_checks (started_at desc);
alter table public.tracking_checks enable row level security;
revoke all on public.tracking_checks from anon, authenticated;

-- When the owner asked this customer for a review, or decided not to.
alter table public.shipments add column if not exists review_asked_at timestamptz;
