-- What suppliers ask for a customer's request, to compare before quoting. Owner only.
create table if not exists public.supplier_offers (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid not null references public.quote_requests (id) on delete cascade,
  supplier_name text not null,
  unit_price numeric(14, 4) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  freight numeric(14, 2) not null default 0 check (freight >= 0),
  lead_days integer,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists supplier_offers_request_idx on public.supplier_offers (quote_request_id);
alter table public.supplier_offers enable row level security;
revoke all on public.supplier_offers from anon, authenticated;
