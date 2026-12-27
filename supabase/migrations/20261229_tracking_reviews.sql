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
