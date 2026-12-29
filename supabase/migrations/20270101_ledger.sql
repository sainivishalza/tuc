-- Money in and out, typed in by the owner. Nothing here moves money. Owner only.
create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  happened_on date not null,
  kind text not null check (kind in ('income', 'expense')),
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  category text not null default 'Other',
  party text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists ledger_entries_day_idx on public.ledger_entries (happened_on desc);
alter table public.ledger_entries enable row level security;
revoke all on public.ledger_entries from anon, authenticated;
