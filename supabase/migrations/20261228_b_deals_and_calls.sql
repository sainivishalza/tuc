-- Deal chat and files, call requests, quote reminders, lost reasons, expected closing dates and the change log.
alter table public.quote_requests add column if not exists lost_reason text;
alter table public.quote_requests add column if not exists expected_close date;
alter table public.quote_requests add column if not exists quote_opened_at timestamptz;

create table if not exists public.deal_messages (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid not null references public.quote_requests(id) on delete cascade,
  sender text not null check (sender in ('client', 'team')),
  author text not null default '',
  body text not null default '',
  file_path text,
  file_name text,
  created_at timestamptz not null default now()
);
create index if not exists deal_messages_quote_idx on public.deal_messages (quote_request_id, created_at);

create table if not exists public.call_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null default '',
  topic text not null default '',
  wanted_at timestamptz not null,
  timezone text not null default 'UTC',
  status text not null default 'new' check (status in ('new', 'agreed', 'done', 'declined')),
  created_at timestamptz not null default now()
);

create table if not exists public.quote_drafts (
  email text primary key,
  name text not null default '',
  product text not null default '',
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  reminded_at timestamptz
);

create table if not exists public.admin_log (
  id uuid primary key default gen_random_uuid(),
  who text not null,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);

do $$
declare t text;
begin
  foreach t in array array['deal_messages', 'call_requests', 'quote_drafts', 'admin_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Private: files are opened only through a short-lived link made after a sign-in check.
insert into storage.buckets (id, name, public, file_size_limit) values ('deal-files', 'deal-files', false, 10485760) on conflict (id) do nothing;
