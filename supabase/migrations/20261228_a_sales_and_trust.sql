-- Team tasks, saved replies, sample orders, supplier checks, product alerts and approval before a product goes live.
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  assignee text not null default 'Owner',
  due_on date,
  person text not null default '',
  link text not null default '',
  note text not null default '',
  source text not null default 'manual',
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists tasks_open_idx on public.tasks (status, due_on);

create table if not exists public.reply_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.sample_orders (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid not null references public.quote_requests(id) on delete cascade,
  product text not null,
  supplier_name text not null default '',
  status text not null default 'requested' check (status in ('requested', 'being_made', 'sent', 'received', 'approved', 'rejected')),
  tracking_number text not null default '',
  cost numeric(12,2),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sample_orders_quote_idx on public.sample_orders (quote_request_id);

create table if not exists public.supplier_checks (
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  check_key text not null,
  checked_on date not null,
  expires_on date,
  note text not null default '',
  primary key (supplier_id, check_key)
);

create table if not exists public.product_alerts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('search', 'price')),
  email text not null,
  locale text not null default 'en',
  query text not null default '',
  category_id uuid,
  max_price numeric(12,2),
  product_id uuid references public.supplier_products(id) on delete cascade,
  last_price numeric(12,2),
  confirmed_at timestamptz,
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists product_alerts_email_idx on public.product_alerts (email);

-- Switches for everything that writes to people outside the company. Missing means off.
alter table public.platform_settings add column if not exists feature_flags jsonb not null default '{}'::jsonb;

-- Products already live stay live; new ones wait for a yes.
alter table public.supplier_products add column if not exists review_status text not null default 'approved' check (review_status in ('pending', 'approved', 'rejected'));

do $$
declare t text;
begin
  foreach t in array array['tasks', 'reply_templates', 'sample_orders', 'supplier_checks', 'product_alerts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

alter table public.supplier_products add column if not exists approved_at timestamptz default now();
